import {
  Cable,
  CalendarClock,
  Check,
  Film,
  FolderOpen,
  Globe,
  MonitorPlay,
  Music,
  Tv,
  Wifi,
  WifiOff,
  X,
  Youtube,
} from 'lucide-react';
import type { ComponentType } from 'react';

export interface AndroidLauncherApp {
  id: string;
  name: string;
  bgColor: string;
  iconColor: string;
  Icon: ComponentType<{ size?: number; className?: string; style?: React.CSSProperties }>;
}

export const ANDROID_LAUNCHER_APPS: AndroidLauncherApp[] = [
  { id: 'youtube', name: 'YouTube', bgColor: '#DC2626', iconColor: '#FFFFFF', Icon: Youtube },
  { id: 'netflix', name: 'Netflix', bgColor: '#18181B', iconColor: '#EF4444', Icon: Film },
  { id: 'spotify', name: 'Spotify', bgColor: '#15803D', iconColor: '#FFFFFF', Icon: Music },
  { id: 'vtvgo', name: 'VTV Go', bgColor: '#1D4ED8', iconColor: '#FFFFFF', Icon: Tv },
  { id: 'fptplay', name: 'FPT Play', bgColor: '#C2410C', iconColor: '#FFFFFF', Icon: MonitorPlay },
  { id: 'chrome', name: 'Chrome', bgColor: '#0E7490', iconColor: '#FFFFFF', Icon: Globe },
  { id: 'kodi', name: 'Kodi', bgColor: '#0369A1', iconColor: '#E0F2FE', Icon: Tv },
  { id: 'files', name: 'Quản lý File', bgColor: '#374151', iconColor: '#FDE68A', Icon: FolderOpen },
];

export interface NetworkOption {
  id: string;
  name: string;
  type: 'LAN' | 'WIFI';
  speed: string;
  ip: string;
}

export const NETWORK_OPTIONS: NetworkOption[] = [
  { id: 'lan', name: 'Dây mạng LAN (Ethernet)', type: 'LAN', speed: '1000 Mbps', ip: '192.168.1.24' },
  { id: 'karaoke-5g', name: 'Karaoke_VIP_5G', type: 'WIFI', speed: '866 Mbps', ip: '192.168.1.48' },
  { id: 'phonghat-24', name: 'Phong_Hat_2.4G', type: 'WIFI', speed: '144 Mbps', ip: '192.168.1.52' },
  { id: 'guest', name: 'Coffee_Guest_WiFi', type: 'WIFI', speed: '72 Mbps', ip: '192.168.2.15' },
];

/** Clean 6-dash icon (2 columns x 3 horizontal dashes) for pinning Android TV apps to the launcher */
export function SixDashIcon({ size = 28, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect x="4" y="5.5" width="8.5" height="2.8" rx="1.4" fill="currentColor" />
      <rect x="15.5" y="5.5" width="8.5" height="2.8" rx="1.4" fill="currentColor" />
      <rect x="4" y="12.6" width="8.5" height="2.8" rx="1.4" fill="currentColor" />
      <rect x="15.5" y="12.6" width="8.5" height="2.8" rx="1.4" fill="currentColor" />
      <rect x="4" y="19.7" width="8.5" height="2.8" rx="1.4" fill="currentColor" />
      <rect x="15.5" y="19.7" width="8.5" height="2.8" rx="1.4" fill="currentColor" />
    </svg>
  );
}

interface LauncherAppDrawerOverlayProps {
  pinnedIds: string[];
  accentColor: string;
  onTogglePin: (appId: string) => void;
  onClose: () => void;
}

