import {
  ArrowUpToLine,
  Mic,
  MicOff,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  Star,
  Trash2,
  Volume1,
  Volume2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { formatDuration, WALLPAPER_PRESETS } from '../data/defaults';
import type { DemoSong } from '../types';

interface VirtualRemoteProps {
  currentSong: DemoSong | null;
  queue: DemoSong[];
  wallpaperId: string;
  customWallpaperUrl: string | null;
  accentColor: string;
  isPlaying: boolean;
  vocalOn: boolean;
  volume: number;
  isFavorite: boolean;
  onToggleFavorite: (id: string) => void;
  onOpenPlayer: () => void;
  onPlaySong: (song: DemoSong) => void;
  onPrioritizeQueue: (id: string) => void;
  onRemoveQueue: (id: string) => void;
  onTogglePlay: () => void;
  onNext: () => void;
  onReplay: () => void;
  onToggleVocal: () => void;
  onVolumeDown: () => void;
  onVolumeUp: () => void;
}

export function VirtualRemote({
  currentSong,
  queue,
  wallpaperId,
  customWallpaperUrl,
  accentColor,
  isPlaying,
  vocalOn,
  volume,
  isFavorite,
  onToggleFavorite,
  onOpenPlayer,
  onPlaySong,
  onPrioritizeQueue,
  onRemoveQueue,
  onTogglePlay,
  onNext,
  onReplay,
  onToggleVocal,
  onVolumeDown,
  onVolumeUp,
}: VirtualRemoteProps) {
  const [thumbFailed, setThumbFailed] = useState(false);

  const fallbackWallpaper =
    customWallpaperUrl ||
    WALLPAPER_PRESETS.find((w) => w.id === wallpaperId)?.url ||
    WALLPAPER_PRESETS[0].url;

  const thumbnailUrl =
    currentSong?.sourceType === 'YOUTUBE' && currentSong.youtubeId.trim()
      ? `https://i.ytimg.com/vi/${currentSong.youtubeId.trim()}/hqdefault.jpg`
      : fallbackWallpaper;

  useEffect(() => {
    setThumbFailed(false);
  }, [currentSong?.id, currentSong?.youtubeId, thumbnailUrl]);

  const effectiveImage = !thumbFailed ? thumbnailUrl : fallbackWallpaper;
  const isServerSong = currentSong?.sourceType === 'SERVER';

  const sourceLabel = !currentSong
    ? ''
    : isServerSong
    ? 'Kho Server'
    : currentSong.youtubeCategory === 'SINGER_MV'
    ? 'YT · Nhạc ca sĩ'
    : 'YT · Karaoke';

  return (
    <div className="flex w-full flex-col justify-between gap-2.5 overflow-hidden rounded-2xl bg-[#13161B] p-3 ring-1 ring-white/10 shadow-xl sm:aspect-video">
      {/* Top quiet header row */}
      <div className="flex items-center justify-between gap-2 text-[11px] px-0.5">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-display font-semibold text-white truncate">
            Khung hình & Hàng đợi
          </span>
          {currentSong && (
            <span
              className="shrink-0 font-medium"
              style={{ color: isServerSong ? accentColor : '#F87171' }}
            >
              {sourceLabel}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0 font-mono tabular-nums text-slate-400">
          {isServerSong && (
            <>
              <span>{vocalOn ? 'Track 2' : 'Track 1'}</span>
              <span aria-hidden="true">·</span>
            </>
          )}
          <span className="text-slate-200">{volume}%</span>
        </div>
      </div>

      {/* Middle 2-column area inside the SINGLE 16:9 frame: Song Preview | Waiting Queue */}
      <div className="grid flex-1 min-h-0 grid-cols-1 sm:grid-cols-[1.15fr_0.85fr] gap-2.5">
        {/* Left: Song Thumbnail Frame */}
        <div className="relative min-h-[120px] sm:min-h-0 overflow-hidden rounded-xl bg-[#0B0D10] ring-1 ring-white/10">
          <button
            type="button"
            onClick={onOpenPlayer}
            title="Nhấn để mở màn hình phát video"
            className="group relative block h-full w-full text-left focus:outline-none"
          >
            {effectiveImage ? (
              <img
                src={effectiveImage}
                alt={currentSong?.title ?? 'Hình ảnh bài hát'}
                referrerPolicy="no-referrer"
                onError={() => {
                  if (!thumbFailed) setThumbFailed(true);
                }}
                className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
              />
            ) : (
              <div className="h-full w-full bg-gradient-to-br from-slate-800 to-slate-950" />
            )}

            <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-black/15" />

            <div className="absolute inset-0 flex items-center justify-center">
              <span
                className={`flex h-9 w-9 items-center justify-center rounded-full text-white shadow-lg transition-opacity duration-150 ${
                  isPlaying ? 'opacity-0 group-hover:opacity-100' : 'opacity-95'
                }`}
                style={{ backgroundColor: accentColor }}
              >
                {isPlaying ? <Pause size={15} /> : <Play size={15} className="ml-0.5" />}
              </span>
            </div>

            <div className="absolute inset-x-0 bottom-0 p-2.5">
              {currentSong ? (
                <>
                  <div className="truncate font-display text-xs font-semibold text-white">
                    {currentSong.title}
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[10px] text-slate-300">
                    <span className="truncate">{currentSong.singer}</span>
                    <span className="font-mono tabular-nums shrink-0 text-slate-200">
                      {formatDuration(currentSong.durationSec)}
                    </span>
                  </div>
                </>
              ) : (
                <div className="text-xs text-slate-300">Chưa chọn bài hát</div>
              )}
            </div>
          </button>

          {currentSong && (
            <button
              type="button"
              onClick={() => onToggleFavorite(currentSong.id)}
              title={isFavorite ? 'Bỏ yêu thích' : 'Lưu bài yêu thích'}
              aria-label={isFavorite ? 'Bỏ yêu thích' : 'Lưu bài yêu thích'}
              className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-black/65 backdrop-blur-sm hover:bg-black/85 transition"
            >
              <Star
                size={12}
                className={isFavorite ? 'text-amber-400 fill-amber-400' : 'text-slate-200'}
              />
            </button>
          )}
        </div>

        {/* Right: Synced Waiting Queue inside the exact same 16:9 box */}
        <div className="flex min-h-[120px] sm:min-h-0 flex-col rounded-xl bg-[#0B0D10] p-2.5 ring-1 ring-white/8 overflow-hidden">
          <div className="mb-1.5 flex items-center justify-between text-[10px] text-slate-400 border-b border-white/8 pb-1">
            <span className="font-semibold text-slate-200">
              Hàng đợi ({queue.length})
            </span>
            <span>Chọn bài</span>
          </div>

          {queue.length === 0 ? (
            <div className="flex flex-1 items-center justify-center text-center text-[10px] text-slate-500 px-2">
              Chưa có bài chờ.
            </div>
          ) : (
            <div className="flex-1 overflow-y-auto pr-0.5 divide-y divide-white/6">
              {queue.map((song, idx) => (
                <div
                  key={song.id}
                  className="flex items-center justify-between gap-1 py-1.5"
                >
                  <button
                    type="button"
                    onClick={() => onPlaySong(song)}
                    className="min-w-0 flex-1 text-left group"
                  >
                    <div className="truncate text-[11px] font-medium text-slate-100 group-hover:text-white leading-tight">
                      <span
                        className="font-mono mr-1 tabular-nums"
                        style={{ color: accentColor }}
                      >
                        {idx + 1}.
                      </span>
                      {song.title}
                    </div>
                    <div className="truncate text-[9px] text-slate-400">
                      {song.sourceType === 'SERVER'
                        ? 'Server'
                        : song.youtubeCategory === 'SINGER_MV'
                        ? 'YT · Nhạc ca sĩ'
                        : 'YT · Karaoke'}
                    </div>
                  </button>
                  <div className="flex items-center shrink-0">
                    {idx > 0 && (
                      <button
                        type="button"
                        onClick={() => onPrioritizeQueue(song.id)}
                        title="Ưu tiên lên đầu"
                        className="rounded p-1 text-slate-400 hover:bg-white/10 hover:text-white"
                      >
                        <ArrowUpToLine size={11} />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onRemoveQueue(song.id)}
                      title="Gỡ khỏi hàng đợi"
                      className="rounded p-1 text-slate-400 hover:bg-rose-500/20 hover:text-rose-400"
                    >
                      <Trash2 size={11} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Bottom 6-Button Control Row — STRICT ORDER LEFT TO RIGHT:
          1. Phát/Dừng (1 button) | 2. Qua bài | 3. Phát lại | 4. Lời (Track 1/2) | 5. Giảm âm lượng | 6. Tăng âm lượng */}
      <div className="grid grid-cols-6 gap-1.5 shrink-0">
        <button
          type="button"
          onClick={onTogglePlay}
          style={{ backgroundColor: accentColor }}
          title="1. Phát / Dừng"
          className="flex flex-col items-center justify-center gap-0.5 rounded-lg py-1.5 px-1 text-[10px] font-semibold text-white hover:opacity-95 active:scale-95 transition whitespace-nowrap"
        >
          {isPlaying ? <Pause size={14} /> : <Play size={14} />}
          <span>{isPlaying ? 'Dừng' : 'Phát'}</span>
        </button>

        <button
          type="button"
          onClick={onNext}
          title="2. Qua bài"
          className="flex flex-col items-center justify-center gap-0.5 rounded-lg bg-[#0B0D10] py-1.5 px-1 text-[10px] text-slate-200 ring-1 ring-white/8 hover:bg-white/10 hover:text-white active:scale-95 transition whitespace-nowrap"
        >
          <SkipForward size={14} />
          <span>Qua bài</span>
        </button>

        <button
          type="button"
          onClick={onReplay}
          title="3. Phát lại từ đầu"
          className="flex flex-col items-center justify-center gap-0.5 rounded-lg bg-[#0B0D10] py-1.5 px-1 text-[10px] text-slate-200 ring-1 ring-white/8 hover:bg-white/10 hover:text-white active:scale-95 transition whitespace-nowrap"
        >
          <RotateCcw size={14} />
          <span>Phát lại</span>
        </button>

        <button
          type="button"
          onClick={onToggleVocal}
          disabled={!isServerSong}
          title={
            isServerSong
              ? '4. Chuyển Track 1 (Nhạc Beat) / Track 2 (Có lời)'
              : 'Chỉ áp dụng cho bài trong mục KARAOKE (Server)'
          }
          className={`flex flex-col items-center justify-center gap-0.5 rounded-lg py-1.5 px-1 text-[10px] ring-1 ring-white/8 active:scale-95 transition whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed ${
            isServerSong && vocalOn
              ? 'bg-white/15 text-white font-semibold'
              : 'bg-[#0B0D10] text-slate-200 hover:bg-white/10 hover:text-white'
          }`}
        >
          {vocalOn && isServerSong ? <Mic size={14} /> : <MicOff size={14} />}
          <span>{isServerSong ? (vocalOn ? 'Lời T2' : 'Beat T1') : 'Lời'}</span>
        </button>

        <button
          type="button"
          onClick={onVolumeDown}
          title="5. Giảm âm lượng"
          className="flex flex-col items-center justify-center gap-0.5 rounded-lg bg-[#0B0D10] py-1.5 px-1 text-[10px] text-slate-200 ring-1 ring-white/8 hover:bg-white/10 hover:text-white active:scale-95 transition whitespace-nowrap"
        >
          <Volume1 size={14} />
          <span>Giảm</span>
        </button>

        <button
          type="button"
          onClick={onVolumeUp}
          title="6. Tăng âm lượng"
          className="flex flex-col items-center justify-center gap-0.5 rounded-lg bg-[#0B0D10] py-1.5 px-1 text-[10px] text-slate-200 ring-1 ring-white/8 hover:bg-white/10 hover:text-white active:scale-95 transition whitespace-nowrap"
        >
          <Volume2 size={14} />
          <span>Tăng</span>
        </button>
      </div>
    </div>
  );
}
