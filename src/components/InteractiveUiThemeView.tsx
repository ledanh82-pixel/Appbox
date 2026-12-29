import {
  Copy,
  LogOut,
  Mic,
  MicOff,
  Music2,
  Pause,
  Power,
  RotateCcw,
  Search,
  Settings,
  SkipForward,
  SlidersHorizontal,
  Tv,
  Volume1,
  Volume2,
} from 'lucide-react';
import { useState, type CSSProperties } from 'react';
import {
  getResolvedElementStyle,
  UI_ELEMENT_META,
  type ElementStyleOverride,
  type UiBorderStyle,
  type UiElementId,
  type UiElementThemeConfig,
} from '../utils/uiThemeStore';

interface InteractiveUiThemeViewProps {
  theme: UiElementThemeConfig;
  accentColor: string;
  onUpdateOverride: (id: UiElementId, patch: ElementStyleOverride) => void;
  onApplyToGroup: (ids: UiElementId[], style: ElementStyleOverride) => void;
  onResetElement: (id: UiElementId) => void;
}

const BORDER_STYLES: { id: UiBorderStyle; label: string }[] = [
  { id: 'none', label: 'Không viền' },
  { id: 'solid', label: 'Liền' },
  { id: 'dashed', label: 'Đứt nét' },
  { id: 'double', label: 'Đôi' },
  { id: 'glow', label: 'Phát sáng' },
];

const QUICK_SWATCHES = [
  '#FFFFFF',
  '#FBBF24',
  '#F97316',
  '#EF4444',
  '#EC4899',
  '#A855F7',
  '#38BDF8',
  '#10B981',
  '#13161B',
  '#0B0D10',
];

function styleToCss(st: Required<ElementStyleOverride>): CSSProperties {
  const bWidth = st.borderStyle === 'none' ? 0 : st.borderWidth;
  return {
    backgroundColor: st.bg,
    color: st.fg,
    borderColor: st.borderColor,
    borderWidth: `${bWidth}px`,
    borderStyle: st.borderStyle === 'glow' ? 'solid' : st.borderStyle,
    boxShadow:
      st.borderStyle === 'glow' && bWidth > 0
        ? `0 0 ${5 + bWidth * 2}px ${st.borderColor}AA`
        : undefined,
  };
}

function MiniColorPicker({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (hex: string) => void;
}) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[11px] text-slate-300">
        <span>{label}</span>
        <span className="font-mono text-[10px] text-slate-400">{value.toUpperCase()}</span>
      </div>
      <div className="flex flex-wrap items-center gap-1">
        <input
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-label={label}
          className="h-6 w-7 cursor-pointer rounded border border-white/20 bg-transparent p-0"
        />
        {QUICK_SWATCHES.map((hex) => (
          <button
            key={`${label}-${hex}`}
            type="button"
            data-theme-swatch="true"
            onClick={() => onChange(hex)}
            style={{ backgroundColor: hex }}
            className={`h-4.5 w-4.5 rounded ring-1 transition ${
              value.toLowerCase() === hex.toLowerCase()
                ? 'ring-2 ring-white scale-110'
                : 'ring-white/25 hover:scale-105'
            }`}
            title={hex}
          />
        ))}
      </div>
    </div>
  );
}

const TAB_IDS: UiElementId[] = ['tabKaraoke', 'tabYoutube', 'tabSoundcloud', 'tabEffects'];
const CTRL_IDS: UiElementId[] = [
  'ctrlPlay',
  'ctrlNext',
  'ctrlReplay',
  'ctrlVocal',
  'ctrlVolDown',
  'ctrlVolUp',
];

