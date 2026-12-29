import {
  Activity,
  Download,
  Eye,
  EyeOff,
  FolderPlus,
  HardDrive,
  LogOut,
  PlaySquare,
  Power,
  QrCode,
  RefreshCw,
  Settings,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useEffect, useState } from 'react';
import type {
  AppKeyboardType,
  AppLanguage,
  InAppGeneralSettings,
  LinkMode,
  TouchOrientation,
  WifiHotspotMode,
  YoutubeVideoQuality,
} from '../types';
import { getAppStrings } from '../utils/i18n';
import { UiThemeCustomizerCard } from './UiThemeCustomizerCard';

export const IN_APP_SETTINGS_KEY = 'karaoke_box_general_settings_v1';
const DEVICE_ID_KEY = 'karaoke_box_device_mac_id_v1';
const DEFAULT_UPDATE_MANIFEST_URL =
  'https://github.com/ledanh82-pixel/Appbox/releases/download/latest-apk/version.json';
const CURRENT_APP_VERSION = '3.68.8';
const CURRENT_APP_VERSION_CODE = 1;

function generateMacFormattedId(): string {
  const bytes = Array.from({ length: 6 }, () =>
    Math.floor(Math.random() * 256)
      .toString(16)
      .padStart(2, '0')
      .toUpperCase()
  );
  // Mark locally administered unicast MAC bit
  const first = (parseInt(bytes[0], 16) & 0xfe) | 0x02;
  bytes[0] = first.toString(16).padStart(2, '0').toUpperCase();
  return bytes.join(':');
}

function loadOrCreateDeviceId(): string {
  try {
    const saved = localStorage.getItem(DEVICE_ID_KEY);
    if (saved && saved.trim().length >= 12) return saved.trim();
    const created = generateMacFormattedId();
    localStorage.setItem(DEVICE_ID_KEY, created);
    return created;
  } catch {
    return '02:4B:42:4F:58:01';
  }
}

export function generateFiveDigitPasscode(): string {
  return String(Math.floor(10000 + Math.random() * 90000));
}

function detectWebViewVersion(): string {
  if (typeof navigator === 'undefined') return 'Chromium WebView';
  const ua = navigator.userAgent;
  const chromeMatch = ua.match(/Chrome\/([\d.]+)/);
  if (chromeMatch) return `Android System WebView / Chrome ${chromeMatch[1]}`;
  const safariMatch = ua.match(/Version\/([\d.]+)/);
  if (safariMatch) return `WebKit / Safari ${safariMatch[1]}`;
  return 'WebView Standard';
}

export const DEFAULT_IN_APP_GENERAL_SETTINGS: InAppGeneralSettings = {
  deviceId: '02:4B:42:4F:58:01',
  visibleTabs: {
    karaoke: true,
    youtube: true,
    soundcloud: true,
    effects: true,
  },
  tabColors: {
    karaoke: '#F59E0B',
    youtube: '#EF4444',
    soundcloud: '#F97316',
    effects: '#A855F7',
  },
  greetingText: '',
  greetingTextColor: '#FCD34D',
  greetingStrokeColor: '#000000',
  language: 'vi',
  scoringEnabled: false,
  disallowPrioritize: false,
  showQrOnTv: true,
  combinedSearch: false,
  hddPath: 'ADBOX.COM.VN',
  hddMounted: false,
  customHddFolderName: '',
  youtubeQuality: '1080p',
  keyboardType: 'karaoke',
  touchOrientation: 'landscape',
  autoStartOnBoot: true,
  bootDelaySec: 5,
  defaultVolume: 20,
  maxVolume: 100,
  roomControlIp: '',
  requirePasscode: false,
  passcode: '58392',
  linkMode: 'wifi_lan_hotspot',
  wifiHotspotMode: 'auto',
  deviceName: 'KBox-Karaoke',
  wifiPassword: '',
};

