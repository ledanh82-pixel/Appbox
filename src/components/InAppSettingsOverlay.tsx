import { Download, Eye, EyeOff, RefreshCw, X } from 'lucide-react';
import { useState } from 'react';
import type {
  AppKeyboardType,
  InAppGeneralSettings,
  LinkMode,
  TouchOrientation,
  WifiHotspotMode,
} from '../types';

export const IN_APP_SETTINGS_KEY = 'karaoke_box_general_settings_v1';

export const DEFAULT_IN_APP_GENERAL_SETTINGS: InAppGeneralSettings = {
  keyboardType: 'android',
  touchOrientation: 'landscape',
  autoStartOnBoot: true,
  bootDelaySec: 5,
  defaultVolume: 10,
  maxVolume: 15,
  roomControlIp: '',
  requirePasscode: false,
  linkMode: 'wifi_lan_hotspot',
  wifiHotspotMode: 'auto',
  wifiPassword: '',
};

export function loadInAppGeneralSettings(): InAppGeneralSettings {
  try {
    const raw = localStorage.getItem(IN_APP_SETTINGS_KEY);
    if (!raw) return DEFAULT_IN_APP_GENERAL_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<InAppGeneralSettings>;
    const maxVolume =
      typeof parsed.maxVolume === 'number'
        ? Math.max(10, Math.min(15, Math.round(parsed.maxVolume)))
        : DEFAULT_IN_APP_GENERAL_SETTINGS.maxVolume;
    const defaultVolume =
      typeof parsed.defaultVolume === 'number'
        ? Math.max(0, Math.min(maxVolume, Math.round(parsed.defaultVolume)))
        : DEFAULT_IN_APP_GENERAL_SETTINGS.defaultVolume;
    const bootDelaySec =
      typeof parsed.bootDelaySec === 'number'
        ? Math.max(0, Math.min(50, Math.round(parsed.bootDelaySec)))
        : DEFAULT_IN_APP_GENERAL_SETTINGS.bootDelaySec;
    return {
      keyboardType:
        parsed.keyboardType === 'gboard' ? 'gboard' : 'android',
      touchOrientation:
        parsed.touchOrientation === 'portrait' ? 'portrait' : 'landscape',
      autoStartOnBoot:
        typeof parsed.autoStartOnBoot === 'boolean'
          ? parsed.autoStartOnBoot
          : DEFAULT_IN_APP_GENERAL_SETTINGS.autoStartOnBoot,
      bootDelaySec,
      defaultVolume,
      maxVolume,
      roomControlIp: typeof parsed.roomControlIp === 'string' ? parsed.roomControlIp : '',
      requirePasscode:
        typeof parsed.requirePasscode === 'boolean'
          ? parsed.requirePasscode
          : DEFAULT_IN_APP_GENERAL_SETTINGS.requirePasscode,
      linkMode:
        parsed.linkMode === 'hotspot' || parsed.linkMode === 'network_ip'
          ? parsed.linkMode
          : 'wifi_lan_hotspot',
      wifiHotspotMode:
        parsed.wifiHotspotMode === 'always_on' || parsed.wifiHotspotMode === 'manual'
          ? parsed.wifiHotspotMode
          : 'auto',
      wifiPassword: typeof parsed.wifiPassword === 'string' ? parsed.wifiPassword : '',
    };
  } catch {
    return DEFAULT_IN_APP_GENERAL_SETTINGS;
  }
}

