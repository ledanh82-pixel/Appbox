import {
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
  Mic2,
  Music2,
  Pause,
  Play,
  Square,
  Tv,
  Volume1,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useEffect, useState } from 'react';
import { WALLPAPER_PRESETS } from '../data/defaults';
import type {
  DemoSettings,
  DemoSong,
  InAppGeneralSettings,
  KaraokeEffectItem,
  TvBannerItem,
} from '../types';
import { CleanSoundCloudStage } from './CleanSoundCloudStage';
import { loadInAppGeneralSettings } from './InAppSettingsOverlay';
import { KaraokeEffectOverlay } from './KaraokeEffectOverlay';
import { ScoreStageOverlay } from './ScoreStageOverlay';
import {
  loadTvLogoConfig,
  TV_LOGO_EVENT_NAME,
  type TvLogoOverlayConfig,
} from '../utils/tvLogoStore';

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
  const [inAppSettings, setInAppSettings] = useState<InAppGeneralSettings>(() =>
    loadInAppGeneralSettings()
  );
  const [showGreetingRun, setShowGreetingRun] = useState(false);
  const [greetingCycle, setGreetingCycle] = useState(0);
  const [scorePopup, setScorePopup] = useState<number | null>(null);
  const [logoConfig, setLogoConfig] = useState<TvLogoOverlayConfig>(() =>
    loadTvLogoConfig()
  );
  const [volumeOsd, setVolumeOsd] = useState<number | null>(null);

  useEffect(() => {
    const syncLogo = (ev: Event) => {
      const detail = (ev as CustomEvent<TvLogoOverlayConfig>).detail;
      setLogoConfig(detail ?? loadTvLogoConfig());
    };
    window.addEventListener(TV_LOGO_EVENT_NAME, syncLogo);
    return () => window.removeEventListener(TV_LOGO_EVENT_NAME, syncLogo);
  }, []);

  useEffect(() => {
    const syncSettings = (ev: Event) => {
      const detail = (ev as CustomEvent<InAppGeneralSettings>).detail;
      setInAppSettings(detail ?? loadInAppGeneralSettings());
    };
    const onScore = (ev: Event) => {
      const detail = (ev as CustomEvent<number | null>).detail;
      setScorePopup(typeof detail === 'number' ? detail : null);
    };
    let volTimer: ReturnType<typeof setTimeout> | null = null;
    const onVolumeOsd = (ev: Event) => {
      const detail = (ev as CustomEvent<{ volume?: number }>).detail;
      if (typeof detail?.volume === 'number') {
        setVolumeOsd(Math.max(0, Math.min(100, Math.round(detail.volume))));
        if (volTimer) clearTimeout(volTimer);
        volTimer = setTimeout(() => setVolumeOsd(null), 2200);
      }
    };
    window.addEventListener('kbox-inapp-settings-changed', syncSettings);
    window.addEventListener('kbox-score-popup', onScore);
    window.addEventListener('kbox-volume-osd', onVolumeOsd);
    window.addEventListener('storage', syncSettings);
    return () => {
      if (volTimer) clearTimeout(volTimer);
      window.removeEventListener('kbox-inapp-settings-changed', syncSettings);
      window.removeEventListener('kbox-score-popup', onScore);
      window.removeEventListener('kbox-volume-osd', onVolumeOsd);
      window.removeEventListener('storage', syncSettings);
    };
  }, []);

  // Greeting marquee on TV frame: runs 30s right->left, repeats after 30s gap, triggered on Settings exit
  useEffect(() => {
    let hideTimer: ReturnType<typeof setTimeout> | null = null;
    let repeatTimer: ReturnType<typeof setTimeout> | null = null;

    const clearTimers = () => {
      if (hideTimer) clearTimeout(hideTimer);
      if (repeatTimer) clearTimeout(repeatTimer);
      hideTimer = null;
      repeatTimer = null;
    };

    const startRun = () => {
      clearTimers();
      const latest = loadInAppGeneralSettings();
      if (!latest.greetingText.trim()) {
        setShowGreetingRun(false);
        return;
      }
      setInAppSettings(latest);
      setGreetingCycle((n) => n + 1);
      setShowGreetingRun(true);
      hideTimer = setTimeout(() => {
        setShowGreetingRun(false);
        repeatTimer = setTimeout(startRun, 30_000);
      }, 30_000);
    };

    const onTrigger = () => startRun();
    window.addEventListener('kbox-greeting-trigger', onTrigger);

    if (loadInAppGeneralSettings().greetingText.trim()) {
      startRun();
    }

    return () => {
      window.removeEventListener('kbox-greeting-trigger', onTrigger);
      clearTimers();
    };
  }, []);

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
                ? 'Đang trình chiếu Banner TV'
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
                <img
                  key={`hdmi-banner-${activeBanner.id}`}
                  src={activeBanner.mediaUrl}
                  alt=""
                  className="h-full w-full bg-black object-contain transition-opacity duration-500"
                />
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
                <div className="relative h-full w-full overflow-hidden bg-black">
                  <iframe
                    key={`hdmi-yt-${currentSong.youtubeId}-${tvMuted ? 'm' : 'u'}`}
                    title={`TV Out - ${currentSong.title}`}
                    className="pointer-events-none absolute inset-0 h-full w-full"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    src={`https://www.youtube-nocookie.com/embed/${
                      currentSong.youtubeId || 'Zzn9-ATB9aU'
                    }?autoplay=1&mute=${
                      tvMuted ? 1 : 0
                    }&controls=0&rel=0&modestbranding=1&cc_load_policy=0&iv_load_policy=3&fs=0&disablekb=1&playsinline=1`}
                  />
                </div>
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
                  className="h-full w-full bg-black object-cover"
                />
              )
            ) : currentSong.sourceType === 'SOUNDCLOUD' ? (
              <CleanSoundCloudStage
                title={currentSong.title}
                singer={currentSong.singer}
                artworkUrl={currentSong.thumbnailUrl}
                fallbackBackdropUrl={activeWallpaper ?? undefined}
                accentColor={inAppSettings.tabColors?.soundcloud || '#F97316'}
                isPlaying={isPlaying}
                compact
              />
            ) : currentSong.mediaUrl.trim() ? (
              <video
                key={`hdmi-vid-${currentSong.mediaUrl}`}
                src={currentSong.mediaUrl}
                autoPlay={isPlaying}
                muted={tvMuted}
                loop
                playsInline
                className="h-full w-full bg-black object-cover"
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

            {/* Greeting marquee on TV frame — layered BELOW the QR card (z-10 < z-20) */}
            {showGreetingRun && inAppSettings.greetingText.trim() && (
              <div className="pointer-events-none absolute inset-x-0 top-2.5 z-10 overflow-hidden bg-black/45 py-1.5">
                <div
                  key={greetingCycle}
                  className="animate-kbox-marquee whitespace-nowrap text-base sm:text-lg font-extrabold tracking-wide"
                  style={{
                    color: inAppSettings.greetingTextColor || '#FCD34D',
                    textShadow: `-1.5px -1.5px 0 ${inAppSettings.greetingStrokeColor || '#000000'}, 1.5px -1.5px 0 ${inAppSettings.greetingStrokeColor || '#000000'}, -1.5px 1.5px 0 ${inAppSettings.greetingStrokeColor || '#000000'}, 1.5px 1.5px 0 ${inAppSettings.greetingStrokeColor || '#000000'}, 0 -1.5px 0 ${inAppSettings.greetingStrokeColor || '#000000'}, 0 1.5px 0 ${inAppSettings.greetingStrokeColor || '#000000'}, -1.5px 0 0 ${inAppSettings.greetingStrokeColor || '#000000'}, 1.5px 0 0 ${inAppSettings.greetingStrokeColor || '#000000'}`,
                  }}
                >
                  {inAppSettings.greetingText.trim()}
                </div>
              </div>
            )}

            {/* Top-most TV overlay stack: Logo layer (4-corner configurable, resizable) + 10%-smaller QR & Pause badge */}
            {(() => {
              const showAnyLogo =
                logoConfig.enabled &&
                (logoConfig.showSoftwareBadge ||
                  (logoConfig.showSourceBadge && Boolean(currentSong)));
              const originClass =
                logoConfig.corner === 'top-right'
                  ? 'origin-top-right'
                  : logoConfig.corner === 'bottom-left'
                  ? 'origin-bottom-left'
                  : logoConfig.corner === 'bottom-right'
                  ? 'origin-bottom-right'
                  : 'origin-top-left';
              const cornerPosClass =
                logoConfig.corner === 'top-right'
                  ? 'top-2.5 right-2.5'
                  : logoConfig.corner === 'bottom-left'
                  ? 'bottom-2.5 left-2.5'
                  : 'bottom-2.5 right-2.5';

              const logoRow = showAnyLogo ? (
                <div
                  className={`flex items-center gap-1.5 ${originClass}`}
                  style={{
                    transform: `scale(${logoConfig.scale})`,
                    marginBottom:
                      logoConfig.corner === 'top-left' && logoConfig.scale > 1
                        ? `${Math.round((logoConfig.scale - 1) * 22)}px`
                        : undefined,
                  }}
                >
                  {logoConfig.showSoftwareBadge &&
                    (logoConfig.customLogoDataUrl ? (
                      <div className="flex items-center rounded-md bg-black/75 px-1.5 py-1 shadow-lg ring-1 ring-white/20 backdrop-blur-sm">
                        <img
                          src={logoConfig.customLogoDataUrl}
                          alt={logoConfig.softwareLabel || 'KBOX'}
                          className="h-4 w-auto max-w-[84px] object-contain"
                        />
                      </div>
                    ) : (
                      <div className="flex items-center gap-1 rounded-md bg-black/82 px-2 py-0.5 shadow-lg ring-1 ring-white/20 backdrop-blur-sm">
                        <Mic2 size={11} className="shrink-0 text-amber-400" strokeWidth={2.4} />
                        <span className="font-display text-[9px] sm:text-[10px] font-extrabold tracking-wider text-white leading-none">
                          {logoConfig.softwareLabel || 'KBOX'}
                        </span>
                      </div>
                    ))}
                  {logoConfig.showSourceBadge && currentSong?.sourceType === 'YOUTUBE' && (
                    <div className="flex items-center gap-1 rounded-md bg-[#DC2626] px-1.5 py-0.5 shadow-lg ring-1 ring-white/20">
                      <Play size={9} className="shrink-0 fill-white text-white" />
                      <span className="font-display text-[9px] sm:text-[10px] font-extrabold tracking-tight text-white leading-none">
                        YouTube
                      </span>
                    </div>
                  )}
                  {logoConfig.showSourceBadge && currentSong?.sourceType === 'SOUNDCLOUD' && (
                    <div className="flex items-center gap-1 rounded-md bg-[#EA580C] px-1.5 py-0.5 shadow-lg ring-1 ring-white/20">
                      <Music2 size={10} className="shrink-0 text-white" />
                      <span className="font-display text-[9px] sm:text-[10px] font-extrabold tracking-tight text-white leading-none">
                        SoundCloud
                      </span>
                    </div>
                  )}
                  {logoConfig.showSourceBadge && currentSong?.sourceType === 'SERVER' && (
                    <div className="flex items-center gap-1 rounded-md bg-[#059669] px-1.5 py-0.5 shadow-lg ring-1 ring-white/20">
                      <Mic2 size={10} className="shrink-0 text-white" />
                      <span className="font-display text-[9px] sm:text-[10px] font-extrabold tracking-tight text-white leading-none">
                        Karaoke
                      </span>
                    </div>
                  )}
                </div>
              ) : null;

              const qrPauseRow =
                inAppSettings.showQrOnTv || (currentSong && !isPlaying) ? (
                  <div className="flex items-start gap-2">
                    {inAppSettings.showQrOnTv && (() => {
                      const remoteUrl = `${
                        typeof window !== 'undefined' ? window.location.origin : ''
                      }/remote?room=${encodeURIComponent(inAppSettings.deviceId)}${
                        inAppSettings.requirePasscode
                          ? `&code=${encodeURIComponent(inAppSettings.passcode)}`
                          : ''
                      }`;
                      return (
                        <a
                          href={remoteUrl}
                          title="Mở KBOX Remote Control ghép đôi với TV này"
                          className="flex flex-col items-center gap-0.5 rounded-lg bg-white p-1 shadow-xl ring-1 ring-black/15 hover:scale-105 transition"
                        >
                          <QRCodeSVG value={remoteUrl} size={48} />
                          {inAppSettings.requirePasscode && (
                            <div className="font-mono text-[8px] font-bold leading-none text-slate-900">
                              {inAppSettings.passcode}
                            </div>
                          )}
                        </a>
                      );
                    })()}
                    {currentSong && !isPlaying && (
                      <div className="flex items-center gap-1.5 rounded-lg bg-black/82 px-2.5 py-2 shadow-xl ring-1 ring-amber-400/55 backdrop-blur-sm">
                        <Pause size={16} className="shrink-0 text-amber-300" strokeWidth={2.75} />
                        <span className="whitespace-nowrap font-display text-xs sm:text-sm font-extrabold tracking-wide text-amber-300">
                          {inAppSettings.language === 'en'
                            ? 'PAUSED'
                            : inAppSettings.language === 'zh'
                            ? '已暂停'
                            : 'TẠM DỪNG'}
                        </span>
                      </div>
                    )}
                  </div>
                ) : null;

              return (
                <>
                  <div className="pointer-events-none absolute top-2.5 left-2.5 z-30 flex flex-col items-start gap-1.5">
                    {logoConfig.corner === 'top-left' && logoRow}
                    {qrPauseRow}
                  </div>
                  {logoConfig.corner !== 'top-left' && logoRow && (
                    <div className={`pointer-events-none absolute ${cornerPosClass} z-30`}>
                      {logoRow}
                    </div>
                  )}
                </>
              );
            })()}

            {/* Dynamic animated scoring stage overlay on TV Out */}
            {scorePopup !== null && (
              <ScoreStageOverlay score={scorePopup} compact />
            )}

            {/* Vertical right-edge Volume OSD mirrored onto HDMI TV Out */}
            {volumeOsd !== null && (
              <div className="pointer-events-none absolute right-3 top-1/2 z-40 -translate-y-1/2">
                <div className="flex flex-col items-center gap-1.5 rounded-xl bg-[#0B0D10]/90 px-2 py-2.5 ring-1 ring-white/20 backdrop-blur-md shadow-2xl">
                  <span className="font-mono text-[10px] font-bold tabular-nums text-white leading-none">
                    {volumeOsd}%
                  </span>
                  <div className="relative h-24 w-1.5 overflow-hidden rounded-full bg-white/20">
                    <div
                      className="absolute inset-x-0 bottom-0 rounded-full transition-all duration-150"
                      style={{
                        height: `${volumeOsd}%`,
                        backgroundColor: settings.accentColor,
                      }}
                    />
                  </div>
                  {volumeOsd <= 0 ? (
                    <VolumeX size={13} className="shrink-0 text-slate-300" />
                  ) : volumeOsd < 50 ? (
                    <Volume1 size={13} className="shrink-0 text-white" />
                  ) : (
                    <Volume2 size={13} className="shrink-0 text-white" />
                  )}
                </div>
              </div>
            )}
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
