import { Eye, EyeOff, X } from 'lucide-react';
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

export function InAppSettingsOverlay({
  value,
  accentColor,
  onChange,
  onClose,
}: InAppSettingsOverlayProps) {
  const [showWifiPassword, setShowWifiPassword] = useState(false);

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
              style={{
                backgroundColor: `${accentColor}22`,
                color: '#FFFFFF',
                boxShadow: `inset 2px 0 0 ${accentColor}`,
              }}
              className="w-full rounded-md px-2.5 py-2 text-left text-[11px] sm:text-xs font-semibold transition"
            >
              1. Cài đặt chung
            </button>
          </aside>

          {/* 1. Cài đặt chung settings list */}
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
        </div>
      </div>
    </div>
  );
}
