import { Mic } from 'lucide-react';
import { useEffect, useState } from 'react';
import { WALLPAPER_PRESETS } from '../data/defaults';
import type { DemoSong } from '../types';

interface SongCardThumbProps {
  song: DemoSong;
  wallpaperId: string;
  customWallpaperUrl: string | null;
  accentColor: string;
  isQueued: boolean;
  isCurrent: boolean;
  compact?: boolean;
  onAddToQueue: (song: DemoSong) => void;
  onPlayNow: (song: DemoSong) => void;
}

function resolveSongThumbUrls(
  song: DemoSong,
  wallpaperId: string,
  customWallpaperUrl: string | null
) {
  const presetImages = WALLPAPER_PRESETS.map((w) => w.url).filter(
    (u): u is string => Boolean(u)
  );
  const scIndex =
    song.sourceType === 'SOUNDCLOUD'
      ? Math.abs(song.code.charCodeAt(song.code.length - 1) || 0) %
        Math.max(1, presetImages.length)
      : 0;

  const fallbackImg =
    (song.sourceType === 'SOUNDCLOUD' && presetImages[scIndex]) ||
    customWallpaperUrl ||
    WALLPAPER_PRESETS.find((w) => w.id === wallpaperId)?.url ||
    WALLPAPER_PRESETS[0].url;

  const thumbUrl =
    song.thumbnailUrl?.trim()
      ? song.thumbnailUrl.trim()
      : song.sourceType === 'YOUTUBE' && song.youtubeId.trim()
      ? `https://i.ytimg.com/vi/${song.youtubeId.trim()}/hqdefault.jpg`
      : fallbackImg;

  return { thumbUrl, fallbackImg };
}

export function SongMiniThumb({
  song,
  wallpaperId,
  customWallpaperUrl,
  className = '',
}: {
  song: DemoSong;
  wallpaperId: string;
  customWallpaperUrl: string | null;
  className?: string;
}) {
  const [imgErr, setImgErr] = useState(false);
  const { thumbUrl, fallbackImg } = resolveSongThumbUrls(
    song,
    wallpaperId,
    customWallpaperUrl
  );

  useEffect(() => {
    setImgErr(false);
  }, [thumbUrl]);

  const effectiveImg = !imgErr ? thumbUrl : fallbackImg;

  return (
    <div
      className={`relative aspect-video overflow-hidden rounded bg-[#0B0D10] ring-1 ring-white/10 shrink-0 ${className}`}
    >
      {effectiveImg && (
        <img
          src={effectiveImg}
          alt={song.title}
          referrerPolicy="no-referrer"
          onError={() => {
            if (!imgErr) setImgErr(true);
          }}
          className="h-full w-full object-cover"
        />
      )}
    </div>
  );
}

export function SongCardThumb({
  song,
  wallpaperId,
  customWallpaperUrl,
  accentColor,
  isQueued,
  isCurrent,
  compact = false,
  onAddToQueue,
  onPlayNow,
}: SongCardThumbProps) {
  const [imgErr, setImgErr] = useState(false);
  const { thumbUrl, fallbackImg } = resolveSongThumbUrls(
    song,
    wallpaperId,
    customWallpaperUrl
  );

  useEffect(() => {
    setImgErr(false);
  }, [thumbUrl]);

  const effectiveImg = !imgErr ? thumbUrl : fallbackImg;

  return (
    <div
      data-ui-el="songCard"
      style={
        isCurrent
          ? { boxShadow: `0 0 0 1.5px ${accentColor}` }
          : isQueued
          ? { boxShadow: '0 0 0 1px rgba(16,185,129,0.65)' }
          : undefined
      }
      className="group flex flex-col overflow-hidden rounded-lg bg-[#13161B] ring-1 ring-white/10 hover:bg-[#181C24] transition-colors"
    >
      <div className="relative aspect-video w-full overflow-hidden bg-[#0B0D10]">
        <button
          type="button"
          data-theme-ignore="true"
          onClick={() => onAddToQueue(song)}
          title="Chạm để thêm vào danh sách chờ"
          className="block h-full w-full text-left focus:outline-none"
        >
          {effectiveImg && (
            <img
              src={effectiveImg}
              alt={song.title}
              referrerPolicy="no-referrer"
              onError={() => {
                if (!imgErr) setImgErr(true);
              }}
              className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/25 via-transparent to-transparent" />
        </button>

        <button
          type="button"
          onClick={() => onPlayNow(song)}
          aria-label="Hát ngay bài này"
          title="Hát ngay bài này"
          style={isCurrent ? { backgroundColor: accentColor } : undefined}
          className={`absolute flex items-center justify-center rounded-full backdrop-blur-sm transition ${
            isCurrent ? 'text-white shadow-md' : 'bg-black/65 text-slate-100 hover:bg-black/85'
          } ${compact ? 'right-1.5 top-1.5 h-6 w-6' : 'right-2 top-2 h-7 w-7'}`}
        >
          <Mic size={compact ? 11 : 13} />
        </button>
      </div>

      <button
        type="button"
        onClick={() => onAddToQueue(song)}
        title="Chạm để thêm vào danh sách chờ"
        className={`text-left min-w-0 ${compact ? 'p-2' : 'p-2.5'}`}
      >
        <div
          className={`truncate font-semibold text-white leading-snug ${
            compact ? 'text-[11px]' : 'text-xs'
          }`}
        >
          {song.title}
        </div>
        <div
          className={`truncate text-slate-400 ${
            compact ? 'text-[10px]' : 'text-[11px]'
          }`}
        >
          {song.singer}
        </div>
      </button>
    </div>
  );
}
