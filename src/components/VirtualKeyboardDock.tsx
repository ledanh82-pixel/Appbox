import {
  ArrowRight,
  Check,
  Delete,
  Globe,
} from 'lucide-react';
import { type RefObject, useCallback, useEffect, useRef, useState } from 'react';
import type { AppKeyboardType } from '../types';
import { HandwritingPad, type HandwritingScript } from './HandwritingPad';
import { loadInAppGeneralSettings } from './InAppSettingsOverlay';

export const KEYBOARD_LANG_STORAGE_KEY = 'karaoke_box_keyboard_lang_v1';
export const GENERAL_SETTINGS_EVENT = 'karaoke:general-settings-changed';
const KEYBOARD_LANG_EVENT = 'karaoke:keyboard-lang-changed';

export type KeyboardLanguage = 'vi' | 'en' | 'ko' | 'ja' | 'zh' | 'th' | 'handwrite' | 'num';

interface LanguageOption {
  id: KeyboardLanguage;
  shortLabel: string;
  label: string;
}

const LANGUAGE_OPTIONS: LanguageOption[] = [
  { id: 'vi', shortLabel: 'VI', label: 'Tiếng Việt' },
  { id: 'en', shortLabel: 'EN', label: 'Tiếng Anh' },
  { id: 'ko', shortLabel: '한', label: 'Tiếng Hàn' },
  { id: 'ja', shortLabel: 'あ', label: 'Tiếng Nhật' },
  { id: 'zh', shortLabel: '中', label: 'Tiếng Hoa' },
  { id: 'th', shortLabel: 'ไ', label: 'Tiếng Thái' },
  { id: 'handwrite', shortLabel: '✎', label: 'Vẽ tay' },
];

const NUM_META: LanguageOption = {
  id: 'num',
  shortLabel: '123',
  label: 'Số & Ký tự',
};

const TEXT_INPUT_TYPES = new Set([
  'text',
  'search',
  'url',
  'password',
  'email',
  'tel',
  'number',
  '',
]);

function isEditableInput(target: EventTarget | null): target is HTMLInputElement | HTMLTextAreaElement {
  if (!target) return false;
  if (target instanceof HTMLTextAreaElement) {
    return !target.disabled && !target.readOnly && target.dataset.noVirtualKeyboard !== 'true';
  }
  if (target instanceof HTMLInputElement) {
    if (target.disabled || target.readOnly) return false;
    if (target.dataset.noVirtualKeyboard === 'true') return false;
    return TEXT_INPUT_TYPES.has((target.type || '').toLowerCase());
  }
  return false;
}

function getStoredLanguage(): KeyboardLanguage {
  try {
    const raw = localStorage.getItem(KEYBOARD_LANG_STORAGE_KEY);
    if (LANGUAGE_OPTIONS.some((opt) => opt.id === raw)) {
      return raw as KeyboardLanguage;
    }
  } catch {
    // Ignore storage access errors
  }
  return 'vi';
}

// Korean 2-set Hangul syllable composition tables
const KO_CHOSEONG = [
  'ㄱ', 'ㄲ', 'ㄴ', 'ㄷ', 'ㄸ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅃ', 'ㅅ',
  'ㅆ', 'ㅇ', 'ㅈ', 'ㅉ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ',
];
const KO_JUNGSEONG = [
  'ㅏ', 'ㅐ', 'ㅑ', 'ㅒ', 'ㅓ', 'ㅔ', 'ㅕ', 'ㅖ', 'ㅗ', 'ㅘ', 'ㅙ',
  'ㅚ', 'ㅛ', 'ㅜ', 'ㅝ', 'ㅞ', 'ㅟ', 'ㅠ', 'ㅡ', 'ㅢ', 'ㅣ',
];
const KO_JONGSEONG = [
  '', 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ', 'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ',
  'ㄿ', 'ㅀ', 'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ',
];
const KO_COMPOUND_V: Record<string, string> = {
  'ㅗㅏ': 'ㅘ', 'ㅗㅐ': 'ㅙ', 'ㅗㅣ': 'ㅚ',
  'ㅜㅓ': 'ㅝ', 'ㅜㅔ': 'ㅞ', 'ㅜㅣ': 'ㅟ',
  'ㅡㅣ': 'ㅢ',
};
const KO_COMPOUND_J: Record<string, string> = {
  'ㄱㅅ': 'ㄳ', 'ㄴㅈ': 'ㄵ', 'ㄴㅎ': 'ㄶ',
  'ㄹㄱ': 'ㄺ', 'ㄹㅁ': 'ㄻ', 'ㄹㅂ': 'ㄼ', 'ㄹㅅ': 'ㄽ', 'ㄹㅌ': 'ㄾ', 'ㄹㅍ': 'ㄿ', 'ㄹㅎ': 'ㅀ',
  'ㅂㅅ': 'ㅄ',
};
const KO_SPLIT_J: Record<string, [string, string]> = Object.fromEntries(
  Object.entries(KO_COMPOUND_J).map(([k, v]) => [v, [k[0], k[1]]])
);

