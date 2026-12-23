import {
  Cable,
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
