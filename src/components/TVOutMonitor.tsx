import {
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
  Pause,
  Play,
  Square,
  Tv,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { WALLPAPER_PRESETS } from '../data/defaults';
import type {
  DemoSettings,
  DemoSong,
  KaraokeEffectItem,
  TvBannerItem,
} from '../types';
import { KaraokeEffectOverlay } from './KaraokeEffectOverlay';

interface TVOutMonitorProps {
  settings: DemoSettings;
  currentSong: DemoSong | null;
  isPlaying: boolean;
  tvBanners: TvBannerItem[];
  tvBannerPlaying: boolean;
  onToggleTvBannerPlay: () => void;
  activeEffect: KaraokeEffectItem | null;
  effectOpacity: number;
  onStopCurrentSong: () => void;
  onOpenBannerCatalog: () => void;
}

export function TVOutMonitor({
  settings,
  currentSong,
  isPlaying,
  tvBanners,
  tvBannerPlaying,
  onToggleTvBannerPlay,
  activeEffect,
  effectOpacity,
  onStopCurrentSong,
  onOpenBannerCatalog,
}: TVOutMonitorProps) {
  const [bannerIndex, setBannerIndex] = useState(0);
  const [tvMuted, setTvMuted] = useState(true);
  const [thumbErr, setThumbErr] = useState(false);

  const activeWallpaper =
    settings.customWallpaperUrl ??
    WALLPAPER_PRESETS.find((w) => w.id === settings.wallpaperId)?.url ??
    WALLPAPER_PRESETS[0]?.url;

  useEffect(() => {
    setThumbErr(false);
  }, [currentSong?.id, currentSong?.youtubeId]);

  useEffect(() => {
    if (tvBanners.length === 0 || bannerIndex >= tvBanners.length) {
      setBannerIndex(0);
    }
  }, [tvBanners.length, bannerIndex]);

  useEffect(() => {
    if (currentSong || !tvBannerPlaying || tvBanners.length <= 1) return;
    const timer = setInterval(() => {
      setBannerIndex((prev) => (prev + 1) % tvBanners.length);
    }, 6000);
    return () => clearInterval(timer);
  }, [currentSong, tvBannerPlaying, tvBanners.length]);

  const activeBanner =
    tvBanners.length > 0 ? tvBanners[bannerIndex % tvBanners.length] : null;

  return (
    <div className="flex flex-col gap-3 rounded-xl bg-[#13161B] p-3.5 ring-1 ring-white/8">
      {/* Compact TV Monitor Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Tv size={15} style={{ color: settings.accentColor }} className="shrink-0" />
          <div className="min-w-0">
            <div className="truncate font-display text-xs font-bold text-white">
              Màn hình xuất ra TV (HDMI Out · 16:9)
            </div>
            <div className="truncate text-[10px] text-slate-400">
              {currentSong
                ? `Đang xuất bài hát: ${currentSong.title}`
                : activeBanner
                ? `Đang trình chiếu Banner bài mới (${(bannerIndex % tvBanners.length) + 1}/${tvBanners.length})`
                : 'Chưa có banner bài hát mới'}
            </div>
          </div>
        </div>

        {currentSong && currentSong.sourceType !== 'SOUNDCLOUD' && (
          <button
            type="button"
            onClick={() => setTvMuted((m) => !m)}
            title={tvMuted ? 'Bật âm thanh TV Out' : 'Tắt âm thanh TV Out (tránh vọng tiếng)'}
            className="inline-flex items-center gap-1 rounded-md bg-white/8 px-2 py-1 text-[10px] text-slate-200 hover:bg-white/15 shrink-0"
          >
            {tvMuted ? <VolumeX size={12} /> : <Volume2 size={12} />}
            <span>{tvMuted ? 'Tắt tiếng' : 'Có tiếng'}</span>
          </button>
        )}
      </div>

      {/* Realistic 16:9 TV Display Frame */}
      <div className="flex flex-col items-center">
        <div className="relative w-full rounded-xl bg-[#040507] p-2 ring-1 ring-white/15 shadow-2xl">
          <div className="relative aspect-video w-full overflow-hidden rounded-md bg-black">
            {!currentSong ? (
              activeBanner ? (
                <>
                  <img
                    key={`hdmi-banner-${activeBanner.id}`}
                    src={activeBanner.mediaUrl}
                    alt={activeBanner.title}
                    className="h-full w-full bg-black object-contain transition-opacity duration-500"
                  />
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 bg-gradient-to-t from-black/85 via-black/35 to-transparent px-3.5 pb-2.5 pt-8">
                    <span className="truncate font-display text-xs sm:text-sm font-bold text-white drop-shadow">
                      {activeBanner.title}
                    </span>
                    {tvBanners.length > 1 && (
                      <span className="rounded bg-black/55 px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-slate-200 shrink-0">
                        {(bannerIndex % tvBanners.length) + 1}/{tvBanners.length}
                      </span>
                    )}
                  </div>
                </>
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-[#07080B] p-4 text-center">
                  <ImageIcon size={24} className="text-slate-500" />
                  <p className="text-xs text-slate-400">
                    Chưa có ảnh Banner bài mới cho màn hình TV Out
                  </p>
                  <button
                    type="button"
                    onClick={onOpenBannerCatalog}
                    style={{ backgroundColor: settings.accentColor }}
                    className="rounded-md px-3 py-1.5 text-[11px] font-semibold text-white hover:opacity-95"
                  >
                    + Thêm Banner TV
                  </button>
                </div>
              )
            ) : currentSong.sourceType === 'YOUTUBE' ? (
              isPlaying ? (
                <iframe
                  key={`hdmi-yt-${currentSong.youtubeId}-${tvMuted ? 'm' : 'u'}`}
                  title={`TV Out - ${currentSong.title}`}
                  className="h-full w-full pointer-events-none"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  src={`https://www.youtube-nocookie.com/embed/${
                    currentSong.youtubeId || 'Zzn9-ATB9aU'
                  }?autoplay=1&mute=${
                    tvMuted ? 1 : 0
                  }&controls=0&rel=0&modestbranding=1&cc_load_policy=0&iv_load_policy=3&fs=0&disablekb=1&playsinline=1`}
                />
              ) : (
                <img
                  src={
                    (!thumbErr && currentSong.youtubeId.trim()
                      ? `https://i.ytimg.com/vi/${currentSong.youtubeId.trim()}/hqdefault.jpg`
                      : activeWallpaper) ?? undefined
                  }
                  alt={currentSong.title}
                  referrerPolicy="no-referrer"
                  onError={() => setThumbErr(true)}
                  className="h-full w-full bg-black object-contain"
                />
              )
            ) : currentSong.sourceType === 'SOUNDCLOUD' ? (
              <div className="relative flex h-full w-full flex-col items-center justify-center overflow-hidden p-4 text-center">
                {activeWallpaper && (
                  <img
                    src={activeWallpaper}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 h-full w-full object-cover opacity-35"
                  />
                )}
                <div className="absolute inset-0 bg-black/55" />
                <div className="relative flex flex-col items-center gap-1.5">
                  <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-orange-400">
                    SoundCloud
                  </span>
                  <div className="font-display text-sm sm:text-base font-bold text-white line-clamp-2">
                    {currentSong.title}
                  </div>
                  <div className="text-[11px] text-slate-300">{currentSong.singer}</div>
                </div>
              </div>
            ) : currentSong.mediaUrl.trim() ? (
              <video
                key={`hdmi-vid-${currentSong.mediaUrl}`}
                src={currentSong.mediaUrl}
                autoPlay={isPlaying}
                muted={tvMuted}
                loop
                playsInline
                className="h-full w-full bg-black object-contain"
              />
            ) : (
              <div className="relative flex h-full w-full flex-col items-center justify-center overflow-hidden p-4 text-center">
                {activeWallpaper && (
                  <img
                    src={activeWallpaper}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 h-full w-full object-cover opacity-35"
                  />
                )}
                <div className="absolute inset-0 bg-black/60" />
                <div className="relative flex flex-col items-center gap-1">
                  <div className="font-display text-sm sm:text-base font-bold text-white line-clamp-2">
                    {currentSong.title}
                  </div>
                  <div className="text-[11px] text-slate-300">{currentSong.singer}</div>
                </div>
              </div>
            )}

            {/* Shared transparent animated effect overlay projected onto TV Out */}
            <KaraokeEffectOverlay
              effect={activeEffect}
              opacity={effectOpacity}
              isPlaying={currentSong ? isPlaying : tvBannerPlaying}
              className="z-[5]"
            />
          </div>
        </div>
        {/* Subtle TV stand base */}
        <div className="h-1.5 w-16 rounded-b bg-white/10" />
        <div className="h-1 w-32 rounded-full bg-white/15" />
      </div>

      {/* Independent TV Out Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-white/8 text-[11px]">
        {!currentSong ? (
          <div className="flex items-center gap-1.5">
            {tvBanners.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={onToggleTvBannerPlay}
                  style={{ backgroundColor: settings.accentColor }}
                  className="inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-semibold text-white hover:opacity-95 whitespace-nowrap"
                >
                  {tvBannerPlaying ? <Pause size={12} /> : <Play size={12} />}
                  <span>{tvBannerPlaying ? 'Dừng' : 'Chạy'}</span>
                </button>
                <div className="inline-flex items-center rounded-md bg-white/8 text-slate-200">
                  <button
                    type="button"
                    onClick={() =>
                      setBannerIndex((i) => (i - 1 + tvBanners.length) % tvBanners.length)
                    }
                    aria-label="Banner trước"
                    className="px-1.5 py-1 hover:bg-white/15 rounded-l-md"
                  >
                    <ChevronLeft size={12} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setBannerIndex((i) => (i + 1) % tvBanners.length)}
                    aria-label="Banner sau"
                    className="px-1.5 py-1 hover:bg-white/15 rounded-r-md"
                  >
                    <ChevronRight size={12} />
                  </button>
                </div>
              </>
            )}
            <button
              type="button"
              onClick={onOpenBannerCatalog}
              className="rounded-md bg-white/8 px-2.5 py-1 text-slate-200 hover:bg-white/15 whitespace-nowrap"
            >
              Quản lý Banner ({tvBanners.length})
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={onStopCurrentSong}
              className="inline-flex items-center gap-1 rounded-md bg-white/10 px-2.5 py-1 font-medium text-white hover:bg-white/20 whitespace-nowrap shrink-0"
            >
              <Square size={10} />
              <span>Về Banner TV</span>
            </button>
            <span className="truncate text-slate-400">{currentSong.singer}</span>
          </div>
        )}
      </div>
    </div>
  );
}