function composeHangul(prev: string, jamo: string): string {
  if (!prev) return jamo;
  const last = prev[prev.length - 1];
  const rest = prev.slice(0, -1);
  const code = last.charCodeAt(0);
  const isConsonant = KO_CHOSEONG.includes(jamo);
  const isVowel = KO_JUNGSEONG.includes(jamo);

  if (code >= 0xac00 && code <= 0xd7a3) {
    const sIdx = code - 0xac00;
    const cho = Math.floor(sIdx / 588);
    const jung = Math.floor((sIdx % 588) / 28);
    const jong = sIdx % 28;

    if (isVowel) {
      if (jong === 0) {
        const merged = KO_COMPOUND_V[KO_JUNGSEONG[jung] + jamo];
        if (merged) {
          const nextJung = KO_JUNGSEONG.indexOf(merged);
          return rest + String.fromCharCode(0xac00 + (cho * 21 + nextJung) * 28);
        }
      } else {
        const jongChar = KO_JONGSEONG[jong];
        const split = KO_SPLIT_J[jongChar];
        const remainJong = split ? KO_JONGSEONG.indexOf(split[0]) : 0;
        const moveCho = split ? KO_CHOSEONG.indexOf(split[1]) : KO_CHOSEONG.indexOf(jongChar);
        if (moveCho !== -1) {
          const first = String.fromCharCode(0xac00 + (cho * 21 + jung) * 28 + remainJong);
          const second = String.fromCharCode(0xac00 + (moveCho * 21 + KO_JUNGSEONG.indexOf(jamo)) * 28);
          return rest + first + second;
        }
      }
      return prev + jamo;
    }

    if (isConsonant) {
      if (jong === 0) {
        const nextJong = KO_JONGSEONG.indexOf(jamo);
        if (nextJong !== -1) {
          return rest + String.fromCharCode(0xac00 + (cho * 21 + jung) * 28 + nextJong);
        }
      } else {
        const merged = KO_COMPOUND_J[KO_JONGSEONG[jong] + jamo];
        if (merged) {
          const nextJong = KO_JONGSEONG.indexOf(merged);
          return rest + String.fromCharCode(0xac00 + (cho * 21 + jung) * 28 + nextJong);
        }
      }
      return prev + jamo;
    }
  }

  const prevCho = KO_CHOSEONG.indexOf(last);
  if (prevCho !== -1 && isVowel) {
    return rest + String.fromCharCode(0xac00 + (prevCho * 21 + KO_JUNGSEONG.indexOf(jamo)) * 28);
  }
  return prev + jamo;
}

const QWERTY_ROWS = [
  ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
  ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'],
  ['z', 'x', 'c', 'v', 'b', 'n', 'm'],
];

const KO_ROWS_BASE = [
  ['ㅂ', 'ㅈ', 'ㄷ', 'ㄱ', 'ㅅ', 'ㅛ', 'ㅕ', 'ㅑ', 'ㅐ', 'ㅔ'],
  ['ㅁ', 'ㄴ', 'ㅇ', 'ㄹ', 'ㅎ', 'ㅗ', 'ㅓ', 'ㅏ', 'ㅣ'],
  ['ㅋ', 'ㅌ', 'ㅊ', 'ㅍ', 'ㅠ', 'ㅜ', 'ㅡ'],
];

const KO_ROWS_SHIFT = [
  ['ㅃ', 'ㅉ', 'ㄸ', 'ㄲ', 'ㅆ', 'ㅛ', 'ㅕ', 'ㅑ', 'ㅒ', 'ㅖ'],
  ['ㅁ', 'ㄴ', 'ㅇ', 'ㄹ', 'ㅎ', 'ㅗ', 'ㅓ', 'ㅏ', 'ㅣ'],
  ['ㅋ', 'ㅌ', 'ㅊ', 'ㅍ', 'ㅠ', 'ㅜ', 'ㅡ'],
];

