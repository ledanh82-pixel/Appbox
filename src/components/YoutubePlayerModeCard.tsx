import { PlayCircle, ShieldCheck } from 'lucide-react';

export type YoutubePlayerEngine = 'youtube' | 'exoplayer';

export const YT_PLAYER_CONFIG_KEY = 'karaoke_box_yt_player_mode_v1';
export const YT_PLAYER_CONFIG_EVENT = 'karaoke:yt-player-mode-changed';

export interface YoutubePlayerModeConfig {
  mode: YoutubePlayerEngine;
  autoFallbackToExo: boolean;
  defaultFallbackUrl: string;
}

export const DEFAULT_YT_PLAYER_CONFIG: YoutubePlayerModeConfig = {
  mode: 'youtube',
  autoFallbackToExo: true,
  defaultFallbackUrl: '',
};

export function loadYoutubePlayerConfig(): YoutubePlayerModeConfig {
  try {
    const raw = localStorage.getItem(YT_PLAYER_CONFIG_KEY);
    if (!raw) return DEFAULT_YT_PLAYER_CONFIG;
    const parsed = JSON.parse(raw) as Partial<YoutubePlayerModeConfig>;
    return {
      mode: parsed.mode === 'exoplayer' ? 'exoplayer' : 'youtube',
      autoFallbackToExo:
        typeof parsed.autoFallbackToExo === 'boolean'
          ? parsed.autoFallbackToExo
          : true,
      defaultFallbackUrl:
        typeof parsed.defaultFallbackUrl === 'string'
          ? parsed.defaultFallbackUrl
          : '',
    };
  } catch {
    return DEFAULT_YT_PLAYER_CONFIG;
  }
}

export function saveYoutubePlayerConfig(next: YoutubePlayerModeConfig): void {
  try {
    localStorage.setItem(YT_PLAYER_CONFIG_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
  window.dispatchEvent(new CustomEvent(YT_PLAYER_CONFIG_EVENT, { detail: next }));
}

interface YoutubePlayerModeCardProps {
  config: YoutubePlayerModeConfig;
  accentColor: string;
  onChange: (next: YoutubePlayerModeConfig) => void;
}

export function YoutubePlayerModeCard({
  config,
  accentColor,
  onChange,
}: YoutubePlayerModeCardProps) {
  const update = (patch: Partial<YoutubePlayerModeConfig>) => {
    const next = { ...config, ...patch };
    onChange(next);
    saveYoutubePlayerConfig(next);
  };

  return (
    <div className="rounded-xl bg-[#13161B] p-4 ring-1 ring-white/10 flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-sm font-bold text-white">
            Trình phát mục YouTube (Mặc định & ExoPlayer dự phòng)
          </h3>
          <p className="text-[11px] text-slate-400">
            Mặc định phát bằng YouTube; dùng ExoPlayer (luồng MP4/HLS trực tiếp) phòng khi video YouTube lỗi hoặc bị chủ kênh chặn nhúng web.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 rounded-lg bg-black/50 p-1 ring-1 ring-white/10">
          <button
            type="button"
            onClick={() => update({ mode: 'youtube' })}
            style={
              config.mode === 'youtube'
                ? { backgroundColor: '#DC2626', color: '#FFFFFF' }
                : undefined
            }
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition whitespace-nowrap ${
              config.mode === 'youtube'
                ? ''
                : 'text-slate-300 hover:bg-white/10 hover:text-white'
            }`}
          >
            <PlayCircle size={13} />
            <span>Mặc định YouTube</span>
          </button>

          <button
            type="button"
            onClick={() => update({ mode: 'exoplayer' })}
            style={
              config.mode === 'exoplayer'
                ? { backgroundColor: accentColor, color: '#FFFFFF' }
                : undefined
            }
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition whitespace-nowrap ${
              config.mode === 'exoplayer'
                ? ''
                : 'text-slate-300 hover:bg-white/10 hover:text-white'
            }`}
          >
            <ShieldCheck size={13} />
            <span>ExoPlayer dự phòng</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1.35fr_0.65fr] gap-3 items-center">
        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-medium text-slate-300">
            Link luồng ExoPlayer dự phòng mặc định (MP4 / HLS .m3u8)
          </span>
          <input
            type="url"
            value={config.defaultFallbackUrl}
            onChange={(e) => update({ defaultFallbackUrl: e.target.value })}
            placeholder="VD: https://server-cua-ban/stream/backup.mp4 hoặc để trống nếu gán riêng từng bài..."
            className="w-full rounded-lg bg-[#0B0D10] px-3 py-1.5 font-mono text-xs text-white placeholder:text-slate-500 ring-1 ring-white/10 focus:outline-none focus:ring-white/30"
          />
        </label>

        <div className="flex items-center justify-between gap-3 rounded-lg bg-[#0B0D10] px-3 py-2 ring-1 ring-white/10">
          <div className="min-w-0">
            <div className="text-[11px] font-medium text-white">
              Tự chuyển ExoPlayer khi lỗi
            </div>
            <div className="text-[10px] text-slate-400">
              Khi YouTube bị chặn oEmbed
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={config.autoFallbackToExo}
            onClick={() => update({ autoFallbackToExo: !config.autoFallbackToExo })}
            style={config.autoFallbackToExo ? { backgroundColor: accentColor } : undefined}
            className={`relative inline-flex h-5 w-10 shrink-0 items-center rounded-full transition-colors ${
              config.autoFallbackToExo ? '' : 'bg-white/20'
            }`}
          >
            <span
              className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow transition-transform ${
                config.autoFallbackToExo ? 'translate-x-5' : 'translate-x-1'
              }`}
            />
          </button>
        </div>
      </div>
    </div>
  );
}