export function loadInAppGeneralSettings(): InAppGeneralSettings {
  const fallbackDeviceId = loadOrCreateDeviceId();
  try {
    const raw = localStorage.getItem(IN_APP_SETTINGS_KEY);
    if (!raw) {
      return {
        ...DEFAULT_IN_APP_GENERAL_SETTINGS,
        deviceId: fallbackDeviceId,
        passcode: generateFiveDigitPasscode(),
      };
    }
    const parsed = JSON.parse(raw) as Partial<InAppGeneralSettings> & {
      linkMode?: string;
    };
    const maxVolume =
      typeof parsed.maxVolume === 'number'
        ? Math.max(30, Math.min(100, Math.round(parsed.maxVolume)))
        : DEFAULT_IN_APP_GENERAL_SETTINGS.maxVolume;
    const defaultVolume =
      typeof parsed.defaultVolume === 'number'
        ? Math.max(0, Math.min(30, Math.round(parsed.defaultVolume)))
        : DEFAULT_IN_APP_GENERAL_SETTINGS.defaultVolume;
    const bootDelaySec =
      typeof parsed.bootDelaySec === 'number'
        ? Math.max(0, Math.min(60, Math.round(parsed.bootDelaySec)))
        : DEFAULT_IN_APP_GENERAL_SETTINGS.bootDelaySec;
    const vt = parsed.visibleTabs;
    const keyboardType: AppKeyboardType =
      parsed.keyboardType === 'android' || parsed.keyboardType === 'gboard'
        ? parsed.keyboardType
        : 'karaoke';
    const linkMode: LinkMode =
      parsed.linkMode === 'hotspot' || parsed.linkMode === 'wifi'
        ? parsed.linkMode
        : 'wifi_lan_hotspot';
    const language: AppLanguage =
      parsed.language === 'en' || parsed.language === 'zh' ? parsed.language : 'vi';
    const youtubeQuality: YoutubeVideoQuality =
      parsed.youtubeQuality === '720p' ? '720p' : '1080p';

    return {
      deviceId:
        typeof parsed.deviceId === 'string' && parsed.deviceId.trim()
          ? parsed.deviceId.trim()
          : fallbackDeviceId,
      visibleTabs: {
        karaoke: typeof vt?.karaoke === 'boolean' ? vt.karaoke : true,
        youtube: typeof vt?.youtube === 'boolean' ? vt.youtube : true,
        soundcloud: typeof vt?.soundcloud === 'boolean' ? vt.soundcloud : true,
        effects: typeof vt?.effects === 'boolean' ? vt.effects : true,
      },
      tabColors: {
        karaoke:
          typeof parsed.tabColors?.karaoke === 'string' &&
          /^#[0-9a-fA-F]{6}$/.test(parsed.tabColors.karaoke)
            ? parsed.tabColors.karaoke
            : DEFAULT_IN_APP_GENERAL_SETTINGS.tabColors.karaoke,
        youtube:
          typeof parsed.tabColors?.youtube === 'string' &&
          /^#[0-9a-fA-F]{6}$/.test(parsed.tabColors.youtube)
            ? parsed.tabColors.youtube
            : DEFAULT_IN_APP_GENERAL_SETTINGS.tabColors.youtube,
        soundcloud:
          typeof parsed.tabColors?.soundcloud === 'string' &&
          /^#[0-9a-fA-F]{6}$/.test(parsed.tabColors.soundcloud)
            ? parsed.tabColors.soundcloud
            : DEFAULT_IN_APP_GENERAL_SETTINGS.tabColors.soundcloud,
        effects:
          typeof parsed.tabColors?.effects === 'string' &&
          /^#[0-9a-fA-F]{6}$/.test(parsed.tabColors.effects)
            ? parsed.tabColors.effects
            : DEFAULT_IN_APP_GENERAL_SETTINGS.tabColors.effects,
      },
      greetingText: typeof parsed.greetingText === 'string' ? parsed.greetingText : '',
      greetingTextColor:
        typeof parsed.greetingTextColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(parsed.greetingTextColor)
          ? parsed.greetingTextColor
          : DEFAULT_IN_APP_GENERAL_SETTINGS.greetingTextColor,
      greetingStrokeColor:
        typeof parsed.greetingStrokeColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(parsed.greetingStrokeColor)
          ? parsed.greetingStrokeColor
          : DEFAULT_IN_APP_GENERAL_SETTINGS.greetingStrokeColor,
      language,
      scoringEnabled:
        typeof parsed.scoringEnabled === 'boolean' ? parsed.scoringEnabled : false,
      disallowPrioritize:
        typeof parsed.disallowPrioritize === 'boolean' ? parsed.disallowPrioritize : false,
      showQrOnTv: typeof parsed.showQrOnTv === 'boolean' ? parsed.showQrOnTv : true,
      combinedSearch:
        typeof parsed.combinedSearch === 'boolean' ? parsed.combinedSearch : false,
      hddPath:
        typeof parsed.hddPath === 'string' && parsed.hddPath.trim()
          ? parsed.hddPath.trim()
          : 'ADBOX.COM.VN',
      hddMounted: typeof parsed.hddMounted === 'boolean' ? parsed.hddMounted : false,
      customHddFolderName:
        typeof parsed.customHddFolderName === 'string' ? parsed.customHddFolderName : '',
      youtubeQuality,
      keyboardType,
      touchOrientation:
        parsed.touchOrientation === 'portrait' ? 'portrait' : 'landscape',
      autoStartOnBoot:
        typeof parsed.autoStartOnBoot === 'boolean'
          ? parsed.autoStartOnBoot
          : DEFAULT_IN_APP_GENERAL_SETTINGS.autoStartOnBoot,
      bootDelaySec,
      defaultVolume,
      maxVolume,
      roomControlIp:
        typeof parsed.roomControlIp === 'string'
          ? parsed.roomControlIp.replace(/[^0-9.]/g, '')
          : '',
      requirePasscode:
        typeof parsed.requirePasscode === 'boolean' ? parsed.requirePasscode : false,
      passcode:
        typeof parsed.passcode === 'string' && /^\d{5}$/.test(parsed.passcode)
          ? parsed.passcode
          : generateFiveDigitPasscode(),
      linkMode,
      wifiHotspotMode:
        parsed.wifiHotspotMode === 'always_on' || parsed.wifiHotspotMode === 'manual'
          ? parsed.wifiHotspotMode
          : 'auto',
      deviceName:
        typeof parsed.deviceName === 'string' && parsed.deviceName.trim()
          ? parsed.deviceName.trim()
          : 'KBox-Karaoke',
      wifiPassword:
        typeof parsed.wifiPassword === 'string' ? parsed.wifiPassword.slice(0, 8) : '',
    };
  } catch {
    return {
      ...DEFAULT_IN_APP_GENERAL_SETTINGS,
      deviceId: fallbackDeviceId,
      passcode: generateFiveDigitPasscode(),
    };
  }
}

type SettingsSection =
  | 'general'
  | 'library'
  | 'youtube'
  | 'advanced'
  | 'remote';

interface InAppSettingsOverlayProps {
  value: InAppGeneralSettings;
  accentColor: string;
  onChange: (next: InAppGeneralSettings) => void;
  onClose: () => void;
  onExitToLauncher?: () => void;
  onStandby?: () => void;
  onNotify?: (message: string) => void;
}