const JA_HIRAGANA_ROWS = [
  ['あ', 'い', 'う', 'え', 'お', 'か', 'き', 'く', 'け', 'こ'],
  ['さ', 'し', 'す', 'せ', 'そ', 'た', 'ち', 'つ', 'て', 'と'],
  ['な', 'に', 'ぬ', 'ね', 'の', 'は', 'ひ', 'ふ', 'へ', 'ほ'],
  ['ま', 'み', 'む', 'め', 'も', 'や', 'ゆ', 'よ', 'ら', 'る', 'わ', 'ん'],
];

const JA_KATAKANA_ROWS = [
  ['ア', 'イ', 'ウ', 'エ', 'オ', 'カ', 'キ', 'ク', 'ケ', 'コ'],
  ['サ', 'シ', 'ス', 'セ', 'ソ', 'タ', 'チ', 'ツ', 'テ', 'ト'],
  ['ナ', 'ニ', 'ヌ', 'ネ', 'ノ', 'ハ', 'ヒ', 'フ', 'ヘ', 'ホ'],
  ['マ', 'ミ', 'ム', 'メ', 'モ', 'ヤ', 'ユ', 'ヨ', 'ラ', 'ル', 'ワ', 'ン'],
];

const ZH_QUICK_CHARS = [
  '我', '你', '爱', '歌', '情', '心', '梦', '夜', '风', '雨', '花', '的', '是', '不', '一', '想',
];

const TH_ROWS = [
  ['ภ', 'ถ', 'ุ', 'ึ', 'ค', 'ต', 'จ', 'ข', 'ช'],
  ['ไ', 'ำ', 'พ', 'ะ', 'ั', 'ี', 'ร', 'น', 'ย', 'บ'],
  ['ฟ', 'ห', 'ก', 'ด', 'เ', '้', 'า', 'ส', 'ว'],
  ['ผ', 'ป', 'แ', 'อ', 'ิ', 'ื', 'ท', 'ม', 'ใ', 'ฝ'],
];

const NUM_ROWS = [
  ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'],
  ['-', '/', ':', ';', '(', ')', '@', '&', '=', '.'],
  ['_', '#', '+', '*', '?', '!', ',', "'", '"', '%'],
];

const URL_SNIPPETS = ['http://', 'https://', 'www.', '.com', '.vn', '192.168.'];

function readSelection(el: HTMLInputElement | HTMLTextAreaElement): [number, number] {
  try {
    const start = el.selectionStart;
    const end = el.selectionEnd;
    if (typeof start === 'number' && typeof end === 'number') {
      return [start, end];
    }
  } catch {
    // number/email inputs disallow selectionStart
  }
  const len = el.value.length;
  return [len, len];
}

function setNativeValue(
  el: HTMLInputElement | HTMLTextAreaElement,
  nextValue: string,
  nextCaret?: number
) {
  const proto =
    el instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
  if (setter) {
    setter.call(el, nextValue);
  } else {
    el.value = nextValue;
  }
  if (typeof nextCaret === 'number') {
    try {
      el.setSelectionRange(nextCaret, nextCaret);
    } catch {
      // Ignore on unsupported input types
    }
  }
  el.dispatchEvent(new Event('input', { bubbles: true }));
}

interface VirtualKeyboardDockProps {
  accentColor: string;
  embedded?: boolean;
  placement?: 'catalog' | 'floating';
  scopeRef?: RefObject<HTMLElement | null>;
  ignoreSelector?: string;
}