interface InAppSettingsOverlayProps {
  value: InAppGeneralSettings;
  accentColor: string;
  onChange: (next: InAppGeneralSettings) => void;
  onClose: () => void;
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
            className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition whitespace-nowrap ${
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
      className={`relative inline-flex h-5 w-10 shrink-0 items-center rounded-full transition-colors ${
        checked ? '' : 'bg-white/20'
      }`}
    >
      <span
        className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow transition-transform ${
          checked ? 'translate-x-5' : 'translate-x-1'
        }`}
      />
    </button>
  );
}

const APP_UPDATE_PREFS_KEY = 'karaoke_box_app_update_prefs_v1';
const DEFAULT_UPDATE_MANIFEST_URL =
  'https://github.com/ledanh82-pixel/Appbox/releases/download/latest-apk/version.json';
const CURRENT_WEB_VERSION_CODE = 1;
const CURRENT_WEB_VERSION_NAME = '1.0.1';

interface AppUpdatePrefs {
  manifestUrl: string;
  autoCheck: boolean;
}

interface RemoteUpdateInfo {
  versionCode: number;
  versionName: string;
  apkUrl: string;
  releaseNotes: string;
  updatedAt: string;
}

function loadAppUpdatePrefs(): AppUpdatePrefs {
  try {
    const raw = localStorage.getItem(APP_UPDATE_PREFS_KEY);
    if (!raw) {
      return { manifestUrl: DEFAULT_UPDATE_MANIFEST_URL, autoCheck: true };
    }
    const parsed = JSON.parse(raw) as Partial<AppUpdatePrefs>;
    return {
      manifestUrl:
        typeof parsed.manifestUrl === 'string' && parsed.manifestUrl.trim()
          ? parsed.manifestUrl.trim()
          : DEFAULT_UPDATE_MANIFEST_URL,
      autoCheck: typeof parsed.autoCheck === 'boolean' ? parsed.autoCheck : true,
    };
  } catch {
    return { manifestUrl: DEFAULT_UPDATE_MANIFEST_URL, autoCheck: true };
  }
}

export function InAppSettingsOverlay({
  value,
  accentColor,
  onChange,
  onClose,
}: InAppSettingsOverlayProps) {
  const [section, setSection] = useState<'general' | 'update'>('general');
  const [showWifiPassword, setShowWifiPassword] = useState(false);
  const [updatePrefs, setUpdatePrefs] = useState<AppUpdatePrefs>(() =>
    loadAppUpdatePrefs()
  );
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [remoteUpdate, setRemoteUpdate] = useState<RemoteUpdateInfo | null>(null);
  const [updateError, setUpdateError] = useState('');

  const saveUpdatePrefs = (patch: Partial<AppUpdatePrefs>) => {
    const next = { ...updatePrefs, ...patch };
    setUpdatePrefs(next);
    try {
      localStorage.setItem(APP_UPDATE_PREFS_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  };

  const handleCheckUpdate = async () => {
    setCheckingUpdate(true);
    setUpdateError('');
    try {
      const res = await fetch(
        `/api/app-update/check?url=${encodeURIComponent(updatePrefs.manifestUrl)}`
      );
      const data = await res.json();
      if (!res.ok) {
        setRemoteUpdate(null);
        setUpdateError(
          typeof data?.error === 'string'
            ? data.error
            : 'Chưa kiểm tra được bản cập nhật.'
        );
        return;
      }
      if (!data?.versionCode || !data?.apkUrl) {
        setRemoteUpdate(null);
        setUpdateError('Tệp version.json chưa đầy đủ thông tin.');
        return;
      }
      setRemoteUpdate({
        versionCode: Number(data.versionCode),
        versionName: String(data.versionName || `1.0.${data.versionCode}`),
        apkUrl: String(data.apkUrl),
        releaseNotes: String(data.releaseNotes || 'Sửa lỗi và cải tiến.'),
        updatedAt: String(data.updatedAt || ''),
      });
    } catch {
      setRemoteUpdate(null);
      setUpdateError('Không kết nối được máy chủ kiểm tra cập nhật.');
    } finally {
      setCheckingUpdate(false);
    }
  };

  const hasNewVersion =
    remoteUpdate !== null && remoteUpdate.versionCode > CURRENT_WEB_VERSION_CODE;

  const update = (patch: Partial<InAppGeneralSettings>) => {
    const next = { ...value, ...patch };
    onChange(next);
    window.dispatchEvent(
      new CustomEvent('karaoke:general-settings-changed', { detail: next })
    );
  };

  return (
    <div
      className="absolute inset-0 z-40 flex items-center justify-center bg-black/75 p-3 sm:p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex h-full max-h-[94%] w-full max-w-[780px] flex-col overflow-hidden rounded-xl bg-[#12151B] ring-1 ring-white/15 shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5 shrink-0">
          <h2 className="font-display text-sm sm:text-base font-bold text-white">
            Cài đặt
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cài đặt"
            className="rounded-md p-1 text-slate-400 hover:bg-white/10 hover:text-white transition"
          >
            <X size={16} />
          </button>
        </div>

        {/* Body: Sidebar + Content */}
        <div className="grid min-h-0 flex-1 grid-cols-[150px_1fr] sm:grid-cols-[185px_1fr]">
          {/* Category Menu */}
          <aside className="border-r border-white/10 bg-[#0D1015] p-2.5 flex flex-col gap-1">
            <button
              type="button"
              onClick={() => setSection('general')}
              style={
                section === 'general'
                  ? {
                      backgroundColor: `${accentColor}22`,
                      color: '#FFFFFF',
                      boxShadow: `inset 2px 0 0 ${accentColor}`,
                    }
                  : undefined
              }
              className={`w-full rounded-md px-2.5 py-2 text-left text-[11px] sm:text-xs font-semibold transition ${
                section === 'general' ? '' : 'text-slate-400 hover:bg-white/5 hover:text-white'
              }`}
            >
              1. Cài đặt chung
            </button>
            <button
              type="button"
              onClick={() => setSection('update')}
              style={
                section === 'update'
                  ? {
                      backgroundColor: `${accentColor}22`,
                      color: '#FFFFFF',
                      boxShadow: `inset 2px 0 0 ${accentColor}`,
                    }
                  : undefined
              }
              className={`flex w-full items-center justify-between rounded-md px-2.5 py-2 text-left text-[11px] sm:text-xs font-semibold transition ${
                section === 'update' ? '' : 'text-slate-400 hover:bg-white/5 hover:text-white'
              }`}
            >
              <span>2. Cập nhật ứng dụng</span>
              {hasNewVersion && (
                <span
                  className="h-2 w-2 rounded-full shrink-0"
                  style={{ backgroundColor: accentColor }}
                />
              )}
            </button>
          </aside>

          {/* Content pane */}
          {section === 'general' ? (
          <div className="overflow-y-auto px-3.5 sm:px-5 py-3 divide-y divide-white/8 text-xs">
            {/* Bàn phím chọn bài */}
            <div className="flex flex-wrap items-center justify-between gap-2 py-2.5">
              <div className="min-w-0">
                <div className="font-medium text-white">Bàn phím chọn bài</div>
              </div>
              <SegmentedChoice<AppKeyboardType>
                options={[
                  { id: 'android', label: 'Bàn phím Android' },
                  { id: 'gboard', label: 'Gboard' },
                ]}
                activeValue={value.keyboardType}
                accentColor={accentColor}
                onSelect={(keyboardType) => update({ keyboardType })}
              />
            </div>

            {/* Giao diện màn hình cảm ứng */}
            <div className="flex flex-wrap items-center justify-between gap-2 py-2.5">
              <div className="min-w-0">
                <div className="font-medium text-white">Giao diện màn hình cảm ứng</div>
              </div>
              <SegmentedChoice<TouchOrientation>
                options={[
                  { id: 'landscape', label: 'Ngang' },
                  { id: 'portrait', label: 'Dọc' },
                ]}
                activeValue={value.touchOrientation}
                accentColor={accentColor}
                onSelect={(touchOrientation) => update({ touchOrientation })}
              />
            </div>

            {/* Khởi động cùng thiết bị */}
            <div className="flex items-center justify-between gap-3 py-2.5">
              <div className="min-w-0">
                <div className="font-medium text-white">Khởi động cùng thiết bị</div>
                <div className="text-[10px] text-slate-400">
                  Ứng dụng tự chạy khi mở máy
                </div>
              </div>
              <ToggleSwitch
                checked={value.autoStartOnBoot}
                accentColor={accentColor}
                label="Khởi động cùng thiết bị"
                onToggle={() => update({ autoStartOnBoot: !value.autoStartOnBoot })}
              />
            </div>

            {/* Thời gian khởi động 0-50s */}
            <div className="flex flex-wrap items-center justify-between gap-2 py-2.5">
              <div className="min-w-0">
                <div className="font-medium text-white">Thời gian khởi động</div>
              </div>
              <div className="flex items-center gap-2.5">
                <input
                  type="range"
                  min={0}
                  max={50}
                  step={1}
                  value={value.bootDelaySec}
                  onChange={(e) => update({ bootDelaySec: Number(e.target.value) })}
                  aria-label="Thời gian khởi động"
                  className="h-1.5 w-28 sm:w-36 cursor-pointer"
                  style={{ accentColor }}
                />
                <span className="font-mono text-[11px] tabular-nums text-white w-11 text-right shrink-0">
                  {value.bootDelaySec} giây
                </span>
              </div>
            </div>

            {/* Âm lượng mặc định 0-15 */}
            <div className="flex flex-wrap items-center justify-between gap-2 py-2.5">
              <div className="min-w-0">
                <div className="font-medium text-white">Âm lượng mặc định</div>
                <div className="text-[10px] text-slate-400">Từ 0 đến 15</div>
              </div>
              <div className="flex items-center gap-2.5">
                <input
                  type="range"
                  min={0}
                  max={15}
                  step={1}
                  value={value.defaultVolume}
                  onChange={(e) => {
                    const nextDefault = Number(e.target.value);
                    update({
                      defaultVolume: Math.min(nextDefault, value.maxVolume),
                    });
                  }}
                  aria-label="Âm lượng mặc định"
                  className="h-1.5 w-28 sm:w-36 cursor-pointer"
                  style={{ accentColor }}
                />
                <span className="font-mono text-[11px] tabular-nums text-white w-11 text-right shrink-0">
                  {value.defaultVolume} / 15
                </span>
              </div>
            </div>

            {/* Âm lượng tối đa 10-15 */}
            <div className="flex flex-wrap items-center justify-between gap-2 py-2.5">
              <div className="min-w-0">
                <div className="font-medium text-white">Âm lượng tối đa</div>
                <div className="text-[10px] text-slate-400">Từ 10 đến 15</div>
              </div>
              <div className="flex items-center gap-2.5">
                <input
                  type="range"
                  min={10}
                  max={15}
                  step={1}
                  value={value.maxVolume}
                  onChange={(e) => {
                    const nextMax = Number(e.target.value);
                    update({
                      maxVolume: nextMax,
                      defaultVolume: Math.min(value.defaultVolume, nextMax),
                    });
                  }}
                  aria-label="Âm lượng tối đa"
                  className="h-1.5 w-28 sm:w-36 cursor-pointer"
                  style={{ accentColor }}
                />
                <span className="font-mono text-[11px] tabular-nums text-white w-11 text-right shrink-0">
                  {value.maxVolume} / 15
                </span>
              </div>
            </div>

            {/* IP điều khiển phòng */}
            <div className="flex flex-wrap items-center justify-between gap-2 py-2.5">
              <div className="min-w-0">
                <div className="font-medium text-white">IP điều khiển phòng</div>
              </div>
              <input
                type="text"
                value={value.roomControlIp}
                onChange={(e) => update({ roomControlIp: e.target.value })}
                placeholder="Nhập địa chỉ IP liên kết..."
                aria-label="IP điều khiển phòng"
                className="w-full sm:w-52 rounded-lg bg-black/60 px-2.5 py-1.5 font-mono text-[11px] text-white placeholder:text-slate-500 ring-1 ring-white/15 focus:outline-none"
              />
            </div>

            {/* Yêu cầu passcode khi kết nối */}
            <div className="flex items-center justify-between gap-3 py-2.5">
              <div className="min-w-0">
                <div className="font-medium text-white">Yêu cầu passcode khi kết nối</div>
                <div className="text-[10px] text-slate-400">
                  {value.requirePasscode ? 'Đang bật' : 'Đang tắt'}
                </div>
              </div>
              <ToggleSwitch
                checked={value.requirePasscode}
                accentColor={accentColor}
                label="Yêu cầu passcode khi kết nối"
                onToggle={() => update({ requirePasscode: !value.requirePasscode })}
              />
            </div>

            {/* Cho phép liên kết */}
            <div className="flex flex-col gap-1.5 py-2.5">
              <div className="font-medium text-white">Cho phép liên kết</div>
              <SegmentedChoice<LinkMode>
                options={[
                  { id: 'wifi_lan_hotspot', label: 'WiFi + LAN + Hotspot' },
                  { id: 'hotspot', label: 'Hotspot' },
                  { id: 'network_ip', label: 'IP mạng' },
                ]}
                activeValue={value.linkMode}
                accentColor={accentColor}
                onSelect={(linkMode) => update({ linkMode })}
              />
            </div>

            {/* Tự động phát WiFi */}
            <div className="flex flex-col gap-1.5 py-2.5">
              <div className="font-medium text-white">Tự động phát WiFi</div>
              <SegmentedChoice<WifiHotspotMode>
                options={[
                  { id: 'auto', label: 'Tự động' },
                  { id: 'always_on', label: 'Luôn bật' },
                  { id: 'manual', label: 'Thủ công' },
                ]}
                activeValue={value.wifiHotspotMode}
                accentColor={accentColor}
                onSelect={(wifiHotspotMode) => update({ wifiHotspotMode })}
              />
            </div>

            {/* Mật khẩu WiFi */}
            <div className="flex flex-wrap items-center justify-between gap-2 py-2.5">
              <div className="min-w-0">
                <div className="font-medium text-white">Mật khẩu WiFi</div>
              </div>
              <div className="relative w-full sm:w-52">
                <input
                  type={showWifiPassword ? 'text' : 'password'}
                  value={value.wifiPassword}
                  onChange={(e) => update({ wifiPassword: e.target.value })}
                  placeholder="Tự đặt mật khẩu WiFi..."
                  aria-label="Mật khẩu WiFi"
                  className="w-full rounded-lg bg-black/60 py-1.5 pl-2.5 pr-8 text-[11px] text-white placeholder:text-slate-500 ring-1 ring-white/15 focus:outline-none"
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
          ) : (
            <div className="overflow-y-auto px-3.5 sm:px-5 py-3 space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-white/8">
                <div>
                  <div className="font-semibold text-white">Phiên bản hiện tại</div>
                  <div className="text-[10px] text-slate-400 font-mono">
                    v{CURRENT_WEB_VERSION_NAME} (mã {CURRENT_WEB_VERSION_CODE})
                  </div>
                </div>
                <button
                  type="button"
                  disabled={checkingUpdate}
                  onClick={handleCheckUpdate}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-white/15 disabled:opacity-60 transition"
                >
                  <RefreshCw size={12} className={checkingUpdate ? 'animate-spin' : ''} />
                  {checkingUpdate ? 'Đang kiểm tra...' : 'Kiểm tra ngay'}
                </button>
              </div>

              <div className="flex items-center justify-between gap-3 py-1 border-b border-white/8 pb-3">
                <div className="min-w-0">
                  <div className="font-medium text-white">Tự động báo khi có bản mới</div>
                  <div className="text-[10px] text-slate-400">
                    TV Box tự kiểm tra mỗi khi mở ứng dụng
                  </div>
                </div>
                <ToggleSwitch
                  checked={updatePrefs.autoCheck}
                  accentColor={accentColor}
                  label="Tự động báo khi có bản mới"
                  onToggle={() => saveUpdatePrefs({ autoCheck: !updatePrefs.autoCheck })}
                />
              </div>

              <div className="space-y-1.5">
                <label className="block font-medium text-white">
                  Địa chỉ kiểm tra bản mới (version.json)
                </label>
                <input
                  type="text"
                  value={updatePrefs.manifestUrl}
                  onChange={(e) => saveUpdatePrefs({ manifestUrl: e.target.value })}
                  placeholder={DEFAULT_UPDATE_MANIFEST_URL}
                  className="w-full rounded-lg bg-black/60 px-2.5 py-1.5 font-mono text-[10px] text-white placeholder:text-slate-500 ring-1 ring-white/15 focus:outline-none"
                />
                <div className="text-[10px] text-slate-400">
                  Mỗi khi đồng bộ sửa lỗi lên GitHub, workflow tự tăng mã phiên bản và xuất bản APK + version.json.
                </div>
              </div>

              {updateError && (
                <div className="rounded-lg bg-rose-500/10 p-3 text-[11px] text-rose-200 ring-1 ring-rose-400/25">
                  {updateError}
                </div>
              )}

              {remoteUpdate && (
                <div
                  className="rounded-lg bg-black/50 p-3 space-y-2 ring-1"
                  style={{
                    borderColor: hasNewVersion ? accentColor : 'rgba(255,255,255,0.12)',
                  }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-semibold text-white">
                      {hasNewVersion
                        ? `Có phiên bản mới: v${remoteUpdate.versionName}`
                        : `Đang ở bản mới nhất: v${remoteUpdate.versionName}`}
                    </div>
                    <span className="font-mono text-[10px] text-slate-400">
                      mã {remoteUpdate.versionCode}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-300">
                    {remoteUpdate.releaseNotes}
                  </div>
                  <div className="pt-1">
                    <a
                      href={remoteUpdate.apkUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ backgroundColor: accentColor }}
                      className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] font-semibold text-white hover:opacity-90 transition"
                    >
                      <Download size={12} />
                      {hasNewVersion ? 'Cập nhật online (Tải APK)' : 'Tải lại APK mới nhất'}
                    </a>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