export function InteractiveUiThemeView({
  theme,
  accentColor,
  onUpdateOverride,
  onApplyToGroup,
  onResetElement,
}: InteractiveUiThemeViewProps) {
  const [canvasMode, setCanvasMode] = useState<'home' | 'settings'>('home');
  const [selectedId, setSelectedId] = useState<UiElementId>('search');

  const meta = UI_ELEMENT_META.find((m) => m.id === selectedId) ?? UI_ELEMENT_META[0];
  const current = getResolvedElementStyle(theme, selectedId);
  const hasOverride = Boolean(theme.overrides?.[selectedId]);

  const elCls = (id: UiElementId, extra = '') =>
    `cursor-pointer transition select-none ${
      selectedId === id
        ? 'outline-2 outline-amber-400 outline-offset-1 z-20 relative'
        : 'hover:outline-1 hover:outline-white/60'
    } ${extra}`;

  const getSt = (id: UiElementId) => getResolvedElementStyle(theme, id);

  return (
    <div
      data-theme-ignore="true"
      className="space-y-3 rounded-xl bg-[#0B0D10] p-3.5 ring-1 ring-white/12"
    >
      {/* Top header & view switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-0.5">
          <div className="text-xs font-bold text-white">
            Khung xem trực tiếp giao diện ứng dụng (Chạm để chọn từng chi tiết)
          </div>
          <div className="text-[10px] text-slate-400">
            Bấm trực tiếp vào bất kỳ nút, tab, ô tìm kiếm, bàn phím hoặc mục Cài đặt trên khung 16:9 bên dưới để đổi màu &amp; viền riêng.
          </div>
        </div>
        <div className="inline-flex rounded-lg bg-[#13161B] p-0.5 ring-1 ring-white/10">
          <button
            type="button"
            data-theme-ignore="true"
            onClick={() => setCanvasMode('home')}
            style={canvasMode === 'home' ? { backgroundColor: accentColor, color: '#FFFFFF' } : undefined}
            className="rounded-md px-2.5 py-1 text-[10px] font-semibold text-slate-300 transition"
          >
            Màn chọn bài
          </button>
          <button
            type="button"
            data-theme-ignore="true"
            onClick={() => {
              setCanvasMode('settings');
              setSelectedId('settingsItem');
            }}
            style={canvasMode === 'settings' ? { backgroundColor: accentColor, color: '#FFFFFF' } : undefined}
            className="rounded-md px-2.5 py-1 text-[10px] font-semibold text-slate-300 transition"
          >
            Màn Cài đặt
          </button>
        </div>
      </div>

      {/* Main split: 16:9 Interactive App View + Inspector */}
      <div className="grid gap-3 xl:grid-cols-[1.35fr_1fr]">
        {/* Left: Interactive 16:9 KaraokeBox Mockup */}
        <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-[#07090D] p-2.5 ring-1 ring-white/15">
          {canvasMode === 'home' ? (
            <div className="grid h-full w-full grid-cols-[1.22fr_0.78fr] gap-2">
              {/* LEFT COLUMN */}
              <div className="flex min-w-0 min-h-0 flex-col gap-1.5">
                {/* Tier 1: Search + Settings */}
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    data-theme-ignore="true"
                    onClick={() => setSelectedId('search')}
                    style={styleToCss(getSt('search'))}
                    className={elCls(
                      'search',
                      'flex flex-1 min-w-0 items-center gap-1.5 rounded-lg px-2 py-1 text-left text-[10px] font-medium'
                    )}
                  >
                    <Search size={11} style={{ color: getSt('search').icon }} className="shrink-0" />
                    <span className="truncate">KARAOKE</span>
                  </button>
                  <button
                    type="button"
                    data-theme-ignore="true"
                    onClick={() => setSelectedId('settingsBtn')}
                    style={styleToCss(getSt('settingsBtn'))}
                    className={elCls(
                      'settingsBtn',
                      'inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-semibold'
                    )}
                  >
                    <Settings size={11} style={{ color: getSt('settingsBtn').icon }} />
                    <span>Cài đặt</span>
                  </button>
                </div>

                {/* Tier 2: Song Cards + Compact Floating Keyboard */}
                <div className="relative flex flex-1 min-h-0 flex-col rounded-lg bg-black/50 p-1.5 ring-1 ring-white/10 overflow-hidden">
                  <div className="grid grid-cols-3 gap-1.5">
                    {['Một Vòng VN', 'Hào Khí VN', 'Yêu Lại Từ Đầu', 'Con Đường Xưa', 'Nàng Thơ', 'Cắt Đôi Nỗi Sầu'].map(
                      (title) => (
                        <button
                          key={title}
                          type="button"
                          data-theme-ignore="true"
                          onClick={() => setSelectedId('songCard')}
                          style={styleToCss(getSt('songCard'))}
                          className={elCls(
                            'songCard',
                            'flex flex-col overflow-hidden rounded-md p-1 text-left'
                          )}
                        >
                          <div className="mb-1 flex aspect-video w-full items-center justify-end rounded-sm bg-gradient-to-br from-slate-700/70 to-slate-900 p-0.5">
                            <Mic size={9} style={{ color: getSt('songCard').icon }} />
                          </div>
                          <span className="truncate text-[8px] font-semibold leading-tight">
                            {title}
                          </span>
                        </button>
                      )
                    )}
                  </div>

                  {/* Compact floating virtual keyboard */}
                  <button
                    type="button"
                    data-theme-ignore="true"
                    onClick={() => setSelectedId('keyboard')}
                    style={styleToCss(getSt('keyboard'))}
                    className={elCls(
                      'keyboard',
                      'absolute inset-x-1.5 bottom-1.5 flex flex-col gap-0.5 rounded-lg p-1.5'
                    )}
                  >
                    <div className="flex gap-0.5">
                      {'qwertyuiop'.split('').map((k) => (
                        <span
                          key={k}
                          className="flex h-3.5 flex-1 items-center justify-center rounded-[3px] bg-white/12 text-[7px] font-bold"
                        >
                          {k}
                        </span>
                      ))}
                    </div>
                    <div className="flex gap-0.5">
                      <span className="flex h-3 w-7 items-center justify-center rounded-[3px] bg-white/12 text-[6px]">
                        ?123
                      </span>
                      <span className="flex h-3 flex-1 items-center justify-center rounded-[3px] bg-white/12 text-[6px]">
                        Tiếng Việt
                      </span>
                      <span className="flex h-3 w-6 items-center justify-center rounded-[3px] bg-amber-500/80 text-[6px] text-white">
                        →
                      </span>
                    </div>
                  </button>
                </div>

                {/* Tier 3: 4 Bottom Tabs */}
                <div className="grid grid-cols-4 gap-1">
                  {[
                    { id: 'tabKaraoke' as const, label: 'KARAOKE', Icon: Mic },
                    { id: 'tabYoutube' as const, label: 'YOUTUBE', Icon: Tv },
                    { id: 'tabSoundcloud' as const, label: 'SOUNDCLOUD', Icon: Music2 },
                    { id: 'tabEffects' as const, label: 'HIỆU ỨNG', Icon: SlidersHorizontal },
                  ].map(({ id, label, Icon }) => {
                    const st = getSt(id);
                    return (
                      <button
                        key={id}
                        type="button"
                        data-theme-ignore="true"
                        onClick={() => setSelectedId(id)}
                        style={styleToCss(st)}
                        className={elCls(
                          id,
                          'flex items-center justify-center gap-0.5 rounded-md px-1 py-1.5 text-[7px] sm:text-[8px] font-bold'
                        )}
                      >
                        <Icon size={9} style={{ color: st.icon }} className="shrink-0" />
                        <span className="truncate">{label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* RIGHT COLUMN */}
              <div className="flex min-w-0 min-h-0 flex-col gap-1.5 rounded-lg bg-black/50 p-1.5 ring-1 ring-white/10">
                {/* Preview TV Box */}
                <button
                  type="button"
                  data-theme-ignore="true"
                  onClick={() => setSelectedId('previewBox')}
                  style={styleToCss(getSt('previewBox'))}
                  className={elCls(
                    'previewBox',
                    'relative flex aspect-video w-full shrink-0 flex-col items-center justify-center rounded-md overflow-hidden'
                  )}
                >
                  <span className="text-[8px] font-bold opacity-80">KHUNG PREVIEW TV</span>
                  <span className="text-[7px] text-amber-300/90 mt-0.5">Rất khó để đánh mất...</span>
                </button>

                {/* Fake Seek Bar */}
                <div className="flex items-center gap-1 px-0.5">
                  <span className="font-mono text-[6px] text-slate-400">01:45</span>
                  <div className="h-1 flex-1 rounded-full bg-white/15 overflow-hidden">
                    <div className="h-full w-1/2 rounded-full bg-amber-400" />
                  </div>
                  <span className="font-mono text-[6px] text-slate-400">03:24</span>
                </div>

                {/* 6 Control Buttons */}
                <div className="grid grid-cols-6 gap-1">
                  {[
                    { id: 'ctrlPlay' as const, Icon: Pause, label: 'Phát' },
                    { id: 'ctrlNext' as const, Icon: SkipForward, label: 'Qua' },
                    { id: 'ctrlReplay' as const, Icon: RotateCcw, label: 'Lại' },
                    { id: 'ctrlVocal' as const, Icon: MicOff, label: 'Lời' },
                    { id: 'ctrlVolDown' as const, Icon: Volume1, label: 'Giảm' },
                    { id: 'ctrlVolUp' as const, Icon: Volume2, label: 'Tăng' },
                  ].map(({ id, Icon, label }) => {
                    const st = getSt(id);
                    return (
                      <button
                        key={id}
                        type="button"
                        data-theme-ignore="true"
                        onClick={() => setSelectedId(id)}
                        style={styleToCss(st)}
                        title={label}
                        className={elCls(
                          id,
                          'flex items-center justify-center rounded-md py-1.5 px-0.5'
                        )}
                      >
                        <Icon size={10} style={{ color: st.icon }} />
                      </button>
                    );
                  })}
                </div>

                {/* Next-up Queue Box */}
                <button
                  type="button"
                  data-theme-ignore="true"
                  onClick={() => setSelectedId('queueBox')}
                  style={styleToCss(getSt('queueBox'))}
                  className={elCls(
                    'queueBox',
                    'flex flex-1 min-h-0 flex-col rounded-md p-1.5 text-left'
                  )}
                >
                  <span className="border-b border-white/10 pb-0.5 text-[7px] font-bold">
                    Bài phát tiếp theo (2)
                  </span>
                  <span className="mt-1 truncate text-[6px] opacity-75">1. Nàng Thơ — Hoàng Dũng</span>
                  <span className="mt-0.5 truncate text-[6px] opacity-75">2. Cắt Đôi Nỗi Sầu</span>
                </button>
              </div>
            </div>
          ) : (
            /* Settings View inside 16:9 canvas */
            <div className="grid h-full w-full grid-cols-[0.42fr_1fr] gap-2 rounded-lg bg-[#12151B] p-2 ring-1 ring-white/10">
              <div className="flex flex-col gap-1 border-r border-white/10 pr-2">
                {[
                  { label: '1. Thoát cài đặt', Icon: LogOut },
                  { label: '2. Cài đặt chung', Icon: Settings },
                  { label: '3. Thư viện nhạc', Icon: Music2 },
                  { label: '4. Cài đặt YouTube', Icon: Tv },
                  { label: '5. Nâng cao', Icon: SlidersHorizontal },
                  { label: 'Tắt máy (Standby)', Icon: Power },
                ].map(({ label, Icon }) => {
                  const st = getSt('settingsItem');
                  return (
                    <button
                      key={label}
                      type="button"
                      data-theme-ignore="true"
                      onClick={() => setSelectedId('settingsItem')}
                      style={styleToCss(st)}
                      className={elCls(
                        'settingsItem',
                        'flex items-center gap-1.5 rounded-md px-2 py-1.5 text-left text-[8px] font-semibold'
                      )}
                    >
                      <Icon size={10} style={{ color: st.icon }} className="shrink-0" />
                      <span className="truncate">{label}</span>
                    </button>
                  );
                })}
              </div>
              <div className="flex flex-col justify-center gap-2 px-3 text-center">
                <div className="text-[11px] font-bold text-white">
                  Chọn mục menu Cài đặt bên trái
                </div>
                <div className="text-[9px] text-slate-400">
                  Mọi nút điều hướng trong bảng Cài đặt trên TV sẽ tự động đổi theo màu nền, màu chữ, màu icon và kiểu viền bạn chọn.
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right: Inspector for the currently selected element */}
        <div className="flex flex-col gap-2.5 rounded-xl bg-[#13161B] p-3 ring-1 ring-white/10">
          <div className="flex items-center justify-between gap-2">
            <select
              value={selectedId}
              onChange={(e) => {
                const next = e.target.value as UiElementId;
                setSelectedId(next);
                setCanvasMode(next === 'settingsItem' ? 'settings' : 'home');
              }}
              aria-label="Chọn chi tiết cần chỉnh sửa"
              className="flex-1 rounded-lg bg-[#0B0D10] px-2.5 py-1.5 text-xs font-bold text-white ring-1 ring-amber-400/50 focus:outline-none"
            >
              {UI_ELEMENT_META.map((m) => (
                <option key={m.id} value={m.id}>
                  Đang chọn: {m.label}
                </option>
              ))}
            </select>
            {hasOverride && (
              <button
                type="button"
                data-theme-ignore="true"
                onClick={() => onResetElement(selectedId)}
                className="inline-flex items-center gap-1 rounded-lg bg-white/8 px-2 py-1.5 text-[10px] font-semibold text-slate-300 hover:bg-white/15 hover:text-white shrink-0"
                title="Khôi phục riêng chi tiết này"
              >
                <RotateCcw size={11} />
                <span>Đặt lại</span>
              </button>
            )}
          </div>

          <MiniColorPicker
            label="Màu nền"
            value={current.bg}
            onChange={(bg) => onUpdateOverride(selectedId, { bg })}
          />
          <MiniColorPicker
            label="Màu chữ"
            value={current.fg}
            onChange={(fg) => onUpdateOverride(selectedId, { fg })}
          />
          <MiniColorPicker
            label="Màu icon"
            value={current.icon}
            onChange={(icon) => onUpdateOverride(selectedId, { icon })}
          />
          <MiniColorPicker
            label="Màu viền"
            value={current.borderColor}
            onChange={(borderColor) => onUpdateOverride(selectedId, { borderColor })}
          />

          <div className="space-y-1">
            <span className="text-[11px] text-slate-300">Kiểu viền</span>
            <div className="flex flex-wrap gap-1">
              {BORDER_STYLES.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  data-theme-ignore="true"
                  onClick={() => onUpdateOverride(selectedId, { borderStyle: st.id })}
                  style={
                    current.borderStyle === st.id
                      ? { backgroundColor: accentColor, color: '#FFFFFF' }
                      : undefined
                  }
                  className={`rounded-md px-2 py-1 text-[10px] font-semibold transition ${
                    current.borderStyle === st.id
                      ? ''
                      : 'bg-white/8 text-slate-300 hover:bg-white/15'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2 text-[11px] text-slate-300">
            <span className="shrink-0">Độ dày viền:</span>
            <input
              type="range"
              min={0}
              max={4}
              step={1}
              value={current.borderWidth}
              onChange={(e) =>
                onUpdateOverride(selectedId, { borderWidth: Number(e.target.value) })
              }
              className="flex-1 accent-amber-400"
            />
            <span className="w-7 text-right font-mono text-[10px] text-amber-300">
              {current.borderWidth}px
            </span>
          </div>

          {/* One-tap group copy helpers */}
          {(meta.group === 'tabs' || meta.group === 'controls') && (
            <button
              type="button"
              data-theme-ignore="true"
              onClick={() =>
                onApplyToGroup(
                  meta.group === 'tabs' ? TAB_IDS : CTRL_IDS,
                  { ...current }
                )
              }
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-white/10 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-white/18 transition"
            >
              <Copy size={12} />
              <span>
                {meta.group === 'tabs'
                  ? 'Áp dụng cho cả 4 tab dưới cùng'
                  : 'Áp dụng cho cả 6 nút phát'}
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