export function VirtualKeyboardDock({
  accentColor,
  embedded = false,
  placement = 'catalog',
  scopeRef,
  ignoreSelector,
}: VirtualKeyboardDockProps) {
  const [open, setOpen] = useState(false);
  const [language, setLanguage] = useState<KeyboardLanguage>(getStoredLanguage);
  const [handwriteScript, setHandwriteScript] = useState<HandwritingScript>('zh');
  const [shifted, setShifted] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const [jaKatakana, setJaKatakana] = useState(false);
  const [keyboardTheme, setKeyboardTheme] = useState<AppKeyboardType>(
    () => loadInAppGeneralSettings().keyboardType
  );
  const [showLangMenu, setShowLangMenu] = useState(false);

  const activeElRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);
  const dockRef = useRef<HTMLDivElement>(null);

  // Sync keyboard theme (Bàn phím Android vs Gboard) from settings
  useEffect(() => {
    const syncTheme = () => {
      setKeyboardTheme(loadInAppGeneralSettings().keyboardType);
    };
    const handleCustom = (ev: Event) => {
      const detail = (ev as CustomEvent<{ keyboardType?: AppKeyboardType }>).detail;
      if (detail?.keyboardType === 'gboard' || detail?.keyboardType === 'android') {
        setKeyboardTheme(detail.keyboardType);
      } else {
        syncTheme();
      }
    };
    window.addEventListener(GENERAL_SETTINGS_EVENT, handleCustom);
    window.addEventListener('storage', syncTheme);
    return () => {
      window.removeEventListener(GENERAL_SETTINGS_EVENT, handleCustom);
      window.removeEventListener('storage', syncTheme);
    };
  }, []);

  // Persist and sync selected language across embedded & global instances
  const selectLanguage = useCallback((next: KeyboardLanguage) => {
    if (next === 'zh' || next === 'ja' || next === 'ko' || next === 'vi' || next === 'en') {
      setHandwriteScript(next);
    }
    setLanguage(next);
    if (next !== 'num') {
      try {
        localStorage.setItem(KEYBOARD_LANG_STORAGE_KEY, next);
      } catch {
        // Ignore storage errors
      }
      window.dispatchEvent(new CustomEvent(KEYBOARD_LANG_EVENT, { detail: next }));
    }
    setShowLangMenu(false);
  }, []);

  useEffect(() => {
    const handleLangSync = (ev: Event) => {
      const detail = (ev as CustomEvent<KeyboardLanguage>).detail;
      if (detail && LANGUAGE_OPTIONS.some((opt) => opt.id === detail)) {
        setLanguage(detail);
      }
    };
    window.addEventListener(KEYBOARD_LANG_EVENT, handleLangSync);
    return () => window.removeEventListener(KEYBOARD_LANG_EVENT, handleLangSync);
  }, []);

  // Listen to focus on editable inputs within scope (or outside ignoreSelector)
  useEffect(() => {
    const handleFocusIn = (e: FocusEvent) => {
      const target = e.target;
      if (!isEditableInput(target)) return;

      if (scopeRef?.current) {
        if (!scopeRef.current.contains(target)) {
          setOpen(false);
          setShowLangMenu(false);
          return;
        }
      } else if (ignoreSelector && target.closest(ignoreSelector)) {
        setOpen(false);
        setShowLangMenu(false);
        return;
      }

      activeElRef.current = target;
      setOpen(true);
      setShowLangMenu(false);

      if (target instanceof HTMLInputElement && (target.type === 'number' || target.type === 'tel')) {
        selectLanguage('num');
      }

      window.setTimeout(() => {
        try {
          target.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        } catch {
          // Ignore scroll errors
        }
      }, 60);
    };

    const handlePointerDownOutside = (e: PointerEvent) => {
      if (!open) return;
      const target = e.target as Node | null;
      if (!target) return;
      if (dockRef.current?.contains(target)) return;
      if (activeElRef.current && activeElRef.current.contains(target)) return;
      if (isEditableInput(target)) {
        const insideScope = scopeRef?.current ? scopeRef.current.contains(target) : true;
        const ignored = ignoreSelector && target instanceof Element ? Boolean(target.closest(ignoreSelector)) : false;
        if (insideScope && !ignored) return;
      }
      setOpen(false);
      setShowLangMenu(false);
      if (document.activeElement === activeElRef.current) {
        activeElRef.current?.blur();
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && open) {
        setOpen(false);
        setShowLangMenu(false);
      }
    };

    document.addEventListener('focusin', handleFocusIn);
    document.addEventListener('pointerdown', handlePointerDownOutside, true);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('focusin', handleFocusIn);
      document.removeEventListener('pointerdown', handlePointerDownOutside, true);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, scopeRef, ignoreSelector, selectLanguage]);

  // Add bottom spacer only for global fixed keyboard
  useEffect(() => {
    if (embedded) return;
    if (!open) {
      document.body.style.paddingBottom = '';
      return;
    }
    const updatePad = () => {
      const h = dockRef.current?.offsetHeight ?? 260;
      document.body.style.paddingBottom = `${h + 16}px`;
    };
    updatePad();
    window.addEventListener('resize', updatePad);
    return () => {
      window.removeEventListener('resize', updatePad);
      document.body.style.paddingBottom = '';
    };
  }, [embedded, open, language, showLangMenu]);

  const ensureActiveEl = useCallback((): HTMLInputElement | HTMLTextAreaElement | null => {
    const el = activeElRef.current;
    if (!el || !document.body.contains(el)) {
      setOpen(false);
      return null;
    }
    if (document.activeElement !== el) {
      el.focus({ preventScroll: true });
    }
    return el;
  }, []);

  const insertText = useCallback(
    (text: string, useHangulCompose = false) => {
      const el = ensureActiveEl();
      if (!el) return;
      const [start, end] = readSelection(el);
      const before = el.value.slice(0, start);
      const after = el.value.slice(end);

      if (useHangulCompose && start === end) {
        const composed = composeHangul(before, text);
        const nextVal = composed + after;
        setNativeValue(el, nextVal, composed.length);
      } else {
        const nextVal = before + text + after;
        const caret = before.length + text.length;
        setNativeValue(el, nextVal, caret);
      }

      if (shifted && !capsLock) {
        setShifted(false);
      }
    },
    [ensureActiveEl, shifted, capsLock]
  );

  const handleBackspace = useCallback(() => {
    const el = ensureActiveEl();
    if (!el) return;
    const [start, end] = readSelection(el);
    if (start !== end) {
      const nextVal = el.value.slice(0, start) + el.value.slice(end);
      setNativeValue(el, nextVal, start);
      return;
    }
    if (start === 0) return;
    const nextVal = el.value.slice(0, start - 1) + el.value.slice(end);
    setNativeValue(el, nextVal, start - 1);
  }, [ensureActiveEl]);

  const handleEnter = useCallback(() => {
    const el = ensureActiveEl();
    if (!el) return;
    if (el instanceof HTMLTextAreaElement) {
      insertText('\n');
      return;
    }
    const downEvent = new KeyboardEvent('keydown', {
      key: 'Enter',
      code: 'Enter',
      bubbles: true,
      cancelable: true,
    });
    el.dispatchEvent(downEvent);
    setOpen(false);
    setShowLangMenu(false);
  }, [ensureActiveEl, insertText]);

  const handleShiftPress = useCallback(() => {
    if (capsLock) {
      setCapsLock(false);
      setShifted(false);
    } else if (shifted) {
      setCapsLock(true);
    } else {
      setShifted(true);
    }
  }, [capsLock, shifted]);

  const keepFocus = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
  };

  if (!open) return null;

  const isGboard = keyboardTheme === 'gboard';
  const uppercase = shifted || capsLock;
  const activeLangMeta =
    language === 'num'
      ? NUM_META
      : LANGUAGE_OPTIONS.find((opt) => opt.id === language) ?? LANGUAGE_OPTIONS[0];

  const keyBase = isGboard
    ? 'rounded-lg bg-[#252B36] text-slate-100 hover:bg-[#323A49] active:scale-[0.97] shadow-sm'
    : 'rounded-sm bg-[#1A2029] text-slate-100 ring-1 ring-white/12 hover:bg-[#272F3C] active:bg-[#313A4A]';

  const specialKeyBase = isGboard
    ? 'rounded-lg bg-[#1B202A] text-slate-200 hover:bg-[#272E3B] active:scale-[0.97]'
    : 'rounded-sm bg-[#12161D] text-slate-200 ring-1 ring-white/15 hover:bg-[#1E2430]';

  const surfaceCls = isGboard
    ? 'bg-[#12161D]/96 backdrop-blur-md'
    : 'bg-[#0B0E13]/96 backdrop-blur-md';

  const keyH = embedded ? 'h-[29px] sm:h-[32px]' : 'h-10 sm:h-11';
  const stripH = embedded ? 'h-[24px] sm:h-[26px]' : 'h-8';
  const keyText = embedded ? 'text-[13px] sm:text-[15px]' : 'text-base sm:text-[17px]';
  const sideW = embedded ? 'w-9 sm:w-10' : 'w-12 sm:w-16';
  const sideNarrowW = embedded ? 'w-8 sm:w-9' : 'w-12 sm:w-14';

  const renderCharKey = (
    char: string,
    opts?: { composeHangul?: boolean; extraCls?: string }
  ) => {
    const out =
      language === 'vi' || language === 'en' || language === 'zh'
        ? uppercase
          ? char.toUpperCase()
          : char
        : char;
    return (
      <button
        key={char}
        type="button"
        onMouseDown={keepFocus}
        onClick={() => insertText(out, opts?.composeHangul)}
        className={`flex ${keyH} flex-1 min-w-0 items-center justify-center ${keyText} font-semibold leading-none transition select-none ${keyBase} ${
          opts?.extraCls ?? ''
        }`}
      >
        {out}
      </button>
    );
  };

  const positionCls = embedded
    ? placement === 'floating'
      ? 'absolute bottom-2 left-1/2 -translate-x-1/2 z-[80] w-[520px] max-w-[92%] rounded-2xl border border-white/15 shadow-[0_14px_40px_rgba(0,0,0,0.75)]'
      : 'absolute bottom-1.5 left-1/2 -translate-x-1/2 z-40 w-[96%] max-w-[540px] rounded-xl border border-white/15 shadow-[0_10px_28px_rgba(0,0,0,0.7)]'
    : 'fixed bottom-0 inset-x-0 z-[100] border-t border-white/15 shadow-[0_-10px_32px_rgba(0,0,0,0.65)]';

  return (
    <div
      ref={dockRef}
      data-ui-el="keyboard"
      role="region"
      aria-label="Bàn phím ảo đa ngôn ngữ"
      className={`${positionCls} ${surfaceCls}`}
    >
      <div
        className={`mx-auto flex w-full ${
          embedded
            ? 'flex-col gap-1 sm:gap-1.5 px-2 py-2'
            : 'max-w-[1040px] flex-col gap-1.5 px-2.5 sm:px-4 pt-2 pb-2.5'
        }`}
      >

        {/* Optional contextual strip per language */}

        {language === 'zh' && (
          <div className="flex items-center gap-1 overflow-x-auto">
            {ZH_QUICK_CHARS.map((ch) => (
              <button
                key={ch}
                type="button"
                onMouseDown={keepFocus}
                onClick={() => insertText(ch)}
                className={`flex ${stripH} ${
                  embedded ? 'min-w-[24px] text-[13px]' : 'min-w-[32px] text-[15px]'
                } flex-1 items-center justify-center font-semibold transition ${specialKeyBase}`}
              >
                {ch}
              </button>
            ))}
          </div>
        )}

        {language === 'num' && (
          <div className="flex items-center gap-1 overflow-x-auto">
            {URL_SNIPPETS.map((snippet) => (
              <button
                key={snippet}
                type="button"
                onMouseDown={keepFocus}
                onClick={() => insertText(snippet)}
                className={`flex ${stripH} px-2 flex-1 items-center justify-center ${
                  embedded ? 'text-[11px]' : 'text-xs'
                } font-mono font-semibold whitespace-nowrap transition ${specialKeyBase}`}
              >
                {snippet}
              </button>
            ))}
          </div>
        )}

        {/* Main Key Rows */}
        <div className={`flex flex-col ${embedded ? 'gap-1 sm:gap-1.5' : 'gap-1.5'}`}>
          {(language === 'vi' || language === 'en' || language === 'zh') && (
            <>
              <div className="flex gap-1">{QWERTY_ROWS[0].map((c) => renderCharKey(c))}</div>
              <div className={`flex gap-1 ${embedded ? 'px-2 sm:px-3.5' : 'px-3 sm:px-5'}`}>
                {QWERTY_ROWS[1].map((c) => renderCharKey(c))}
              </div>
              <div className="flex gap-1">
                <button
                  type="button"
                  onMouseDown={keepFocus}
                  onClick={handleShiftPress}
                  style={
                    capsLock
                      ? { backgroundColor: accentColor, color: '#FFFFFF' }
                      : shifted
                      ? { backgroundColor: `${accentColor}55`, color: '#FFFFFF' }
                      : undefined
                  }
                  className={`flex ${keyH} ${sideW} shrink-0 items-center justify-center text-xs sm:text-sm font-bold transition ${specialKeyBase}`}
                >
                  {capsLock ? 'CAPS' : shifted ? '⇧' : '↑'}
                </button>
                {QWERTY_ROWS[2].map((c) => renderCharKey(c))}
                <button
                  type="button"
                  onMouseDown={keepFocus}
                  onClick={handleBackspace}
                  aria-label="Xóa lùi"
                  className={`flex ${keyH} ${sideW} shrink-0 items-center justify-center transition ${specialKeyBase}`}
                >
                  <Delete size={embedded ? 15 : 18} />
                </button>
              </div>
            </>
          )}

          {language === 'ko' && (
            <>
              <div className="flex gap-1">
                {(shifted ? KO_ROWS_SHIFT : KO_ROWS_BASE)[0].map((c) =>
                  renderCharKey(c, { composeHangul: true })
                )}
              </div>
              <div className={`flex gap-1 ${embedded ? 'px-2 sm:px-3.5' : 'px-3 sm:px-5'}`}>
                {(shifted ? KO_ROWS_SHIFT : KO_ROWS_BASE)[1].map((c) =>
                  renderCharKey(c, { composeHangul: true })
                )}
              </div>
              <div className="flex gap-1">
                <button
                  type="button"
                  onMouseDown={keepFocus}
                  onClick={() => setShifted((s) => !s)}
                  style={shifted ? { backgroundColor: accentColor, color: '#FFFFFF' } : undefined}
                  className={`flex ${keyH} ${sideW} shrink-0 items-center justify-center text-xs sm:text-sm font-bold transition ${specialKeyBase}`}
                >
                  쌍
                </button>
                {(shifted ? KO_ROWS_SHIFT : KO_ROWS_BASE)[2].map((c) =>
                  renderCharKey(c, { composeHangul: true })
                )}
                <button
                  type="button"
                  onMouseDown={keepFocus}
                  onClick={handleBackspace}
                  aria-label="Xóa lùi"
                  className={`flex ${keyH} ${sideW} shrink-0 items-center justify-center transition ${specialKeyBase}`}
                >
                  <Delete size={embedded ? 15 : 18} />
                </button>
              </div>
            </>
          )}

          {language === 'ja' && (
            <>
              {(jaKatakana ? JA_KATAKANA_ROWS : JA_HIRAGANA_ROWS).map((row, idx) => (
                <div key={idx} className="flex gap-1">
                  {row.map((c) => renderCharKey(c))}
                  {idx === 3 && (
                    <button
                      type="button"
                      onMouseDown={keepFocus}
                      onClick={handleBackspace}
                      aria-label="Xóa lùi"
                      className={`flex ${keyH} ${sideNarrowW} shrink-0 items-center justify-center transition ${specialKeyBase}`}
                    >
                      <Delete size={embedded ? 15 : 18} />
                    </button>
                  )}
                </div>
              ))}
            </>
          )}

          {language === 'th' && (
            <>
              {TH_ROWS.map((row, idx) => (
                <div key={idx} className="flex gap-1">
                  {row.map((c) => renderCharKey(c))}
                  {idx === 3 && (
                    <button
                      type="button"
                      onMouseDown={keepFocus}
                      onClick={handleBackspace}
                      aria-label="Xóa lùi"
                      className={`flex ${keyH} ${sideNarrowW} shrink-0 items-center justify-center transition ${specialKeyBase}`}
                    >
                      <Delete size={embedded ? 15 : 18} />
                    </button>
                  )}
                </div>
              ))}
            </>
          )}

          {language === 'handwrite' && (
            <HandwritingPad
              accentColor={accentColor}
              embedded={embedded}
              initialScript={handwriteScript}
              onSelectChar={(ch) => insertText(ch)}
              onBackspace={handleBackspace}
            />
          )}

          {language === 'num' && (
            <>
              {NUM_ROWS.map((row, idx) => (
                <div key={idx} className="flex gap-1">
                  {row.map((c) => renderCharKey(c))}
                  {idx === 2 && (
                    <button
                      type="button"
                      onMouseDown={keepFocus}
                      onClick={handleBackspace}
                      aria-label="Xóa lùi"
                      className={`flex ${keyH} ${sideNarrowW} shrink-0 items-center justify-center transition ${specialKeyBase}`}
                    >
                      <Delete size={embedded ? 15 : 18} />
                    </button>
                  )}
                </div>
              ))}
            </>
          )}

          {/* Bottom Action Row */}
          <div className="relative flex gap-1">
            <button
              type="button"
              onMouseDown={keepFocus}
              onClick={() => selectLanguage(language === 'num' ? 'vi' : 'num')}
              className={`flex ${keyH} ${
                embedded ? 'w-11 sm:w-[52px] text-[11px] sm:text-xs' : 'w-14 sm:w-18 text-sm'
              } shrink-0 items-center justify-center font-bold transition ${specialKeyBase}`}
            >
              {language === 'num' ? 'ABC' : '?123'}
            </button>

            {language === 'ja' && (
              <button
                type="button"
                onMouseDown={keepFocus}
                onClick={() => setJaKatakana((k) => !k)}
                className={`flex ${keyH} ${
                  embedded ? 'w-11 text-xs' : 'w-14 text-sm'
                } shrink-0 items-center justify-center font-bold transition ${specialKeyBase}`}
              >
                {jaKatakana ? 'かな' : 'カナ'}
              </button>
            )}

            {/* Globe Language Selector Dropdown Trigger */}
            <div className="relative shrink-0">
              <button
                type="button"
                onMouseDown={keepFocus}
                onClick={() => setShowLangMenu((m) => !m)}
                aria-expanded={showLangMenu}
                aria-haspopup="listbox"
                title="Chọn ngôn ngữ bàn phím"
                style={
                  showLangMenu
                    ? { backgroundColor: `${accentColor}44`, color: '#FFFFFF' }
                    : undefined
                }
                className={`flex ${keyH} ${
                  embedded ? 'w-12 sm:w-[56px] text-[11px] sm:text-xs' : 'w-14 sm:w-16 text-xs'
                } items-center justify-center gap-0.5 font-bold transition ${specialKeyBase}`}
              >
                <Globe size={embedded ? 13 : 15} />
                <span>{activeLangMeta.shortLabel}</span>
              </button>

              {showLangMenu && (
                <div
                  role="listbox"
                  aria-label="Danh sách ngôn ngữ nhập"
                  className={`absolute ${
                    embedded ? 'bottom-8 max-h-[155px]' : 'bottom-12 max-h-[280px]'
                  } left-0 z-20 min-w-[168px] overflow-y-auto flex flex-col gap-0.5 rounded-lg bg-[#161B24] p-1.5 ring-1 ring-white/20 shadow-2xl`}
                >
                  {LANGUAGE_OPTIONS.map((opt) => {
                    const active = opt.id === language;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        role="option"
                        aria-selected={active}
                        onMouseDown={keepFocus}
                        onClick={() => selectLanguage(opt.id)}
                        style={
                          active
                            ? { backgroundColor: `${accentColor}2A`, color: '#FFFFFF' }
                            : undefined
                        }
                        className={`flex items-center justify-between gap-3 rounded-md px-2.5 py-1.5 text-left text-xs font-medium whitespace-nowrap transition ${
                          active
                            ? ''
                            : 'text-slate-300 hover:bg-white/10 hover:text-white'
                        }`}
                      >
                        <span>{opt.label}</span>
                        {active && <Check size={13} style={{ color: accentColor }} />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <button
              type="button"
              onMouseDown={keepFocus}
              onClick={() => insertText(' ')}
              className={`flex ${keyH} flex-1 items-center justify-center ${
                embedded ? 'text-xs sm:text-[13px]' : 'text-sm'
              } font-semibold text-slate-200 transition ${keyBase}`}
            >
              {activeLangMeta.label}
            </button>

            <button
              type="button"
              onMouseDown={keepFocus}
              onClick={() => insertText('.')}
              className={`flex ${keyH} ${
                embedded ? 'w-8 sm:w-9 text-base' : 'w-10 sm:w-12 text-lg'
              } shrink-0 items-center justify-center font-bold leading-none transition ${specialKeyBase}`}
            >
              .
            </button>

            <button
              type="button"
              onMouseDown={keepFocus}
              onClick={handleEnter}
              aria-label="Xong"
              title="Xong"
              style={{ backgroundColor: accentColor, color: '#FFFFFF' }}
              className={`flex ${keyH} ${
                embedded ? 'w-12 sm:w-14' : 'w-16 sm:w-20'
              } shrink-0 items-center justify-center hover:opacity-90 active:scale-[0.98] transition ${
                isGboard ? 'rounded-lg' : 'rounded-sm'
              }`}
            >
              <ArrowRight size={embedded ? 17 : 20} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