function SegmentedChoice<T extends string>({
  options,
  activeValue,
  accentColor,
  onSelect,
}: {
  options: { id: T; label: string }[];
  activeValue: T;
  accentColor: string;
  onSelect: (id: T) => void;
}) {
  return (
    <div className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-black/55 p-1 ring-1 ring-white/10">
      {options.map((opt) => {
        const active = opt.id === activeValue;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => onSelect(opt.id)}
            style={active ? { backgroundColor: accentColor, color: '#FFFFFF' } : undefined}
            className={`rounded-md px-2 py-1 text-[10px] font-medium transition whitespace-nowrap ${
              active ? '' : 'text-slate-300 hover:bg-white/10 hover:text-white'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

function ToggleSwitch({
  checked,
  accentColor,
  label,
  onToggle,
}: {
  checked: boolean;
  accentColor: string;
  label: string;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onToggle}
      style={checked ? { backgroundColor: accentColor } : undefined}
      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
        checked ? '' : 'bg-white/20'
      }`}
    >
      <span
        className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow transition-transform ${
          checked ? 'translate-x-4.5' : 'translate-x-1'
        }`}
      />
    </button>
  );
}

export function InAppSettingsOverlay({
  value,
  accentColor,
  onChange,
  onClose,
  onExitToLauncher,
  onStandby,
  onNotify,
}: InAppSettingsOverlayProps) {
  const t = getAppStrings(value.language);
  const [section, setSection] = useState<SettingsSection>('general');
  const [showWifiPassword, setShowWifiPassword] = useState(false);

  // Network info & diagnostics
  const [lanIp, setLanIp] = useState('...');
  const [wanIp, setWanIp] = useState('...');
  const [diagnosing, setDiagnosing] = useState(false);
  const [diagStatus, setDiagStatus] = useState<{ ok: boolean; text: string } | null>(null);

  // Update check
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateMsg, setUpdateMsg] = useState<string>('');
  const [remoteApkUrl, setRemoteApkUrl] = useState<string>('');

  // HDD folder creator (only 1 custom folder allowed)
  const [folderDraft, setFolderDraft] = useState(value.customHddFolderName);

  // WebView info
  const [webViewVersion] = useState<string>(detectWebViewVersion);
  const [webViewCheckMsg, setWebViewCheckMsg] = useState<string>('');

  // Remote QR
  const [remoteQrReady, setRemoteQrReady] = useState(false);

  useEffect(() => {
    let active = true;
    fetch('/api/network/info')
      .then((r) => r.json())
      .then((d) => {
        if (!active) return;
        setLanIp(typeof d?.lanIp === 'string' ? d.lanIp : '127.0.0.1');
        setWanIp(typeof d?.wanIp === 'string' ? d.wanIp : 'Không xác định');
      })
      .catch(() => {
        if (!active) return;
        setLanIp('127.0.0.1');
        setWanIp('Không xác định');
      });
    return () => {
      active = false;
    };
  }, []);

  const update = (patch: Partial<InAppGeneralSettings>) => {
    const next = { ...value, ...patch };
    onChange(next);
    window.dispatchEvent(
      new CustomEvent('karaoke:general-settings-changed', { detail: next })
    );
  };

  const handleDiagnoseNetwork = async () => {
    setDiagnosing(true);
    setDiagStatus(null);
    try {
      const res = await fetch('/api/network/diagnose');
      const data = await res.json();
      if (typeof data?.lanIp === 'string') setLanIp(data.lanIp);
      if (typeof data?.wanIp === 'string') setWanIp(data.wanIp);
      if (data?.ok) {
        setDiagStatus({ ok: true, text: t.diagnoseOk });
      } else {
        setDiagStatus({ ok: false, text: t.diagnoseErr });
      }
    } catch {
      setDiagStatus({ ok: false, text: t.diagnoseErr });
    } finally {
      setDiagnosing(false);
    }
  };

  const handleCheckUpdate = async () => {
    setCheckingUpdate(true);
    setUpdateMsg('');
    setRemoteApkUrl('');
    try {
      const res = await fetch(
        `/api/app-update/check?url=${encodeURIComponent(DEFAULT_UPDATE_MANIFEST_URL)}`
      );
      const data = await res.json();
      if (!res.ok || !data?.versionCode) {
        setUpdateMsg(
          typeof data?.error === 'string'
            ? data.error
            : 'Chưa tìm thấy bản cập nhật mới.'
        );
        return;
      }
      const remoteName = String(data.versionName || CURRENT_APP_VERSION);
      if (Number(data.versionCode) > CURRENT_APP_VERSION_CODE && data.apkUrl) {
        setRemoteApkUrl(String(data.apkUrl));
        setUpdateMsg(`Có phiên bản mới: v${remoteName}`);
      } else {
        setUpdateMsg(`Đang ở phiên bản mới nhất: KBOX ${CURRENT_APP_VERSION}`);
      }
    } catch {
      setUpdateMsg('Không kết nối được máy chủ cập nhật.');
    } finally {
      setCheckingUpdate(false);
    }
  };

  const handleAddSingleHddFolder = () => {
    const clean = folderDraft.trim().slice(0, 20);
    if (!clean) return;
    update({ customHddFolderName: clean });
    onNotify?.(`Đã tạo thư mục ổ cứng: ${clean}`);
  };

  const handleRemoveSingleHddFolder = () => {
    setFolderDraft('');
    update({ customHddFolderName: '' });
  };

  const handleGenerateQrAndRestart = () => {
    setRemoteQrReady(true);
    onNotify?.('Đã tạo mã QR cấu hình — đang khởi động lại phần mềm...');
    window.setTimeout(() => {
      window.location.reload();
    }, 1500);
  };

  const remotePayload = JSON.stringify({
    app: 'KBoxKaraoke',
    version: CURRENT_APP_VERSION,
    deviceId: value.deviceId,
    lanIp,
    lang: value.language,
    ytQuality: value.youtubeQuality,
    kb: value.keyboardType,
    passcode: value.requirePasscode ? value.passcode : '',
  });

  const navItems: { id: 'general' | 'library' | 'youtube' | 'advanced' | 'remote'; label: string; Icon: typeof Settings }[] = [
    { id: 'general', label: `2. ${t.tabGeneral}`, Icon: Settings },
    { id: 'library', label: `3. ${t.tabLibrary}`, Icon: HardDrive },
    { id: 'youtube', label: `4. ${t.tabYoutube}`, Icon: PlaySquare },
    { id: 'advanced', label: `5. ${t.tabAdvanced}`, Icon: SlidersHorizontal },
    { id: 'remote', label: `6. ${t.tabRemote}`, Icon: QrCode },
  ];

  return (
    <div
      className="absolute inset-0 z-50 flex h-full w-full flex-col overflow-hidden bg-[#0B0E13]"
      onClick={(e) => e.stopPropagation()}
    >
      {/* 16:9 TV-frame Settings overlay */}
      <div className="flex h-full w-full flex-col overflow-hidden bg-[#12151B]">
        <div className="grid min-h-0 flex-1 grid-cols-[160px_1fr] sm:grid-cols-[190px_1fr]">
          {/* Sidebar: 1. Exit Settings + 2..6 + direct actions from 7 & 8 (all left-aligned with icons) */}
          <aside className="flex min-h-0 flex-col border-r border-white/10 bg-[#0D1015] p-2.5 gap-1.5 overflow-y-auto">
            <button
              type="button"
              data-kbox-settings-item="true"
              data-ui-el="settingsItem"
              onClick={onClose}
              className="flex w-full items-center justify-start gap-2 rounded-lg bg-rose-500/20 px-2.5 py-2 text-left text-[11px] font-bold text-rose-200 ring-1 ring-rose-400/35 hover:bg-rose-500/30 transition whitespace-nowrap"
            >
              <LogOut size={13} className="shrink-0" />
              <span className="truncate">1. {t.exitSettings}</span>
            </button>

            <div className="h-px bg-white/10 my-0.5" />

            {navItems.map(({ id, label, Icon }) => {
              const active = section === id;
              return (
                <button
                  key={id}
                  type="button"
                  data-kbox-settings-item="true"
              data-ui-el="settingsItem"
                  onClick={() => setSection(id)}
                  style={
                    active
                      ? {
                          backgroundColor: `${accentColor}26`,
                          color: '#FFFFFF',
                          boxShadow: `inset 2px 0 0 ${accentColor}`,
                        }
                      : undefined
                  }
                  className={`flex w-full items-center justify-start gap-2 rounded-lg px-2.5 py-2 text-left text-[11px] font-semibold ring-1 transition whitespace-nowrap ${
                    active
                      ? 'ring-white/20'
                      : 'bg-white/[0.04] text-slate-300 ring-white/10 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icon size={13} className="shrink-0" />
                  <span className="truncate">{label}</span>
                </button>
              );
            })}

            <div className="h-px bg-white/10 my-0.5" />

            {/* Moved out from 7. Cài đặt Android */}
            <button
              type="button"
              data-kbox-settings-item="true"
              data-ui-el="settingsItem"
              onClick={() =>
                onNotify?.(
                  'Trên Android TV Box sẽ mở thẳng Cài đặt hệ thống (Settings).'
                )
              }
              className="flex w-full items-center justify-start gap-2 rounded-lg bg-white/[0.04] px-2.5 py-2 text-left text-[11px] font-semibold text-slate-200 ring-1 ring-white/10 hover:bg-white/10 hover:text-white transition whitespace-nowrap"
            >
              <Settings size={13} className="shrink-0" style={{ color: accentColor }} />
              <span className="truncate">{t.openAndroidSettings}</span>
            </button>

            <button
              type="button"
              data-kbox-settings-item="true"
              data-ui-el="settingsItem"
              onClick={() => onStandby?.()}
              className="flex w-full items-center justify-start gap-2 rounded-lg bg-rose-500/15 px-2.5 py-2 text-left text-[11px] font-semibold text-rose-200 ring-1 ring-rose-400/30 hover:bg-rose-500/25 transition whitespace-nowrap"
            >
              <Power size={13} className="shrink-0 text-rose-300" />
              <span className="truncate">{t.standbyBtn}</span>
            </button>

            {/* Moved out from 8. Thoát ứng dụng */}
            <button
              type="button"
              data-kbox-settings-item="true"
              data-ui-el="settingsItem"
              onClick={() => {
                onClose();
                onExitToLauncher?.();
              }}
              className="flex w-full items-center justify-start gap-2 rounded-lg bg-amber-500/15 px-2.5 py-2 text-left text-[11px] font-semibold text-amber-200 ring-1 ring-amber-400/30 hover:bg-amber-500/25 transition whitespace-nowrap"
            >
              <LogOut size={13} className="shrink-0 text-amber-300" />
              <span className="truncate">{t.exitAppBtn}</span>
            </button>
          </aside>

          {/* Content pane */}
          <div className="min-h-0 overflow-y-auto px-3.5 sm:px-5 py-2.5 text-[11px]">
            {/* 2. CÀI ĐẶT CHUNG */}
            {section === 'general' && (
              <div className="divide-y divide-white/8">
                {/* Mã thiết bị */}
                <div className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <div>
                    <div className="font-semibold text-white">{t.deviceId}</div>
                    <div className="text-[10px] text-slate-400">MAC / ID quản lý cấp quyền</div>
                  </div>
                  <span className="rounded-md bg-black/60 px-2.5 py-1 font-mono text-[11px] font-bold text-amber-300 ring-1 ring-white/10">
                    {value.deviceId}
                  </span>
                </div>

                {/* Phiên bản & Cập nhật */}
                <div className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <div>
                    <div className="font-semibold text-white">{t.appVersion}</div>
                    <div className="text-[10px] text-slate-400 font-mono">
                      KBOX {CURRENT_APP_VERSION} {updateMsg ? `· ${updateMsg}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={checkingUpdate}
                      onClick={handleCheckUpdate}
                      style={{ backgroundColor: accentColor }}
                      className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[10px] font-bold text-white hover:opacity-90 disabled:opacity-60 whitespace-nowrap"
                    >
                      <RefreshCw size={11} className={checkingUpdate ? 'animate-spin' : ''} />
                      <span>{t.updateButton}</span>
                    </button>
                    {remoteApkUrl && (
                      <a
                        href={remoteApkUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2 py-1.5 text-[10px] font-bold text-white"
                      >
                        <Download size={11} />
                        APK
                      </a>
                    )}
                  </div>
                </div>

                {/* Quản lý tắt/mở & đổi màu 4 thư mục ngoài màn hình */}
                <div className="py-2 space-y-1.5">
                  <div className="font-semibold text-white">{t.visibleFolders}</div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    {(
                      [
                        { key: 'karaoke', label: 'KARAOKE' },
                        { key: 'youtube', label: 'YOUTUBE' },
                        { key: 'soundcloud', label: 'SOUNDCLOUD' },
                        { key: 'effects', label: 'HIỆU ỨNG' },
                      ] as const
                    ).map((folder) => {
                      const on = value.visibleTabs[folder.key];
                      const folderColor =
                        value.tabColors?.[folder.key] ??
                        DEFAULT_IN_APP_GENERAL_SETTINGS.tabColors[folder.key];
                      return (
                        <div key={folder.key} className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              update({
                                visibleTabs: {
                                  ...value.visibleTabs,
                                  [folder.key]: !on,
                                },
                              })
                            }
                            style={
                              on
                                ? {
                                    backgroundColor: `${folderColor}30`,
                                    borderColor: folderColor,
                                  }
                                : undefined
                            }
                            className={`flex-1 min-w-0 truncate rounded-md border px-2 py-1 text-[10px] font-bold transition ${
                              on
                                ? 'text-white'
                                : 'border-white/10 bg-black/40 text-slate-500 line-through'
                            }`}
                          >
                            {folder.label}: {on ? t.on : t.off}
                          </button>
                          <label
                            title={`Đổi màu mục ${folder.label}`}
                            className="relative h-6 w-6 shrink-0 cursor-pointer overflow-hidden rounded-md ring-1 ring-white/25"
                            style={{ backgroundColor: folderColor }}
                          >
                            <input
                              type="color"
                              value={folderColor}
                              onChange={(e) =>
                                update({
                                  tabColors: {
                                    ...value.tabColors,
                                    [folder.key]: e.target.value,
                                  },
                                })
                              }
                              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                            />
                          </label>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Màu & Viền toàn ứng dụng */}
                <div className="py-2">
                  <UiThemeCustomizerCard accentColor={accentColor} compact />
                </div>

                {/* Lời chào */}
                <div className="py-2 space-y-2">
                  <div className="font-semibold text-white">{t.greetingLabel}</div>
                  <input
                    type="text"
                    value={value.greetingText}
                    onChange={(e) => update({ greetingText: e.target.value })}
                    placeholder={t.greetingPlaceholder}
                    className="w-full rounded-lg bg-black/60 px-2.5 py-1.5 text-[11px] text-white placeholder:text-slate-500 ring-1 ring-white/15 focus:outline-none"
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {/* 1. Đổi màu chữ & ô chọn màu */}
                    <div className="flex flex-col gap-1 rounded-lg bg-black/35 p-2 ring-1 ring-white/10">
                      <span className="text-[10px] font-semibold text-slate-300">
                        {value.language === 'en'
                          ? '1. Text Color'
                          : value.language === 'zh'
                          ? '1. 文字颜色'
                          : '1. Màu chữ'}
                      </span>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <input
                          type="color"
                          value={value.greetingTextColor}
                          onChange={(e) =>
                            update({ greetingTextColor: e.target.value })
                          }
                          aria-label="Chọn màu chữ lời chào"
                          className="h-6 w-8 cursor-pointer rounded border border-white/20 bg-transparent p-0"
                        />
                        {['#FFFFFF', '#FCD34D', '#EF4444', '#22D3EE', '#4ADE80', '#F472B6'].map(
                          (hex) => (
                            <button
                              key={`fg-${hex}`}
                              type="button"
                              data-theme-swatch="true"
                              onClick={() => update({ greetingTextColor: hex })}
                              style={{ backgroundColor: hex }}
                              className={`h-5 w-5 rounded ring-1 transition ${
                                value.greetingTextColor.toLowerCase() ===
                                hex.toLowerCase()
                                  ? 'ring-2 ring-white scale-110'
                                  : 'ring-white/25 hover:scale-105'
                              }`}
                              title={hex}
                            />
                          )
                        )}
                      </div>
                    </div>

                    {/* 2. Viền ngoài chữ & ô chọn màu */}
                    <div className="flex flex-col gap-1 rounded-lg bg-black/35 p-2 ring-1 ring-white/10">
                      <span className="text-[10px] font-semibold text-slate-300">
                        {value.language === 'en'
                          ? '2. Text Outline'
                          : value.language === 'zh'
                          ? '2. 文字描边'
                          : '2. Viền ngoài chữ'}
                      </span>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <input
                          type="color"
                          value={value.greetingStrokeColor}
                          onChange={(e) =>
                            update({ greetingStrokeColor: e.target.value })
                          }
                          aria-label="Chọn màu viền ngoài chữ lời chào"
                          className="h-6 w-8 cursor-pointer rounded border border-white/20 bg-transparent p-0"
                        />
                        {['#000000', '#FFFFFF', '#7F1D1D', '#1E3A8A', '#064E3B', '#B45309'].map(
                          (hex) => (
                            <button
                              key={`st-${hex}`}
                              type="button"
                              data-theme-swatch="true"
                              onClick={() => update({ greetingStrokeColor: hex })}
                              style={{ backgroundColor: hex }}
                              className={`h-5 w-5 rounded ring-1 transition ${
                                value.greetingStrokeColor.toLowerCase() ===
                                hex.toLowerCase()
                                  ? 'ring-2 ring-white scale-110'
                                  : 'ring-white/25 hover:scale-105'
                              }`}
                              title={hex}
                            />
                          )
                        )}
                      </div>
                    </div>
                  </div>
                  {value.greetingText.trim() && (
                    <div className="rounded bg-black/50 px-2.5 py-1 text-center text-xs font-extrabold truncate">
                      <span
                        style={{
                          color: value.greetingTextColor,
                          textShadow: `-1px -1px 0 ${value.greetingStrokeColor}, 1px -1px 0 ${value.greetingStrokeColor}, -1px 1px 0 ${value.greetingStrokeColor}, 1px 1px 0 ${value.greetingStrokeColor}, 0 -1px 0 ${value.greetingStrokeColor}, 0 1px 0 ${value.greetingStrokeColor}, -1px 0 0 ${value.greetingStrokeColor}, 1px 0 0 ${value.greetingStrokeColor}`,
                        }}
                      >
                        {value.greetingText.trim()}
                      </span>
                    </div>
                  )}
                </div>

                {/* IP LAN / IP WAN / Chẩn đoán mạng */}
                <div className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <div className="flex flex-wrap items-center gap-3 text-[11px]">
                    <div>
                      <span className="text-slate-400">{t.lanIp}: </span>
                      <span className="font-mono font-bold text-white">{lanIp}</span>
                    </div>
                    <div>
                      <span className="text-slate-400">{t.wanIp}: </span>
                      <span className="font-mono font-bold text-white">{wanIp}</span>
                    </div>
                    {diagStatus && (
                      <span
                        className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                          diagStatus.ok
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-rose-500/20 text-rose-300'
                        }`}
                      >
                        {diagStatus.text}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={diagnosing}
                    onClick={handleDiagnoseNetwork}
                    className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1.5 text-[10px] font-semibold text-white hover:bg-white/15 disabled:opacity-60 whitespace-nowrap"
                  >
                    <Activity size={11} />
                    <span>{diagnosing ? '...' : t.diagnoseBtn}</span>
                  </button>
                </div>

                {/* Ngôn ngữ trong ứng dụng */}
                <div className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <div className="font-semibold text-white">{t.languageLabel}</div>
                  <SegmentedChoice<AppLanguage>
                    options={[
                      { id: 'vi', label: 'Tiếng Việt' },
                      { id: 'en', label: 'Tiếng Anh' },
                      { id: 'zh', label: '中文 (简体)' },
                    ]}
                    activeValue={value.language}
                    accentColor={accentColor}
                    onSelect={(language) => update({ language })}
                  />
                </div>

                {/* Chấm điểm */}
                <div className="flex items-center justify-between gap-2 py-2">
                  <div className="font-semibold text-white">{t.scoringLabel}</div>
                  <ToggleSwitch
                    checked={value.scoringEnabled}
                    accentColor={accentColor}
                    label={t.scoringLabel}
                    onToggle={() => update({ scoringEnabled: !value.scoringEnabled })}
                  />
                </div>

                {/* Không cho ưu tiên bài hát */}
                <div className="flex items-center justify-between gap-2 py-2">
                  <div className="font-semibold text-white">{t.disallowPrioritizeLabel}</div>
                  <ToggleSwitch
                    checked={value.disallowPrioritize}
                    accentColor={accentColor}
                    label={t.disallowPrioritizeLabel}
                    onToggle={() =>
                      update({ disallowPrioritize: !value.disallowPrioritize })
                    }
                  />
                </div>

                {/* Chọn bài bằng mã QR */}
                <div className="flex items-center justify-between gap-2 py-2">
                  <div className="font-semibold text-white">{t.qrOnTvLabel}</div>
                  <ToggleSwitch
                    checked={value.showQrOnTv}
                    accentColor={accentColor}
                    label={t.qrOnTvLabel}
                    onToggle={() => update({ showQrOnTv: !value.showQrOnTv })}
                  />
                </div>

                {/* Tìm kiếm tổng hợp */}
                <div className="flex items-center justify-between gap-2 py-2">
                  <div className="font-semibold text-white">{t.combinedSearchLabel}</div>
                  <ToggleSwitch
                    checked={value.combinedSearch}
                    accentColor={accentColor}
                    label={t.combinedSearchLabel}
                    onToggle={() => update({ combinedSearch: !value.combinedSearch })}
                  />
                </div>
              </div>
            )}

            {/* 3. THƯ VIỆN NHẠC */}
            {section === 'library' && (
              <div className="space-y-3 py-1">
                <div className="rounded-lg bg-black/50 p-3 ring-1 ring-white/10 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 font-semibold text-white">
                      <HardDrive size={14} style={{ color: accentColor }} />
                      <span>{t.hddMusicLabel}</span>
                    </div>
                    <span
                      className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                        value.hddMounted
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-amber-500/20 text-amber-300'
                      }`}
                    >
                      {value.hddMounted ? value.hddPath : t.hddMissing}
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-400">
                    Định dạng yêu cầu: file <code className="text-slate-200">.mp4</code> đã chuyển đổi sang <code className="text-slate-200">.yt</code> tương thích đầu phát Box Android. Đường dẫn mặc định: <code className="text-amber-300">{value.hddPath}</code>.
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={value.hddPath}
                      onChange={(e) => update({ hddPath: e.target.value })}
                      placeholder="ADBOX.COM.VN"
                      className="flex-1 min-w-[160px] rounded-lg bg-black/60 px-2.5 py-1.5 font-mono text-[11px] text-white ring-1 ring-white/15 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => update({ hddMounted: !value.hddMounted })}
                      className="rounded-lg bg-white/10 px-2.5 py-1.5 text-[10px] font-semibold text-white hover:bg-white/15"
                    >
                      {value.hddMounted ? 'Ngắt giả lập ổ cứng' : 'Gắn ổ cứng (.yt)'}
                    </button>
                  </div>
                </div>

                {/* Chỉ duy nhất 1 thư mục người dùng tự đặt tên */}
                <div className="rounded-lg bg-black/50 p-3 ring-1 ring-white/10 space-y-2">
                  <div className="font-semibold text-white">{t.addFolderBtn}</div>
                  <div className="text-[10px] text-slate-400">
                    Tạo duy nhất 1 thư mục lưu trữ từ ổ cứng — sau khi thêm sẽ hiển thị ở thanh nút ngoài màn hình chính.
                  </div>
                  {value.customHddFolderName ? (
                    <div className="flex items-center justify-between gap-2 rounded-lg bg-white/5 px-3 py-2 ring-1 ring-white/10">
                      <span className="font-bold text-white">{value.customHddFolderName}</span>
                      <button
                        type="button"
                        onClick={handleRemoveSingleHddFolder}
                        className="inline-flex items-center gap-1 rounded bg-rose-500/20 px-2 py-1 text-[10px] font-semibold text-rose-200 hover:bg-rose-500/30"
                      >
                        <Trash2 size={11} />
                        Xóa
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={folderDraft}
                        onChange={(e) => setFolderDraft(e.target.value)}
                        placeholder={t.folderNamePlaceholder}
                        className="flex-1 rounded-lg bg-black/60 px-2.5 py-1.5 text-[11px] text-white placeholder:text-slate-500 ring-1 ring-white/15 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={handleAddSingleHddFolder}
                        style={{ backgroundColor: accentColor }}
                        className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-[10px] font-bold text-white whitespace-nowrap"
                      >
                        <FolderPlus size={12} />
                        {t.addFolderBtn}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* 4. CÀI ĐẶT YOUTUBE */}
            {section === 'youtube' && (
              <div className="divide-y divide-white/8">
                <div className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <div>
                    <div className="font-semibold text-white">{t.ytPremiumLabel}</div>
                    <div className="text-[10px] text-slate-400">
                      Đăng nhập theo điều khoản Google trên thiết bị của bạn
                    </div>
                  </div>
                  <a
                    href="https://accounts.google.com/ServiceLogin?service=youtube"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-lg bg-red-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-red-500 whitespace-nowrap"
                  >
                    {t.ytLoginBtn}
                  </a>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <div>
                    <div className="font-semibold text-white">{t.webviewLabel}</div>
                    <div className="text-[10px] font-mono text-slate-300">
                      {webViewVersion}
                      {webViewCheckMsg ? ` · ${webViewCheckMsg}` : ''}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setWebViewCheckMsg('Đang ở phiên bản trình duyệt mới nhất.')
                    }
                    className="rounded-lg bg-white/10 px-3 py-1.5 text-[10px] font-semibold text-white hover:bg-white/15 whitespace-nowrap"
                  >
                    {t.checkUpdateBtn}
                  </button>
                </div>

                <div className="py-3 space-y-2">
                  <div className="font-semibold text-white">{t.ytQualityLabel}</div>
                  <div className="grid grid-cols-2 gap-2 max-w-[260px]">
                    {(['720p', '1080p'] as const).map((q) => {
                      const active = value.youtubeQuality === q;
                      return (
                        <button
                          key={q}
                          type="button"
                          onClick={() => update({ youtubeQuality: q })}
                          style={
                            active
                              ? { backgroundColor: accentColor, color: '#FFFFFF' }
                              : undefined
                          }
                          className={`rounded-lg py-2.5 text-center text-xs font-bold ring-1 ring-white/15 transition ${
                            active
                              ? ''
                              : 'bg-black/50 text-slate-300 hover:bg-white/10 hover:text-white'
                          }`}
                        >
                          {q.toUpperCase()}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* 5. CÀI ĐẶT NÂNG CAO */}
            {section === 'advanced' && (
              <div className="divide-y divide-white/8">
                {/* Bàn phím chọn bài */}
                <div className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <div className="font-semibold text-white">{t.keyboardLabel}</div>
                  <SegmentedChoice<AppKeyboardType>
                    options={[
                      { id: 'karaoke', label: t.kbKaraoke },
                      { id: 'android', label: t.kbAndroid },
                      { id: 'gboard', label: t.kbGboard },
                    ]}
                    activeValue={value.keyboardType}
                    accentColor={accentColor}
                    onSelect={(keyboardType) => update({ keyboardType })}
                  />
                </div>

                {/* Giao diện màn hình cảm ứng */}
                <div className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <div className="font-semibold text-white">{t.touchOrientationLabel}</div>
                  <SegmentedChoice<TouchOrientation>
                    options={[
                      { id: 'landscape', label: t.orientLandscape },
                      { id: 'portrait', label: t.orientPortrait },
                    ]}
                    activeValue={value.touchOrientation}
                    accentColor={accentColor}
                    onSelect={(touchOrientation) => update({ touchOrientation })}
                  />
                </div>

                {/* Khởi động cùng thiết bị */}
                <div className="flex items-center justify-between gap-2 py-2">
                  <div className="font-semibold text-white">{t.autoStartLabel}</div>
                  <ToggleSwitch
                    checked={value.autoStartOnBoot}
                    accentColor={accentColor}
                    label={t.autoStartLabel}
                    onToggle={() => update({ autoStartOnBoot: !value.autoStartOnBoot })}
                  />
                </div>

                {/* Thời gian khởi động 0–60s */}
                <div className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <div className="font-semibold text-white">{t.bootDelayLabel}</div>
                  <div className="flex items-center gap-2">
                    <input
                      type="range"
                      min={0}
                      max={60}
                      step={1}
                      value={value.bootDelaySec}
                      onChange={(e) => update({ bootDelaySec: Number(e.target.value) })}
                      className="h-1.5 w-32 cursor-pointer"
                      style={{ accentColor }}
                    />
                    <span className="font-mono text-[11px] text-white w-12 text-right">
                      {value.bootDelaySec}s
                    </span>
                  </div>
                </div>

                {/* Âm lượng mặc định 0%–30% */}
                <div className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <div className="font-semibold text-white">{t.defaultVolLabel}</div>
                  <div className="flex items-center gap-2">
                    <input
                      type="range"
                      min={0}
                      max={30}
                      step={1}
                      value={value.defaultVolume}
                      onChange={(e) => update({ defaultVolume: Number(e.target.value) })}
                      className="h-1.5 w-32 cursor-pointer"
                      style={{ accentColor }}
                    />
                    <span className="font-mono text-[11px] text-white w-12 text-right">
                      {value.defaultVolume}%
                    </span>
                  </div>
                </div>

                {/* Âm lượng tối đa 30%–100% */}
                <div className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <div className="font-semibold text-white">{t.maxVolLabel}</div>
                  <div className="flex items-center gap-2">
                    <input
                      type="range"
                      min={30}
                      max={100}
                      step={1}
                      value={value.maxVolume}
                      onChange={(e) => update({ maxVolume: Number(e.target.value) })}
                      className="h-1.5 w-32 cursor-pointer"
                      style={{ accentColor }}
                    />
                    <span className="font-mono text-[11px] text-white w-12 text-right">
                      {value.maxVolume}%
                    </span>
                  </div>
                </div>

                {/* IP điều khiển phòng (chỉ số) */}
                <div className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <div className="font-semibold text-white">{t.roomIpLabel}</div>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={value.roomControlIp}
                    onChange={(e) =>
                      update({
                        roomControlIp: e.target.value.replace(/[^0-9.]/g, ''),
                      })
                    }
                    placeholder="192.168.1.10"
                    className="w-44 rounded-lg bg-black/60 px-2.5 py-1.5 font-mono text-[11px] text-white placeholder:text-slate-500 ring-1 ring-white/15 focus:outline-none"
                  />
                </div>

                {/* Yêu cầu passcode 5 số */}
                <div className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <div>
                    <div className="font-semibold text-white">{t.requirePasscodeLabel}</div>
                    {value.requirePasscode && (
                      <div className="text-[10px] font-mono text-amber-300">
                        Passcode TV: <strong>{value.passcode}</strong>
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {value.requirePasscode && (
                      <button
                        type="button"
                        onClick={() => update({ passcode: generateFiveDigitPasscode() })}
                        className="rounded bg-white/10 px-2 py-1 text-[10px] text-slate-200 hover:bg-white/15"
                      >
                        Đổi số
                      </button>
                    )}
                    <ToggleSwitch
                      checked={value.requirePasscode}
                      accentColor={accentColor}
                      label={t.requirePasscodeLabel}
                      onToggle={() => {
                        const nextOn = !value.requirePasscode;
                        update({
                          requirePasscode: nextOn,
                          passcode: nextOn
                            ? generateFiveDigitPasscode()
                            : value.passcode,
                        });
                      }}
                    />
                  </div>
                </div>

                {/* Cho phép kết nối chọn bài */}
                <div className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <div className="font-semibold text-white">{t.linkModeLabel}</div>
                  <SegmentedChoice<LinkMode>
                    options={[
                      { id: 'wifi_lan_hotspot', label: 'WiFi + LAN + Hotspot' },
                      { id: 'hotspot', label: 'Hotspot' },
                      { id: 'wifi', label: 'WiFi' },
                    ]}
                    activeValue={value.linkMode}
                    accentColor={accentColor}
                    onSelect={(linkMode) => update({ linkMode })}
                  />
                </div>

                {/* Tự động phát WiFi */}
                <div className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <div className="font-semibold text-white">{t.wifiAutoLabel}</div>
                  <SegmentedChoice<WifiHotspotMode>
                    options={[
                      { id: 'auto', label: t.wifiAuto },
                      { id: 'always_on', label: t.wifiAlwaysOn },
                      { id: 'manual', label: t.wifiManual },
                    ]}
                    activeValue={value.wifiHotspotMode}
                    accentColor={accentColor}
                    onSelect={(wifiHotspotMode) => update({ wifiHotspotMode })}
                  />
                </div>

                {/* Tên thiết bị */}
                <div className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <div className="font-semibold text-white">{t.deviceNameLabel}</div>
                  <input
                    type="text"
                    value={value.deviceName}
                    onChange={(e) => update({ deviceName: e.target.value })}
                    placeholder="KBox-Karaoke"
                    className="w-44 rounded-lg bg-black/60 px-2.5 py-1.5 text-[11px] text-white placeholder:text-slate-500 ring-1 ring-white/15 focus:outline-none"
                  />
                </div>

                {/* Mật khẩu WiFi (8 ký tự) */}
                <div className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <div className="font-semibold text-white">{t.wifiPasswordLabel}</div>
                  <div className="relative w-44">
                    <input
                      type={showWifiPassword ? 'text' : 'password'}
                      maxLength={8}
                      value={value.wifiPassword}
                      onChange={(e) =>
                        update({ wifiPassword: e.target.value.slice(0, 8) })
                      }
                      placeholder="12345678"
                      className="w-full rounded-lg bg-black/60 py-1.5 pl-2.5 pr-8 font-mono text-[11px] text-white placeholder:text-slate-500 ring-1 ring-white/15 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowWifiPassword((v) => !v)}
                      aria-label={showWifiPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                    >
                      {showWifiPassword ? <EyeOff size={13} /> : <Eye size={13} />}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* 6. HỖ TRỢ TỪ XA (chỉ hiện mã QR & thông tin kết nối, giữ nguyên tại mục này cho tới khi kết thúc để tự khởi động lại) */}
            {section === 'remote' && (
              <div className="flex h-full min-h-[340px] flex-col items-center justify-center gap-4 py-6 text-center">
                <div className="rounded-xl bg-white p-3.5 shadow-xl">
                  <QRCodeSVG value={remotePayload} size={184} />
                </div>
                <div className="font-mono text-xs font-semibold text-slate-200">
                  ID: {value.deviceId} · LAN: {lanIp} · PIN: {value.passcode}
                </div>
                <button
                  type="button"
                  onClick={handleGenerateQrAndRestart}
                  style={{ backgroundColor: accentColor }}
                  className="inline-flex items-center gap-1.5 rounded-lg px-5 py-2.5 text-xs font-bold text-white hover:opacity-90"
                >
                  <QrCode size={14} />
                  <span>
                    {remoteQrReady
                      ? value.language === 'zh'
                        ? '正在重启...'
                        : value.language === 'en'
                        ? 'Restarting...'
                        : 'Đang khởi động lại...'
                      : value.language === 'zh'
                      ? '结束远程控制并重启'
                      : value.language === 'en'
                      ? 'End remote session & restart'
                      : 'Kết thúc điều khiển & khởi động lại'}
                  </span>
                </button>
              </div>
            )}

          </div>
        </div>
      </div>
    </div>
  );
}