export function LauncherAppDrawerOverlay({
  pinnedIds,
  accentColor,
  onTogglePin,
  onClose,
}: LauncherAppDrawerOverlayProps) {
  return (
    <div
      className="absolute inset-0 z-30 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-xl bg-[#0B0D10]/95 p-4 ring-1 ring-white/15 shadow-2xl"
      >
        <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-2.5">
          <div className="flex items-center gap-2">
            <SixDashIcon size={16} className="text-slate-300" />
            <span className="font-display text-xs sm:text-sm font-bold text-white">
              Thêm ứng dụng Android ra Launcher
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="rounded-md p-1 text-slate-400 hover:bg-white/10 hover:text-white transition"
          >
            <X size={15} />
          </button>
        </div>

        <div className="grid grid-cols-4 gap-2.5">
          {ANDROID_LAUNCHER_APPS.map((app) => {
            const pinned = pinnedIds.includes(app.id);
            const IconComp = app.Icon;
            return (
              <button
                key={app.id}
                type="button"
                onClick={() => onTogglePin(app.id)}
                style={
                  pinned
                    ? { boxShadow: `0 0 0 1.5px ${accentColor}` }
                    : undefined
                }
                className="relative flex flex-col items-center gap-1.5 rounded-lg bg-[#141820] px-2 py-3 ring-1 ring-white/10 hover:bg-[#1A202B] transition"
              >
                {pinned && (
                  <span
                    style={{ backgroundColor: accentColor }}
                    className="absolute right-1.5 top-1.5 flex h-4 w-4 items-center justify-center rounded-full text-white"
                  >
                    <Check size={10} />
                  </span>
                )}
                <div
                  style={{ backgroundColor: app.bgColor, color: app.iconColor }}
                  className="flex h-10 w-10 items-center justify-center rounded-xl"
                >
                  <IconComp size={20} />
                </div>
                <span className="truncate max-w-full text-[10px] font-medium text-slate-200">
                  {app.name}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

interface LauncherNetworkOverlayProps {
  wifiEnabled: boolean;
  selectedNetworkId: string;
  accentColor: string;
  onToggleWifi: () => void;
  onSelectNetwork: (id: string) => void;
  onClose: () => void;
}

export function LauncherNetworkOverlay({
  wifiEnabled,
  selectedNetworkId,
  accentColor,
  onToggleWifi,
  onSelectNetwork,
  onClose,
}: LauncherNetworkOverlayProps) {
  return (
    <div
      className="absolute inset-0 z-30 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-xl bg-[#0B0D10]/95 p-4 ring-1 ring-white/15 shadow-2xl"
      >
        <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-2.5">
          <div className="flex items-center gap-2">
            {wifiEnabled || selectedNetworkId === 'lan' ? (
              <Wifi size={15} style={{ color: accentColor }} />
            ) : (
              <WifiOff size={15} className="text-slate-400" />
            )}
            <span className="font-display text-xs sm:text-sm font-bold text-white">
              Thiết lập mạng Internet
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="rounded-md p-1 text-slate-400 hover:bg-white/10 hover:text-white transition"
          >
            <X size={15} />
          </button>
        </div>

        <div className="mb-3 flex items-center justify-between rounded-lg bg-[#141820] px-3 py-2 ring-1 ring-white/10">
          <span className="text-xs font-medium text-slate-200">Kết nối Wi-Fi</span>
          <button
            type="button"
            onClick={onToggleWifi}
            aria-label={wifiEnabled ? 'Tắt Wi-Fi' : 'Bật Wi-Fi'}
            style={wifiEnabled ? { backgroundColor: accentColor } : undefined}
            className={`relative h-5 w-9 rounded-full transition-colors ${
              wifiEnabled ? '' : 'bg-white/20'
            }`}
          >
            <span
              className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform ${
                wifiEnabled ? 'left-[18px]' : 'left-0.5'
              }`}
            />
          </button>
        </div>

        <div className="flex flex-col gap-1.5">
          {NETWORK_OPTIONS.map((net) => {
            const isLan = net.type === 'LAN';
            const disabled = !isLan && !wifiEnabled;
            const active = selectedNetworkId === net.id && !disabled;
            return (
              <button
                key={net.id}
                type="button"
                disabled={disabled}
                onClick={() => onSelectNetwork(net.id)}
                style={
                  active
                    ? {
                        boxShadow: `0 0 0 1.5px ${accentColor}`,
                        backgroundColor: '#181E27',
                      }
                    : undefined
                }
                className={`flex items-center justify-between rounded-lg px-3 py-2 text-left ring-1 ring-white/10 transition ${
                  disabled
                    ? 'bg-[#101319] opacity-40 cursor-not-allowed'
                    : 'bg-[#141820] hover:bg-[#1B222D]'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {isLan ? (
                    <Cable size={15} className="shrink-0 text-emerald-400" />
                  ) : (
                    <Wifi size={15} className="shrink-0 text-sky-300" />
                  )}
                  <div className="min-w-0">
                    <div className="truncate text-xs font-medium text-white">
                      {net.name}
                    </div>
                    <div className="font-mono text-[10px] tabular-nums text-slate-400">
                      {active ? `Đã kết nối · ${net.ip}` : net.speed}
                    </div>
                  </div>
                </div>
                {active && (
                  <Check size={14} style={{ color: accentColor }} className="shrink-0" />
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export const LAUNCHER_DATETIME_KEY = 'karaoke_box_launcher_datetime_v1';

export interface LauncherDateTimeConfig {
  autoSync: boolean;
  showDate: boolean;
  manualDate: string; // YYYY-MM-DD
  manualTime: string; // HH:MM
}

function getLocalDateIso(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getLocalTimeHm(d: Date): string {
  const h = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${h}:${min}`;
}

export function getDefaultLauncherDateTime(): LauncherDateTimeConfig {
  const now = new Date();
  return {
    autoSync: true,
    showDate: true,
    manualDate: getLocalDateIso(now),
    manualTime: getLocalTimeHm(now),
  };
}

export function loadLauncherDateTime(): LauncherDateTimeConfig {
  const fallback = getDefaultLauncherDateTime();
  try {
    const raw = localStorage.getItem(LAUNCHER_DATETIME_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<LauncherDateTimeConfig>;
    return {
      autoSync: typeof parsed.autoSync === 'boolean' ? parsed.autoSync : true,
      showDate: typeof parsed.showDate === 'boolean' ? parsed.showDate : true,
      manualDate:
        typeof parsed.manualDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(parsed.manualDate)
          ? parsed.manualDate
          : fallback.manualDate,
      manualTime:
        typeof parsed.manualTime === 'string' && /^\d{2}:\d{2}$/.test(parsed.manualTime)
          ? parsed.manualTime
          : fallback.manualTime,
    };
  } catch {
    return fallback;
  }
}

export function formatLauncherDate(d: Date): string {
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  return `${day}/${month}/${year}`;
}

export function getEffectiveLauncherDate(config: LauncherDateTimeConfig): Date {
  if (config.autoSync) return new Date();
  const [y, m, d] = config.manualDate.split('-').map(Number);
  const [hh, mm] = config.manualTime.split(':').map(Number);
  const dt = new Date(
    Number.isFinite(y) ? y : new Date().getFullYear(),
    Number.isFinite(m) ? m - 1 : new Date().getMonth(),
    Number.isFinite(d) ? d : new Date().getDate(),
    Number.isFinite(hh) ? hh : 0,
    Number.isFinite(mm) ? mm : 0,
    0
  );
  return dt;
}

interface LauncherDateTimeOverlayProps {
  config: LauncherDateTimeConfig;
  accentColor: string;
  onChange: (next: LauncherDateTimeConfig) => void;
  onClose: () => void;
}

export function LauncherDateTimeOverlay({
  config,
  accentColor,
  onChange,
  onClose,
}: LauncherDateTimeOverlayProps) {
  const handleResetNow = () => {
    const now = new Date();
    onChange({
      ...config,
      autoSync: true,
      manualDate: getLocalDateIso(now),
      manualTime: getLocalTimeHm(now),
    });
  };

  return (
    <div
      className="absolute inset-0 z-30 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-xl bg-[#0B0D10]/95 p-4 ring-1 ring-white/15 shadow-2xl"
      >
        <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-2.5">
          <div className="flex items-center gap-2">
            <CalendarClock size={16} style={{ color: accentColor }} />
            <span className="font-display text-xs sm:text-sm font-bold text-white">
              Cài đặt Ngày, Tháng, Năm & Giờ
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="rounded-md p-1 text-slate-400 hover:bg-white/10 hover:text-white transition"
          >
            <X size={15} />
          </button>
        </div>

        <div className="flex flex-col gap-3 text-xs">
          {/* Auto-sync toggle */}
          <div className="flex items-center justify-between rounded-lg bg-[#141820] px-3 py-2.5 ring-1 ring-white/10">
            <div>
              <div className="font-medium text-white">Tự động theo giờ hệ thống</div>
              <div className="text-[10px] text-slate-400">
                Tắt để tự chỉnh ngày tháng năm thủ công
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={config.autoSync}
              onClick={() => onChange({ ...config, autoSync: !config.autoSync })}
              style={config.autoSync ? { backgroundColor: accentColor } : undefined}
              className={`relative inline-flex h-5 w-10 shrink-0 items-center rounded-full transition-colors ${
                config.autoSync ? '' : 'bg-white/20'
              }`}
            >
              <span
                className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow transition-transform ${
                  config.autoSync ? 'translate-x-5' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {/* Show date toggle */}
          <div className="flex items-center justify-between rounded-lg bg-[#141820] px-3 py-2.5 ring-1 ring-white/10">
            <span className="font-medium text-white">Hiển thị ngày tháng năm</span>
            <button
              type="button"
              role="switch"
              aria-checked={config.showDate}
              onClick={() => onChange({ ...config, showDate: !config.showDate })}
              style={config.showDate ? { backgroundColor: accentColor } : undefined}
              className={`relative inline-flex h-5 w-10 shrink-0 items-center rounded-full transition-colors ${
                config.showDate ? '' : 'bg-white/20'
              }`}
            >
              <span
                className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow transition-transform ${
                  config.showDate ? 'translate-x-5' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {/* Manual Date & Time inputs */}
          <div
            className={`grid grid-cols-2 gap-2.5 transition-opacity ${
              config.autoSync ? 'opacity-45 pointer-events-none' : 'opacity-100'
            }`}
          >
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-medium text-slate-300">
                Ngày / Tháng / Năm
              </span>
              <input
                type="date"
                value={config.manualDate}
                onChange={(e) => onChange({ ...config, manualDate: e.target.value })}
                className="rounded-lg bg-[#141820] px-2.5 py-1.5 font-mono text-xs text-white ring-1 ring-white/15 focus:outline-none focus:ring-2 focus:ring-white/30"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-medium text-slate-300">Giờ : Phút</span>
              <input
                type="time"
                value={config.manualTime}
                onChange={(e) => onChange({ ...config, manualTime: e.target.value })}
                className="rounded-lg bg-[#141820] px-2.5 py-1.5 font-mono text-xs text-white ring-1 ring-white/15 focus:outline-none focus:ring-2 focus:ring-white/30"
              />
            </label>
          </div>

          <div className="mt-1 flex items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={handleResetNow}
              className="rounded-lg bg-white/8 px-3 py-1.5 text-[11px] font-medium text-slate-200 hover:bg-white/15 transition"
            >
              Đặt lại theo giờ máy
            </button>
            <button
              type="button"
              onClick={onClose}
              style={{ backgroundColor: accentColor, color: '#FFFFFF' }}
              className="rounded-lg px-4 py-1.5 text-[11px] font-semibold hover:opacity-90 transition"
            >
              Xong
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
