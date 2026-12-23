import {
  Ban,
  Cable,
  ChevronLeft,
  ChevronRight,
  Cloud,
  HardDrive,
  Loader2,
  Mic,
  MicOff,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Search,
  Settings,
  SkipForward,
  Sparkles,
  Trash2,
  Upload,
  Volume1,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
  X,
  Youtube,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  formatDuration,
  searchSongsSmart,
  WALLPAPER_PRESETS,
} from '../data/defaults';
import type {
  AppIconConfig,
  DemoSettings,
  DemoSong,
  EffectBlendMode,
  KaraokeEffectItem,
  TVScreenMode,
} from '../types';
import { SquareAppIcon } from './AppIconPreview';
import { KaraokeEffectOverlay } from './KaraokeEffectOverlay';
import {
  ANDROID_LAUNCHER_APPS,
  LauncherAppDrawerOverlay,
  LauncherNetworkOverlay,
  SixDashIcon,
} from './LauncherOverlays';
import { SongCardThumb, SongMiniThumb } from './SongCardThumb';

interface TVPreviewStageProps {
  appIcon: AppIconConfig;
  settings: DemoSettings;
  songs: DemoSong[];
  queue: DemoSong[];
  favoriteIds: string[];
  currentSong: DemoSong | null;
  screenMode: TVScreenMode;
  onChangeScreenMode: (mode: TVScreenMode) => void;
  searchQuery: string;
  onChangeSearchQuery: (q: string) => void;
  onOpenSettings: () => void;
  isPlaying: boolean;
  onTogglePlay: () => void;
  onNextSong: () => void;
  onPlaySong: (song: DemoSong) => void;
  onAddToQueue: (song: DemoSong) => void;
  onPrioritizeQueue: (id: string) => void;
  onRemoveQueue: (id: string) => void;
  onToggleFavorite: (id: string) => void;
  vocalOn: boolean;
  onToggleVocal: () => void;
  volume: number;
  replayToken: number;
  onReplay: () => void;
  onVolumeDown: () => void;
  onVolumeUp: () => void;
  effects?: KaraokeEffectItem[];
  activeEffectId?: string;
  effectOpacity?: number;
  onSelectEffect?: (id: string) => void;
  onChangeEffectOpacity?: (opacity: number) => void;
  onAddCustomEffect?: (effect: KaraokeEffectItem) => void;
  onDeleteCustomEffect?: (id: string) => void;
  compact?: boolean;
}

export function TVPreviewStage({
  appIcon,
  settings,
  songs,
  queue,
  currentSong,
  screenMode,
  onChangeScreenMode,
  searchQuery,
  onChangeSearchQuery,
  onOpenSettings,
  isPlaying,
  onTogglePlay,
  onNextSong,
  onPlaySong,
  onAddToQueue,
  onPrioritizeQueue,
  onRemoveQueue,
  vocalOn,
  onToggleVocal,
  volume,
  replayToken,
  onReplay,
  onVolumeDown,
  onVolumeUp,
  effects = [],
  activeEffectId = 'fx-none',
  effectOpacity = 80,
  onSelectEffect,
  onChangeEffectOpacity,
  onAddCustomEffect,
  onDeleteCustomEffect,
  compact = false,
}: TVPreviewStageProps) {
  const [wallpaperErr, setWallpaperErr] = useState(false);
  const [elapsed, setElapsed] = useState(34);
  const [youtubeSeekStart, setYoutubeSeekStart] = useState(0);
  const [autoFullLeft, setAutoFullLeft] = useState(15);
  const [toneShift, setToneShift] = useState<number>(0);
  const [clockText, setClockText] = useState('20:15');
  const [pickerSource, setPickerSource] = useState<
    'SERVER' | 'YOUTUBE' | 'SOUNDCLOUD' | 'EFFECTS' | null
  >(null);
  const [showAddEffectForm, setShowAddEffectForm] = useState(false);
  const [newEffectName, setNewEffectName] = useState('');
  const [newEffectUrl, setNewEffectUrl] = useState('');
  const [newEffectKind, setNewEffectKind] = useState<'video' | 'image'>('video');
  const [newEffectBlend, setNewEffectBlend] = useState<EffectBlendMode>('screen');
  const [liveYtResults, setLiveYtResults] = useState<DemoSong[]>([]);
  const [liveYtLoading, setLiveYtLoading] = useState(false);
  const [liveYtError, setLiveYtError] = useState<string | null>(null);
  const [ytSearchNonce, setYtSearchNonce] = useState(0);
  const [vocalOsdText, setVocalOsdText] = useState<'MUSIC' | 'KARAOKE' | null>(null);
  const [showVolumeOsd, setShowVolumeOsd] = useState(false);
  const [ytThumbErr, setYtThumbErr] = useState(false);
  const [showAppDrawer, setShowAppDrawer] = useState(false);
  const [showNetworkPanel, setShowNetworkPanel] = useState(false);
  const [pinnedAppIds, setPinnedAppIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('karaoke_box_launcher_apps_v1');
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
    } catch {
      return [];
    }
  });
  const [wifiEnabled, setWifiEnabled] = useState<boolean>(() => {
    try {
      const raw = localStorage.getItem('karaoke_box_network_v1');
      if (!raw) return true;
      const parsed = JSON.parse(raw) as { wifiEnabled?: boolean };
      return typeof parsed.wifiEnabled === 'boolean' ? parsed.wifiEnabled : true;
    } catch {
      return true;
    }
  });
  const [selectedNetworkId, setSelectedNetworkId] = useState<string>(() => {
    try {
      const raw = localStorage.getItem('karaoke_box_network_v1');
      if (!raw) return 'karaoke-5g';
      const parsed = JSON.parse(raw) as { selectedNetworkId?: string };
      return typeof parsed.selectedNetworkId === 'string' ? parsed.selectedNetworkId : 'karaoke-5g';
    } catch {
      return 'karaoke-5g';
    }
  });
  const searchInputRef = useRef<HTMLInputElement>(null);
  const effectFileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const ytFrameRef = useRef<HTMLIFrameElement>(null);
  const elapsedRef = useRef(elapsed);
  const pendingVideoTimeRef = useRef<number | null>(null);
  const vocalOsdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const volumeOsdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const disableYoutubeCaptions = (frame: HTMLIFrameElement | null) => {
    const win = frame?.contentWindow;
    if (!win) return;
    const commands = [
      { event: 'command', func: 'unloadModule', args: ['captions'] },
      { event: 'command', func: 'unloadModule', args: ['cc'] },
      { event: 'command', func: 'setOption', args: ['captions', 'track', {}] },
    ];
    for (const cmd of commands) {
      win.postMessage(JSON.stringify(cmd), '*');
    }
  };

  useEffect(() => {
    setYtThumbErr(false);
  }, [currentSong?.id, currentSong?.youtubeId]);

  // Live YouTube search when the YOUTUBE tab is active (similar to browsing YouTube.com)
  useEffect(() => {
    if (pickerSource !== 'YOUTUBE') return;
    const raw = searchQuery.trim();
    const effectiveQuery =
      !raw || raw.toLowerCase() === 'karaoke' ? 'karaoke việt nam hay nhất' : raw;

    let cancelled = false;
    const controller = new AbortController();
    const delay = ytSearchNonce > 0 ? 0 : 400;

    const timer = setTimeout(async () => {
      setLiveYtLoading(true);
      setLiveYtError(null);
      try {
        const res = await fetch(
          `/api/youtube/search?q=${encodeURIComponent(effectiveQuery)}`,
          { signal: controller.signal }
        );
        if (!res.ok) {
          throw new Error('Không thể tải kết quả tìm kiếm YouTube.');
        }
        const data = (await res.json()) as {
          results?: {
            youtubeId: string;
            title: string;
            channel: string;
            durationSec: number;
          }[];
        };
        if (cancelled) return;
        const mapped: DemoSong[] = (data.results ?? []).map((item, idx) => ({
          id: `yt-live-${item.youtubeId}`,
          code: `YT-${String(idx + 1).padStart(2, '0')}`,
          title: item.title,
          singer: item.channel || 'YouTube',
          author: item.channel || 'YouTube',
          tone: 'NAM',
          sourceType: 'YOUTUBE',
          mediaUrl: '',
          youtubeId: item.youtubeId,
          youtubeCategory: 'KARAOKE',
          vocalMode: 'BEAT_ONLY',
          durationSec: item.durationSec || 240,
          updatedAt: new Date().toISOString().slice(0, 10),
          playCount: 0,
        }));
        setLiveYtResults(mapped);
      } catch (err) {
        if (cancelled) return;
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setLiveYtError('Không kết nối được tìm kiếm YouTube trực tiếp — đang hiển thị danh sách sẵn có.');
      } finally {
        if (!cancelled) setLiveYtLoading(false);
      }
    }, delay);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      controller.abort();
    };
  }, [pickerSource, searchQuery, ytSearchNonce]);

  useEffect(() => {
    try {
      localStorage.setItem('karaoke_box_launcher_apps_v1', JSON.stringify(pinnedAppIds));
    } catch {
      // ignore
    }
  }, [pinnedAppIds]);

  useEffect(() => {
    try {
      localStorage.setItem(
        'karaoke_box_network_v1',
        JSON.stringify({ wifiEnabled, selectedNetworkId })
      );
    } catch {
      // ignore
    }
  }, [wifiEnabled, selectedNetworkId]);

  const togglePinApp = (appId: string) => {
    setPinnedAppIds((prev) =>
      prev.includes(appId) ? prev.filter((id) => id !== appId) : [...prev, appId]
    );
  };

  useEffect(() => {
    return () => {
      if (vocalOsdTimerRef.current) clearTimeout(vocalOsdTimerRef.current);
      if (volumeOsdTimerRef.current) clearTimeout(volumeOsdTimerRef.current);
    };
  }, []);

  const triggerVolumeOsd = () => {
    setShowVolumeOsd(true);
    if (volumeOsdTimerRef.current) clearTimeout(volumeOsdTimerRef.current);
    volumeOsdTimerRef.current = setTimeout(() => {
      setShowVolumeOsd(false);
    }, 2200);
  };

  const handleVolumeDownWithOsd = () => {
    onVolumeDown();
    triggerVolumeOsd();
  };

  const handleVolumeUpWithOsd = () => {
    onVolumeUp();
    triggerVolumeOsd();
  };

  const handleToggleVocalWithOsd = () => {
    const nextVocalOn = !vocalOn;
    onToggleVocal();
    setVocalOsdText(nextVocalOn ? 'MUSIC' : 'KARAOKE');
    if (vocalOsdTimerRef.current) clearTimeout(vocalOsdTimerRef.current);
    vocalOsdTimerRef.current = setTimeout(() => {
      setVocalOsdText(null);
    }, 2500);
  };

  const handleSmartClear = () => {
    const trimmed = searchQuery.trim();
    const norm = trimmed.toLowerCase();
    if (norm && norm !== 'karaoke') {
      onChangeSearchQuery('KARAOKE ');
    } else if (norm === 'karaoke') {
      onChangeSearchQuery('');
    } else {
      onChangeSearchQuery('KARAOKE ');
    }
    searchInputRef.current?.focus();
  };

  const activeWallpaper = useMemo(() => {
    if (settings.customWallpaperUrl) return settings.customWallpaperUrl;
    const found = WALLPAPER_PRESETS.find((w) => w.id === settings.wallpaperId);
    return found?.url ?? null;
  }, [settings.customWallpaperUrl, settings.wallpaperId]);

  useEffect(() => {
    setWallpaperErr(false);
  }, [activeWallpaper]);

  useEffect(() => {
    elapsedRef.current = elapsed;
  }, [elapsed]);

  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      setClockText(
        now.toLocaleTimeString('vi-VN', {
          hour: '2-digit',
          minute: '2-digit',
          hour12: !settings.use24hClock,
        })
      );
    };
    updateClock();
    const timer = setInterval(updateClock, 30000);
    return () => clearInterval(timer);
  }, [settings.use24hClock]);

  useEffect(() => {
    setElapsed(0);
    elapsedRef.current = 0;
    setYoutubeSeekStart(0);
    pendingVideoTimeRef.current = 0;
    setToneShift(0);
    if (videoRef.current) {
      videoRef.current.currentTime = 0;
    }
  }, [currentSong?.id, replayToken]);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.volume = Math.max(0, Math.min(1, volume / 100));
    }
    if (ytFrameRef.current?.contentWindow) {
      ytFrameRef.current.contentWindow.postMessage(
        JSON.stringify({ event: 'command', func: 'setVolume', args: [volume] }),
        '*'
      );
    }
  }, [volume, currentSong?.id, screenMode]);

  useEffect(() => {
    if (videoRef.current) {
      if (isPlaying) {
        videoRef.current.play().catch(() => {});
      } else {
        videoRef.current.pause();
      }
    }
    if (!isPlaying && currentSong?.sourceType === 'YOUTUBE') {
      setYoutubeSeekStart(Math.floor(elapsedRef.current));
    }
    if (isPlaying && ytFrameRef.current) {
      disableYoutubeCaptions(ytFrameRef.current);
      ytFrameRef.current.contentWindow?.postMessage(
        JSON.stringify({ event: 'command', func: 'playVideo', args: [] }),
        '*'
      );
    }
  }, [isPlaying, screenMode, currentSong?.sourceType]);

  const switchScreenWithSync = (target: TVScreenMode) => {
    if (currentSong?.sourceType === 'YOUTUBE') {
      setYoutubeSeekStart(Math.floor(elapsedRef.current));
    }
    if (currentSong?.sourceType === 'SERVER' && currentSong.mediaUrl.trim()) {
      pendingVideoTimeRef.current = elapsedRef.current;
    }
    setAutoFullLeft(15);
    onChangeScreenMode(target);
  };

  const resetAutoFullTimer = () => {
    setAutoFullLeft(15);
  };

  useEffect(() => {
    setAutoFullLeft(15);
  }, [screenMode, currentSong?.id, searchQuery, isPlaying, compact]);

  // Silently auto-expand to full 16:9 after 15 seconds of inactivity on 'home' while playing
  useEffect(() => {
    if (compact || screenMode !== 'home' || !currentSong || !isPlaying) return;
    if (autoFullLeft <= 0) {
      if (currentSong.sourceType === 'YOUTUBE') {
        setYoutubeSeekStart(Math.floor(elapsedRef.current));
      }
      if (currentSong.sourceType === 'SERVER' && currentSong.mediaUrl.trim()) {
        pendingVideoTimeRef.current = elapsedRef.current;
      }
      setAutoFullLeft(15);
      onChangeScreenMode('player');
      return;
    }
    const timer = setTimeout(() => {
      setAutoFullLeft((prev) => prev - 1);
    }, 1000);
    return () => clearTimeout(timer);
  }, [compact, screenMode, currentSong, isPlaying, autoFullLeft, onChangeScreenMode]);

  useEffect(() => {
    if (!isPlaying || !currentSong) return;
    if (screenMode === 'boot') return;
    if (currentSong.sourceType === 'SERVER' && currentSong.mediaUrl.trim().length > 0) {
      return;
    }
    const timer = setInterval(() => {
      setElapsed((prev) => {
        if (prev + 1 >= currentSong.durationSec) {
          onNextSong();
          return 0;
        }
        return prev + 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [screenMode, isPlaying, currentSong, onNextSong]);

  const handleSeek = (nextSec: number) => {
    const safeSec = Math.max(0, Math.min(currentSong?.durationSec ?? 240, nextSec));
    setElapsed(safeSec);
    elapsedRef.current = safeSec;
    setAutoFullLeft(15);
    if (videoRef.current) {
      videoRef.current.currentTime = safeSec;
    }
    if (currentSong?.sourceType === 'YOUTUBE') {
      setYoutubeSeekStart(Math.floor(safeSec));
    }
  };

  const queueIdSet = useMemo(() => new Set(queue.map((s) => s.id)), [queue]);

  const searchMeta = useMemo(
    () =>
      searchSongsSmart(
        songs,
        searchQuery,
        pickerSource && pickerSource !== 'EFFECTS' ? pickerSource : 'ALL'
      ),
    [songs, searchQuery, pickerSource]
  );

  const activeEffect = useMemo(
    () => effects.find((fx) => fx.id === activeEffectId) ?? null,
    [effects, activeEffectId]
  );

  const handleUploadEffectFile = (file: File | undefined) => {
    if (!file || !onAddCustomEffect) return;
    const isVideo = file.type.startsWith('video/') || /\.(webm|mp4|mov)$/i.test(file.name);
    const isWebm = file.type === 'video/webm' || /\.webm$/i.test(file.name);
    const isGifOrPng = file.type === 'image/gif' || file.type === 'image/webp' || file.type === 'image/png';
    const url = URL.createObjectURL(file);
    const cleanName = newEffectName.trim() || file.name.replace(/\.[^.]+$/, '').slice(0, 28);
    onAddCustomEffect({
      id: `fx-custom-${Date.now()}`,
      name: cleanName,
      kind: isVideo ? 'video' : 'image',
      mediaUrl: url,
      blendMode: isWebm || isGifOrPng ? 'normal' : newEffectBlend,
      accentColor: '#A855F7',
      isCustom: true,
    });
    setNewEffectName('');
    setNewEffectUrl('');
    setShowAddEffectForm(false);
  };

  const handleSaveEffectUrl = () => {
    const trimmed = newEffectUrl.trim();
    if (!trimmed || !onAddCustomEffect) return;
    const cleanName = newEffectName.trim() || 'Hiệu ứng tùy chỉnh';
    onAddCustomEffect({
      id: `fx-custom-${Date.now()}`,
      name: cleanName,
      kind: newEffectKind,
      mediaUrl: trimmed,
      blendMode: newEffectBlend,
      accentColor: '#A855F7',
      isCustom: true,
    });
    setNewEffectName('');
    setNewEffectUrl('');
    setShowAddEffectForm(false);
  };

  const displayedSongs = searchMeta.results;

  const activeLyricIndex = useMemo(() => {
    const lines = currentSong?.lyricsSample;
    if (!lines || lines.length === 0) return 0;
    const ratio = elapsed / Math.max(1, currentSong?.durationSec ?? 240);
    return Math.min(lines.length - 1, Math.floor(ratio * lines.length * 2) % lines.length);
  }, [currentSong, elapsed]);

  return (
    <div className="flex flex-col gap-3">
      {/* Screen bezel */}
      <div className="relative rounded-2xl bg-[#050608] p-2.5 sm:p-3.5 ring-1 ring-white/10 shadow-2xl">
        <div className="relative aspect-video w-full overflow-hidden rounded-lg bg-[#090B0F] select-none">
          {/* Background wallpaper */}
          {screenMode !== 'player' && activeWallpaper && !wallpaperErr && (
            <img
              src={activeWallpaper}
              alt="Hình nền TV Box"
              referrerPolicy="no-referrer"
              onError={() => setWallpaperErr(true)}
              className="absolute inset-0 h-full w-full object-cover"
            />
          )}

          {/* Measured dark scrim */}
          {screenMode !== 'player' && (
            <div
              className="absolute inset-0"
              style={{
                background: `linear-gradient(180deg, rgba(8,10,14,${
                  Math.max(0.4, settings.scrimOpacity / 100 - 0.08)
                }) 0%, rgba(8,10,14,${settings.scrimOpacity / 100}) 50%, rgba(6,8,11,${Math.min(
                  0.96,
                  settings.scrimOpacity / 100 + 0.28
                )}) 100%)`,
              }}
            />
          )}

          {/* MODE 1: ANDROID TV LAUNCHER BOOT */}
          {screenMode === 'boot' && (
            <div className="relative flex h-full w-full flex-col justify-between p-5 sm:p-7">
              {/* Top-right Android utility bar: Network + Settings + Clock */}
              <div className="flex items-center justify-end gap-2 sm:gap-2.5 text-xs text-slate-300">
                <button
                  type="button"
                  onClick={() => {
                    setShowAppDrawer(false);
                    setShowNetworkPanel(true);
                  }}
                  title="Thiết lập mạng Internet"
                  aria-label="Thiết lập mạng Internet"
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-black/45 text-slate-200 ring-1 ring-white/15 backdrop-blur-sm hover:bg-white/15 hover:text-white transition"
                >
                  {selectedNetworkId === 'lan' ? (
                    <Cable size={15} className="text-emerald-400" />
                  ) : wifiEnabled ? (
                    <Wifi size={15} />
                  ) : (
                    <WifiOff size={15} className="text-slate-400" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowAppDrawer(false);
                    setShowNetworkPanel(false);
                    onOpenSettings();
                  }}
                  title="Cài đặt Android TV"
                  aria-label="Cài đặt Android TV"
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-black/45 text-slate-200 ring-1 ring-white/15 backdrop-blur-sm hover:bg-white/15 hover:text-white transition"
                >
                  <Settings size={15} />
                </button>

                {settings.showClock && (
                  <span className="ml-1 font-mono text-sm sm:text-base font-medium tabular-nums text-white">
                    {clockText}
                  </span>
                )}
              </div>

              {/* Centered Android TV launcher row: Karaoke Icon + Pinned Apps + 6-Dash Add Apps Icon */}
              <div className="my-auto flex flex-wrap items-start justify-center gap-5 sm:gap-7 px-2">
                {/* Main Karaoke App Icon (tap directly to open app) */}
                <button
                  type="button"
                  onClick={() => {
                    setShowAppDrawer(false);
                    setShowNetworkPanel(false);
                    setPickerSource(null);
                    onChangeScreenMode('home');
                  }}
                  className="group flex flex-col items-center gap-2.5 focus:outline-none"
                  aria-label={`Mở ứng dụng ${appIcon.appName}`}
                >
                  <div
                    style={{
                      boxShadow: `0 0 0 2.5px ${settings.accentColor}, 0 18px 42px rgba(0,0,0,0.58)`,
                      borderRadius: `${Math.max(12, Math.round((104 * appIcon.borderRadius) / 100) + 8)}px`,
                    }}
                    className="p-1.5 bg-black/35 backdrop-blur-sm transition-transform duration-150 group-hover:scale-[1.06] group-active:scale-[0.98]"
                  >
                    <SquareAppIcon config={appIcon} size={compact ? 64 : 96} />
                  </div>
                  <span
                    className={`font-display font-bold tracking-tight text-white ${
                      compact ? 'text-xs' : 'text-sm sm:text-base'
                    }`}
                  >
                    {appIcon.appName || 'KBox Karaoke'}
                  </span>
                </button>

                {/* Pinned Android TV app shortcuts */}
                {pinnedAppIds.map((id) => {
                  const app = ANDROID_LAUNCHER_APPS.find((a) => a.id === id);
                  if (!app) return null;
                  const IconComp = app.Icon;
                  const boxSize = compact ? 76 : 108;
                  return (
                    <div
                      key={app.id}
                      className="group relative flex flex-col items-center gap-2.5"
                    >
                      <div
                        style={{
                          width: `${boxSize}px`,
                          height: `${boxSize}px`,
                          backgroundColor: app.bgColor,
                          color: app.iconColor,
                          borderRadius: `${Math.max(12, Math.round((104 * appIcon.borderRadius) / 100) + 8)}px`,
                        }}
                        className="flex items-center justify-center ring-1 ring-white/20 shadow-xl transition-transform duration-150 group-hover:scale-[1.05]"
                      >
                        <IconComp size={compact ? 30 : 42} />
                      </div>
                      <span
                        className={`font-display font-medium text-slate-100 truncate ${
                          compact ? 'text-xs max-w-[76px]' : 'text-sm max-w-[108px]'
                        }`}
                      >
                        {app.name}
                      </span>
                      <button
                        type="button"
                        onClick={() => togglePinApp(app.id)}
                        title={`Gỡ ${app.name} khỏi Launcher`}
                        aria-label={`Gỡ ${app.name}`}
                        className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-black/80 text-slate-200 ring-1 ring-white/25 opacity-0 group-hover:opacity-100 hover:bg-rose-500 hover:text-white transition"
                      >
                        <X size={11} />
                      </button>
                    </div>
                  );
                })}

                {/* 6-dash icon to pin additional Android TV apps onto the launcher */}
                <button
                  type="button"
                  onClick={() => {
                    setShowNetworkPanel(false);
                    setShowAppDrawer(true);
                  }}
                  title="Chèn thêm ứng dụng Android ra Launcher"
                  aria-label="Chèn thêm ứng dụng Android ra Launcher"
                  className="group flex flex-col items-center gap-2.5 focus:outline-none"
                >
                  <div
                    style={{
                      width: `${compact ? 76 : 108}px`,
                      height: `${compact ? 76 : 108}px`,
                      borderRadius: `${Math.max(12, Math.round((104 * appIcon.borderRadius) / 100) + 8)}px`,
                    }}
                    className="flex items-center justify-center bg-black/45 text-slate-200 ring-1 ring-dashed ring-white/30 backdrop-blur-sm transition-all duration-150 group-hover:scale-[1.06] group-hover:bg-white/15 group-hover:text-white"
                  >
                    <SixDashIcon size={compact ? 28 : 38} />
                  </div>
                  <span
                    className={`font-display font-medium text-slate-300 group-hover:text-white ${
                      compact ? 'text-xs' : 'text-sm'
                    }`}
                  >
                    Thêm ứng dụng
                  </span>
                </button>
              </div>

              <div className="h-2" />

              {showAppDrawer && (
                <LauncherAppDrawerOverlay
                  pinnedIds={pinnedAppIds}
                  accentColor={settings.accentColor}
                  onTogglePin={togglePinApp}
                  onClose={() => setShowAppDrawer(false)}
                />
              )}

              {showNetworkPanel && (
                <LauncherNetworkOverlay
                  wifiEnabled={wifiEnabled}
                  selectedNetworkId={selectedNetworkId}
                  accentColor={settings.accentColor}
                  onToggleWifi={() => setWifiEnabled((v) => !v)}
                  onSelectNetwork={(id) => {
                    setSelectedNetworkId(id);
                    if (id !== 'lan') setWifiEnabled(true);
                  }}
                  onClose={() => setShowNetworkPanel(false)}
                />
              )}
            </div>
          )}

          {/* MODE 2: INSIDE KARAOKE APP — Original 3 tiers on the LEFT + Song Preview Frame & 6 buttons on the RIGHT inside the same 16:9 frame */}
          {screenMode === 'home' && (
            <div
              onPointerDown={resetAutoFullTimer}
              onKeyDown={resetAutoFullTimer}
              onWheel={resetAutoFullTimer}
              className={`relative grid h-full w-full gap-3 p-3.5 sm:p-4.5 ${
                compact ? 'grid-cols-1' : 'grid-cols-[1.22fr_0.78fr]'
              }`}
            >
              {/* LEFT SIDE: Original 3-tier layout (Search+Settings / Waiting Queue / KARAOKE+YOUTUBE) */}
              <div className="flex min-w-0 min-h-0 flex-col justify-between gap-2.5">
                {/* TIER 1: Top-left ALWAYS-OPEN Search Input & Settings */}
                <div className="flex items-center gap-2 min-w-0">
                  <div className="relative flex flex-1 items-center">
                    <Search
                      size={14}
                      style={{ color: settings.accentColor }}
                      className="pointer-events-none absolute left-3"
                    />
                    <input
                      ref={searchInputRef}
                      type="text"
                      value={searchQuery}
                      onChange={(e) => {
                        if (pickerSource === 'EFFECTS') setPickerSource(null);
                        onChangeSearchQuery(e.target.value);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && pickerSource === 'YOUTUBE') {
                          e.preventDefault();
                          setYtSearchNonce((n) => n + 1);
                        }
                      }}
                      placeholder={
                        pickerSource === 'YOUTUBE'
                          ? 'Tìm bài hát trực tiếp trên YouTube...'
                          : 'Nhập tên bài hát, ca sĩ hoặc album...'
                      }
                      aria-label="Tìm bài hát trong ứng dụng"
                      className="w-full rounded-lg bg-black/70 py-1.5 pl-9 pr-8 text-xs text-white placeholder:text-slate-400 ring-1 ring-white/20 focus:outline-none"
                      style={
                        searchQuery.trim()
                          ? { boxShadow: `0 0 0 1.5px ${settings.accentColor}` }
                          : undefined
                      }
                    />
                    <button
                      type="button"
                      onClick={handleSmartClear}
                      title="Bấm 1 lần: giữ KARAOKE · Bấm 2 lần: xóa hết · Bấm 3 lần: trả về KARAOKE"
                      aria-label="Xóa hoặc khôi phục từ khóa tìm kiếm"
                      className="absolute right-2 rounded p-0.5 text-slate-300 hover:bg-white/15 hover:text-white transition"
                    >
                      <X size={13} />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={onOpenSettings}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-black/60 px-3 py-1.5 text-xs font-medium text-slate-200 ring-1 ring-white/15 backdrop-blur-sm hover:bg-black/75 hover:text-white transition whitespace-nowrap shrink-0"
                  >
                    <Settings size={14} />
                    <span>Cài đặt</span>
                  </button>
                </div>

                {/* TIER 2: Clean Thumbnail Card Grid OR Transparent Effects Gallery */}
                <div className="relative flex flex-1 min-h-0 flex-col rounded-xl bg-black/55 p-2.5 sm:p-3 ring-1 ring-white/10 backdrop-blur-sm overflow-hidden">
                  {pickerSource === 'EFFECTS' ? (
                    <div className="flex flex-1 min-h-0 flex-col gap-2">
                      {/* Compact opacity bar + Add custom effect button */}
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2 shrink-0">
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          <span className="text-[10px] font-medium text-slate-300 whitespace-nowrap shrink-0">
                            Độ mờ
                          </span>
                          <input
                            type="range"
                            min={15}
                            max={100}
                            step={5}
                            value={effectOpacity}
                            onChange={(e) => onChangeEffectOpacity?.(Number(e.target.value))}
                            aria-label="Độ mờ hiệu ứng nền"
                            className="h-1.5 w-24 sm:w-32 cursor-pointer"
                            style={{ accentColor: '#A855F7' }}
                          />
                          <span className="font-mono text-[10px] tabular-nums text-slate-200 w-8 shrink-0">
                            {effectOpacity}%
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowAddEffectForm((prev) => !prev)}
                          className="inline-flex items-center gap-1 rounded-md bg-white/10 px-2 py-1 text-[10px] font-semibold text-white hover:bg-white/15 transition whitespace-nowrap shrink-0"
                        >
                          <Plus size={12} />
                          <span>Thêm video</span>
                        </button>
                      </div>

                      {/* Inline add custom short transparent video / GIF */}
                      {showAddEffectForm && (
                        <div className="flex flex-col gap-2 rounded-lg bg-[#0B0D10]/90 p-2.5 ring-1 ring-white/15 shrink-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <input
                              type="text"
                              value={newEffectName}
                              onChange={(e) => setNewEffectName(e.target.value)}
                              placeholder="Tên hiệu ứng (vd: Bướm bay)"
                              className="min-w-[120px] flex-1 rounded-md bg-black/60 px-2 py-1 text-[11px] text-white placeholder:text-slate-500 ring-1 ring-white/15 focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => effectFileInputRef.current?.click()}
                              className="inline-flex items-center gap-1 rounded-md bg-purple-500/20 px-2.5 py-1 text-[10px] font-semibold text-purple-200 ring-1 ring-purple-400/35 hover:bg-purple-500/30 whitespace-nowrap shrink-0"
                            >
                              <Upload size={11} />
                              <span>Chọn file (.webm / .mp4 / .gif)</span>
                            </button>
                            <input
                              ref={effectFileInputRef}
                              type="file"
                              accept="video/webm,video/mp4,image/gif,image/webp,image/png"
                              className="hidden"
                              onChange={(e) => {
                                handleUploadEffectFile(e.target.files?.[0]);
                                e.target.value = '';
                              }}
                            />
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <input
                              type="url"
                              value={newEffectUrl}
                              onChange={(e) => setNewEffectUrl(e.target.value)}
                              placeholder="Hoặc dán link trực tiếp (.webm / .mp4 / .gif)..."
                              className="min-w-[160px] flex-1 rounded-md bg-black/60 px-2 py-1 text-[11px] text-white placeholder:text-slate-500 ring-1 ring-white/15 focus:outline-none"
                            />
                            <select
                              value={newEffectKind}
                              onChange={(e) => setNewEffectKind(e.target.value as 'video' | 'image')}
                              aria-label="Loại hiệu ứng"
                              className="rounded-md bg-black/60 px-2 py-1 text-[10px] text-slate-200 ring-1 ring-white/15 focus:outline-none"
                            >
                              <option value="video">Video ngắn</option>
                              <option value="image">Ảnh động GIF</option>
                            </select>
                            <select
                              value={newEffectBlend}
                              onChange={(e) => setNewEffectBlend(e.target.value as EffectBlendMode)}
                              aria-label="Chế độ hòa trộn"
                              className="rounded-md bg-black/60 px-2 py-1 text-[10px] text-slate-200 ring-1 ring-white/15 focus:outline-none"
                            >
                              <option value="screen">Tách nền đen (Screen)</option>
                              <option value="normal">Trong suốt sẵn (Alpha)</option>
                            </select>
                            <button
                              type="button"
                              onClick={handleSaveEffectUrl}
                              disabled={!newEffectUrl.trim()}
                              className="rounded-md bg-purple-600 px-2.5 py-1 text-[10px] font-semibold text-white hover:bg-purple-500 disabled:opacity-40 whitespace-nowrap shrink-0"
                            >
                              Lưu
                            </button>
                            <button
                              type="button"
                              onClick={() => setShowAddEffectForm(false)}
                              className="rounded-md px-2 py-1 text-[10px] text-slate-400 hover:bg-white/10 hover:text-white whitespace-nowrap shrink-0"
                            >
                              Hủy
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Live miniature transparent effect cards */}
                      <div className="flex-1 overflow-y-auto pr-1">
                        <div
                          className={`grid grid-cols-2 ${
                            compact ? 'sm:grid-cols-2' : 'sm:grid-cols-3'
                          } gap-2 pb-1`}
                        >
                          {effects.map((fx) => {
                            const selected = fx.id === activeEffectId;
                            return (
                              <div
                                key={fx.id}
                                role="button"
                                tabIndex={0}
                                onClick={() => onSelectEffect?.(fx.id)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault();
                                    onSelectEffect?.(fx.id);
                                  }
                                }}
                                style={
                                  selected
                                    ? { boxShadow: `0 0 0 2px ${fx.accentColor}` }
                                    : undefined
                                }
                                className="group relative aspect-video overflow-hidden rounded-lg bg-gradient-to-br from-[#141720] via-[#0D1017] to-[#1A1523] ring-1 ring-white/10 cursor-pointer transition hover:brightness-110 focus:outline-none"
                              >
                                {fx.kind === 'builtin' && fx.builtinId === 'none' ? (
                                  <div className="flex h-full w-full items-center justify-center">
                                    <Ban size={20} className="text-slate-500" />
                                  </div>
                                ) : (
                                  <KaraokeEffectOverlay
                                    effect={fx}
                                    opacity={100}
                                    isPlaying
                                    isThumb
                                  />
                                )}

                                <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/45 to-transparent px-2 pb-1.5 pt-4">
                                  <div className="truncate text-[10px] sm:text-[11px] font-semibold text-white leading-tight">
                                    {fx.name}
                                  </div>
                                </div>

                                {fx.isCustom && onDeleteCustomEffect && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onDeleteCustomEffect(fx.id);
                                    }}
                                    title="Xóa hiệu ứng này"
                                    aria-label={`Xóa ${fx.name}`}
                                    className="absolute right-1.5 top-1.5 rounded bg-black/65 p-1 text-slate-300 opacity-0 group-hover:opacity-100 hover:bg-rose-500/80 hover:text-white transition"
                                  >
                                    <Trash2 size={10} />
                                  </button>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-1 min-h-0 flex-col gap-2">
                      {pickerSource === 'YOUTUBE' && (liveYtLoading || liveYtError) && (
                        <div className="flex items-center justify-between gap-2 px-1 text-[10px] shrink-0">
                          {liveYtLoading ? (
                            <span className="inline-flex items-center gap-1.5 text-slate-300">
                              <Loader2 size={11} className="animate-spin text-red-400" />
                              <span>Đang tìm bài hát trên YouTube...</span>
                            </span>
                          ) : (
                            <span className="text-amber-300/90 truncate">{liveYtError}</span>
                          )}
                        </div>
                      )}
                      <div className="flex-1 overflow-y-auto pr-1">
                      {(() => {
                        const activeList =
                          pickerSource === 'YOUTUBE' && liveYtResults.length > 0
                            ? liveYtResults
                            : displayedSongs;
                        if (activeList.length === 0) {
                          return (
                            <div className="flex h-full flex-col items-center justify-center gap-1 text-center text-xs text-slate-400">
                              <span>
                                {pickerSource === 'SOUNDCLOUD'
                                  ? 'Chưa có bài nhạc SoundCloud nào.'
                                  : pickerSource === 'YOUTUBE' && liveYtLoading
                                  ? 'Đang tải kết quả từ YouTube...'
                                  : 'Không tìm thấy bài hát khớp với từ khóa.'}
                              </span>
                              <span className="text-[10px] text-slate-500">
                                {pickerSource === 'SOUNDCLOUD'
                                  ? 'Thêm link bài hát SoundCloud trong mục Kho video.'
                                  : pickerSource === 'YOUTUBE'
                                  ? 'Gõ tên bài hát hoặc ca sĩ vào ô tìm kiếm phía trên để tìm trực tiếp trên YouTube.'
                                  : 'Bấm X lần 2 trên ô tìm kiếm để tìm cả nhạc ca sĩ / album.'}
                              </span>
                            </div>
                          );
                        }
                        return null;
                      })()}
                      {pickerSource !== 'YOUTUBE' && displayedSongs.length === 0 ? null : pickerSource === 'SOUNDCLOUD' ? (
                        <div className="divide-y divide-white/8 pb-1">
                          {displayedSongs.map((song) => {
                            const isQueued = queueIdSet.has(song.id);
                            const isCurrent = currentSong?.id === song.id;
                            return (
                              <button
                                key={song.id}
                                type="button"
                                onClick={() => onAddToQueue(song)}
                                title="Chạm để thêm vào bài phát tiếp theo"
                                style={
                                  isCurrent
                                    ? { backgroundColor: `${settings.accentColor}1A` }
                                    : isQueued
                                    ? { boxShadow: 'inset 2px 0 0 rgba(16,185,129,0.7)' }
                                    : undefined
                                }
                                className="flex w-full items-center justify-between gap-2 py-1.5 px-1.5 text-left rounded hover:bg-white/5 transition group"
                              >
                                <div className="flex min-w-0 flex-1 items-center gap-2.5">
                                  <SongMiniThumb
                                    song={song}
                                    wallpaperId={settings.wallpaperId}
                                    customWallpaperUrl={settings.customWallpaperUrl}
                                    className="w-12"
                                  />
                                  <div className="min-w-0 flex-1">
                                    <div className="truncate text-[11px] font-medium text-white group-hover:underline leading-tight">
                                      {song.title}
                                    </div>
                                    <div className="truncate text-[9px] text-slate-400 leading-tight mt-0.5">
                                      {song.singer}
                                    </div>
                                  </div>
                                </div>

                                <span className="font-mono text-[10px] tabular-nums text-slate-400 shrink-0 pl-2">
                                  {formatDuration(song.durationSec)}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <div className={`grid grid-cols-2 ${compact ? 'sm:grid-cols-2' : 'sm:grid-cols-3'} gap-2 pb-1`}>
                          {(pickerSource === 'YOUTUBE' && liveYtResults.length > 0
                            ? liveYtResults
                            : displayedSongs
                          ).map((song) => (
                            <SongCardThumb
                              key={song.id}
                              compact
                              song={song}
                              wallpaperId={settings.wallpaperId}
                              customWallpaperUrl={settings.customWallpaperUrl}
                              accentColor={settings.accentColor}
                              isQueued={queueIdSet.has(song.id)}
                              isCurrent={currentSong?.id === song.id}
                              onAddToQueue={onAddToQueue}
                              onPlayNow={onPlaySong}
                            />
                          ))}
                        </div>
                      )}
                      </div>
                    </div>
                  )}
                </div>

                {/* TIER 3: Bottom row 4 clean buttons (no subtitle, no count): KARAOKE, YOUTUBE, SOUNDCLOUD, HIỆU ỨNG */}
                <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setPickerSource((prev) => (prev === 'SERVER' ? null : 'SERVER'));
                    }}
                    style={
                      pickerSource === 'SERVER'
                        ? {
                            boxShadow: `0 0 0 2px ${settings.accentColor}`,
                            backgroundColor: '#2B2014',
                          }
                        : { backgroundColor: '#1E1A16' }
                    }
                    className="flex items-center justify-center gap-1.5 rounded-xl px-2 py-2.5 ring-1 ring-white/10 hover:brightness-110 transition focus:outline-none min-w-0"
                  >
                    <HardDrive
                      size={compact ? 14 : 16}
                      style={{ color: settings.accentColor }}
                      className="shrink-0"
                    />
                    <span className="truncate font-display text-[10px] sm:text-xs font-bold tracking-tight text-white">
                      KARAOKE
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setPickerSource((prev) => (prev === 'YOUTUBE' ? null : 'YOUTUBE'));
                    }}
                    style={
                      pickerSource === 'YOUTUBE'
                        ? {
                            boxShadow: '0 0 0 2px #EF4444',
                            backgroundColor: '#2E1618',
                          }
                        : { backgroundColor: '#241416' }
                    }
                    className="flex items-center justify-center gap-1.5 rounded-xl px-2 py-2.5 ring-1 ring-white/10 hover:brightness-110 transition focus:outline-none min-w-0"
                  >
                    <Youtube
                      size={compact ? 14 : 16}
                      className="shrink-0 text-red-400"
                    />
                    <span className="truncate font-display text-[10px] sm:text-xs font-bold tracking-tight text-white">
                      YOUTUBE
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setPickerSource((prev) => (prev === 'SOUNDCLOUD' ? null : 'SOUNDCLOUD'));
                    }}
                    style={
                      pickerSource === 'SOUNDCLOUD'
                        ? {
                            boxShadow: '0 0 0 2px #F97316',
                            backgroundColor: '#2D1A10',
                          }
                        : { backgroundColor: '#231710' }
                    }
                    className="flex items-center justify-center gap-1.5 rounded-xl px-2 py-2.5 ring-1 ring-white/10 hover:brightness-110 transition focus:outline-none min-w-0"
                  >
                    <Cloud
                      size={compact ? 14 : 16}
                      className="shrink-0 text-orange-400"
                    />
                    <span className="truncate font-display text-[10px] sm:text-xs font-bold tracking-tight text-white">
                      SOUNDCLOUD
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setPickerSource((prev) => (prev === 'EFFECTS' ? null : 'EFFECTS'));
                    }}
                    style={
                      pickerSource === 'EFFECTS'
                        ? {
                            boxShadow: '0 0 0 2px #A855F7',
                            backgroundColor: '#241633',
                          }
                        : { backgroundColor: '#1B1424' }
                    }
                    className="flex items-center justify-center gap-1.5 rounded-xl px-2 py-2.5 ring-1 ring-white/10 hover:brightness-110 transition focus:outline-none min-w-0"
                  >
                    <Sparkles
                      size={compact ? 14 : 16}
                      className="shrink-0 text-purple-400"
                    />
                    <span className="truncate font-display text-[10px] sm:text-xs font-bold tracking-tight text-white">
                      HIỆU ỨNG
                    </span>
                  </button>
                </div>
              </div>

              {/* RIGHT SIDE: Clean Live TV Viewport + Seek Bar + Next-Up Queue */}
              {!compact && (
                <div className="flex min-w-0 min-h-0 flex-col justify-between gap-2 rounded-xl bg-black/55 p-2.5 sm:p-3 ring-1 ring-white/10 backdrop-blur-sm">
                  {/* 16:9 Live TV Viewport (plays live YouTube / Server video / animated karaoke stage just like on TV; tap to expand full 16:9) */}
                  <div className="group relative aspect-video shrink-0 overflow-hidden rounded-lg bg-[#07080B] ring-1 ring-white/10">
                    {!currentSong ? (
                      <div className="flex h-full w-full items-center justify-center text-[11px] text-slate-400">
                        Chưa chọn bài hát
                      </div>
                    ) : currentSong.sourceType === 'YOUTUBE' ? (
                      isPlaying ? (
                        <iframe
                          ref={ytFrameRef}
                          key={`mini-${currentSong.youtubeId}-${youtubeSeekStart}-${replayToken}`}
                          onLoad={(e) => {
                            disableYoutubeCaptions(e.currentTarget);
                            setTimeout(() => disableYoutubeCaptions(ytFrameRef.current), 800);
                          }}
                          className="h-full w-full pointer-events-none"
                          src={`https://www.youtube-nocookie.com/embed/${
                            currentSong.youtubeId || 'Zzn9-ATB9aU'
                          }?autoplay=1&start=${youtubeSeekStart}&controls=0&rel=0&modestbranding=1&cc_load_policy=0&iv_load_policy=3&fs=0&disablekb=1&enablejsapi=1&playsinline=1`}
                          title={currentSong.title}
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        />
                      ) : (
                        <img
                          src={
                            (!ytThumbErr && currentSong.youtubeId.trim()
                              ? `https://i.ytimg.com/vi/${currentSong.youtubeId.trim()}/hqdefault.jpg`
                              : activeWallpaper ?? WALLPAPER_PRESETS[0].url) ?? undefined
                          }
                          alt={currentSong.title}
                          referrerPolicy="no-referrer"
                          onError={() => setYtThumbErr(true)}
                          className="h-full w-full object-cover pointer-events-none"
                        />
                      )
                    ) : currentSong.mediaUrl.trim() ? (
                      <video
                        ref={videoRef}
                        key={`mini-vid-${currentSong.mediaUrl}`}
                        src={currentSong.mediaUrl}
                        autoPlay={isPlaying}
                        playsInline
                        onLoadedMetadata={(e) => {
                          if (pendingVideoTimeRef.current !== null) {
                            e.currentTarget.currentTime = pendingVideoTimeRef.current;
                            pendingVideoTimeRef.current = null;
                          }
                          e.currentTarget.volume = Math.max(0, Math.min(1, volume / 100));
                        }}
                        onTimeUpdate={(e) => setElapsed(e.currentTarget.currentTime)}
                        className="h-full w-full bg-black object-cover pointer-events-none"
                      />
                    ) : (
                      <div className="relative flex h-full w-full flex-col justify-between overflow-hidden p-3">
                        {activeWallpaper && !wallpaperErr && (
                          <img
                            src={activeWallpaper}
                            alt=""
                            referrerPolicy="no-referrer"
                            onError={() => setWallpaperErr(true)}
                            className={`absolute inset-0 h-full w-full object-cover opacity-40 transition-transform duration-1000 ${
                              isPlaying ? 'scale-105' : 'scale-100'
                            }`}
                          />
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/55 to-black/70" />
                        <div className="relative h-1" />
                        <div className="relative my-auto flex flex-col items-center justify-center gap-1 text-center px-1">
                          {(currentSong.lyricsSample && currentSong.lyricsSample.length > 0
                            ? currentSong.lyricsSample
                            : [
                                'Đang phát luồng video từ Server nội bộ',
                                'Hỗ trợ tách lời 2 kênh âm thanh (Dual-Track)',
                                'Tự động chuyển bài tiếp theo',
                              ]
                          )
                            .slice(Math.max(0, activeLyricIndex - 1), Math.max(3, activeLyricIndex + 2))
                            .map((line, i) => {
                              const actualIdx = Math.max(0, activeLyricIndex - 1) + i;
                              const active = actualIdx === activeLyricIndex;
                              return (
                                <div
                                  key={actualIdx}
                                  style={{
                                    color: active
                                      ? settings.accentColor
                                      : 'rgba(226,232,240,0.45)',
                                  }}
                                  className={`line-clamp-1 font-display transition-colors duration-200 ${
                                    active
                                      ? 'text-[13px] font-bold tracking-tight'
                                      : 'text-[10px] font-medium'
                                  }`}
                                >
                                  {line}
                                </div>
                              );
                            })}
                        </div>
                        <div className="relative h-0.5 w-full overflow-hidden rounded-full bg-white/15">
                          <div
                            className="h-full transition-all duration-300"
                            style={{
                              width: `${Math.min(
                                100,
                                (elapsed / Math.max(1, currentSong.durationSec)) * 100
                              )}%`,
                              backgroundColor: settings.accentColor,
                            }}
                          />
                        </div>
                      </div>
                    )}

                    {/* Transparent animated background effect overlay (mini preview) */}
                    {currentSong && (
                      <KaraokeEffectOverlay
                        effect={activeEffect}
                        opacity={effectOpacity}
                        isPlaying={isPlaying}
                        className="z-[5]"
                      />
                    )}

                    {/* Transparent tap-to-expand overlay covering the mini 16:9 viewport */}
                    <button
                      type="button"
                      onClick={() => switchScreenWithSync('player')}
                      aria-label="Phóng to khung hình 16:9"
                      className="absolute inset-0 z-10 bg-transparent focus:outline-none cursor-pointer"
                    />

                    {/* Transient centered OSD popup shown ONLY after toggling Beat T1 / Lời T2 */}
                    {vocalOsdText && (
                      <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
                        <div
                          className="rounded-lg bg-black/80 px-4 py-1.5 font-display text-sm sm:text-base font-bold tracking-[0.2em] ring-1 ring-white/20 backdrop-blur-sm shadow-xl"
                          style={{
                            color: vocalOsdText === 'KARAOKE' ? settings.accentColor : '#FFFFFF',
                          }}
                        >
                          {vocalOsdText}
                        </div>
                      </div>
                    )}

                    {/* Transient Volume OSD slider shown ONLY after tapping Giảm / Tăng */}
                    {showVolumeOsd && (
                      <div className="pointer-events-none absolute inset-x-4 bottom-3 z-20 flex justify-center">
                        <div className="flex w-full max-w-[230px] items-center gap-2.5 rounded-lg bg-[#0B0D10]/85 px-3 py-2 ring-1 ring-white/20 backdrop-blur-sm shadow-xl">
                          {volume <= 0 ? (
                            <VolumeX size={14} className="shrink-0 text-slate-300" />
                          ) : volume < 50 ? (
                            <Volume1 size={14} className="shrink-0 text-white" />
                          ) : (
                            <Volume2 size={14} className="shrink-0 text-white" />
                          )}
                          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/20">
                            <div
                              className="h-full rounded-full transition-all duration-150"
                              style={{
                                width: `${Math.max(0, Math.min(100, volume))}%`,
                                backgroundColor: settings.accentColor,
                              }}
                            />
                          </div>
                          <span className="font-mono text-[11px] font-semibold tabular-nums text-white w-8 text-right shrink-0">
                            {volume}%
                          </span>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Clean Seek Slider only (title/singer & 6-button bar hidden per user markup) */}
                  <div className="flex items-center gap-2 shrink-0 rounded-lg bg-[#0B0D10]/85 px-2.5 py-2 ring-1 ring-white/10">
                    <span className="font-mono text-[10px] tabular-nums text-slate-300 w-9 shrink-0">
                      {formatDuration(Math.min(elapsed, currentSong?.durationSec ?? 0))}
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={Math.max(1, currentSong?.durationSec ?? 240)}
                      value={Math.min(elapsed, currentSong?.durationSec ?? 240)}
                      disabled={!currentSong}
                      onChange={(e) => handleSeek(Number(e.target.value))}
                      aria-label="Thanh trượt tua nhanh chậm"
                      title="Kéo để tua nhanh hoặc chậm"
                      className="h-1.5 flex-1 cursor-pointer disabled:opacity-40"
                      style={{ accentColor: settings.accentColor }}
                    />
                    <span className="font-mono text-[10px] tabular-nums text-slate-300 w-9 text-right shrink-0">
                      {formatDuration(currentSong?.durationSec ?? 0)}
                    </span>
                  </div>

                  {/* EXACT 6 CONTROL BUTTONS LEFT TO RIGHT:
                      1. Phát/Dừng (1 button) | 2. Qua bài | 3. Phát lại | 4. Lời (Track 1/2) | 5. Giảm | 6. Tăng */}
                  <div className="grid grid-cols-6 gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={onTogglePlay}
                      style={{ backgroundColor: settings.accentColor }}
                      title="1. Phát / Dừng"
                      className="flex flex-col items-center justify-center gap-0.5 rounded-lg py-2 px-1 text-[10px] font-semibold text-white hover:opacity-95 active:scale-95 transition whitespace-nowrap"
                    >
                      {isPlaying ? <Pause size={14} /> : <Play size={14} />}
                      <span>{isPlaying ? 'Dừng' : 'Phát'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={onNextSong}
                      title="2. Qua bài"
                      className="flex flex-col items-center justify-center gap-0.5 rounded-lg bg-[#0B0D10]/90 py-2 px-1 text-[10px] text-slate-200 ring-1 ring-white/10 hover:bg-white/10 hover:text-white active:scale-95 transition whitespace-nowrap"
                    >
                      <SkipForward size={14} />
                      <span>Qua bài</span>
                    </button>

                    <button
                      type="button"
                      onClick={onReplay}
                      title="3. Phát lại từ đầu"
                      className="flex flex-col items-center justify-center gap-0.5 rounded-lg bg-[#0B0D10]/90 py-2 px-1 text-[10px] text-slate-200 ring-1 ring-white/10 hover:bg-white/10 hover:text-white active:scale-95 transition whitespace-nowrap"
                    >
                      <RotateCcw size={14} />
                      <span>Phát lại</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleToggleVocalWithOsd}
                      disabled={currentSong?.sourceType !== 'SERVER'}
                      title={
                        currentSong?.sourceType === 'SERVER'
                          ? '4. Chuyển Track 1 (Beat) / Track 2 (Có lời)'
                          : 'Chỉ dùng khi phát bài trong mục KARAOKE (Server)'
                      }
                      className={`flex flex-col items-center justify-center gap-0.5 rounded-lg py-2 px-1 text-[10px] ring-1 ring-white/10 active:scale-95 transition whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed ${
                        currentSong?.sourceType === 'SERVER' && vocalOn
                          ? 'bg-white/15 text-white font-semibold'
                          : 'bg-[#0B0D10]/90 text-slate-200 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      {vocalOn && currentSong?.sourceType === 'SERVER' ? (
                        <Mic size={14} />
                      ) : (
                        <MicOff size={14} />
                      )}
                      <span>
                        {currentSong?.sourceType === 'SERVER'
                          ? vocalOn
                            ? 'Lời T2'
                            : 'Beat T1'
                          : 'Lời'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={handleVolumeDownWithOsd}
                      title="5. Giảm âm lượng"
                      className="flex flex-col items-center justify-center gap-0.5 rounded-lg bg-[#0B0D10]/90 py-2 px-1 text-[10px] text-slate-200 ring-1 ring-white/10 hover:bg-white/10 hover:text-white active:scale-95 transition whitespace-nowrap"
                    >
                      <Volume1 size={14} />
                      <span>Giảm</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleVolumeUpWithOsd}
                      title="6. Tăng âm lượng"
                      className="flex flex-col items-center justify-center gap-0.5 rounded-lg bg-[#0B0D10]/90 py-2 px-1 text-[10px] text-slate-200 ring-1 ring-white/10 hover:bg-white/10 hover:text-white active:scale-95 transition whitespace-nowrap"
                    >
                      <Volume2 size={14} />
                      <span>Tăng</span>
                    </button>
                  </div>

                  {/* ALWAYS-VISIBLE NEXT-UP QUEUE BOX */}
                  <div className="flex flex-1 min-h-0 flex-col rounded-lg bg-[#0B0D10]/85 p-2.5 ring-1 ring-white/10 overflow-hidden">
                    <div className="mb-1 flex items-center border-b border-white/10 pb-1 text-[11px]">
                      <span className="font-display font-semibold text-white truncate">
                        Bài phát tiếp theo ({queue.length})
                      </span>
                    </div>

                    {queue.length === 0 ? (
                      <div className="flex flex-1 items-center justify-center text-center text-[10px] text-slate-400 px-2">
                        Chưa có bài chờ. Chạm vào thẻ bài hát bên trái để thêm bài.
                      </div>
                    ) : (
                      <div className="flex-1 overflow-y-auto pr-0.5 divide-y divide-white/8">
                        {queue.map((song, idx) => (
                          <div
                            key={song.id}
                            className="flex items-center justify-between gap-2 py-1.5 px-1 text-xs hover:bg-white/5 rounded transition"
                          >
                            <button
                              type="button"
                              onClick={() => onPlaySong(song)}
                              className="flex min-w-0 flex-1 items-center gap-2 text-left group"
                            >
                              <SongMiniThumb
                                song={song}
                                wallpaperId={settings.wallpaperId}
                                customWallpaperUrl={settings.customWallpaperUrl}
                                className="w-12"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="truncate text-[11px] font-medium text-white group-hover:underline leading-tight">
                                  {song.title}
                                </div>
                                <div className="truncate text-[9px] text-slate-400 leading-tight mt-0.5">
                                  {song.singer}
                                </div>
                              </div>
                            </button>

                            <div className="flex items-center gap-1 shrink-0">
                              {idx > 0 && (
                                <button
                                  type="button"
                                  onClick={() => onPrioritizeQueue(song.id)}
                                  title="Ưu tiên lên đầu"
                                  className="rounded-md bg-white/8 px-2 py-1 text-[10px] font-medium text-slate-200 ring-1 ring-white/10 hover:bg-white/15 hover:text-white transition whitespace-nowrap"
                                >
                                  Ưu tiên
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => onRemoveQueue(song.id)}
                                title="Xóa khỏi danh sách phát tiếp theo"
                                className="rounded-md bg-rose-500/12 px-2 py-1 text-[10px] font-medium text-rose-300 ring-1 ring-rose-500/25 hover:bg-rose-500/25 hover:text-rose-200 transition whitespace-nowrap"
                              >
                                Xóa
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* MODE 3: DUAL-SOURCE PLAYER DEMO */}
          {screenMode === 'player' && (
            <div className="relative flex h-full w-full flex-col bg-[#07080B]">
              {!currentSong ? (
                <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
                  <div className="text-sm font-medium text-slate-200">
                    Chưa có bài hát nào được chọn để phát thử.
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (songs[0]) onPlaySong(songs[0]);
                    }}
                    style={{ backgroundColor: settings.accentColor }}
                    className="rounded-lg px-4 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0"
                  >
                    Phát bài mẫu đầu tiên
                  </button>
                </div>
              ) : currentSong.sourceType === 'YOUTUBE' ? (
                <div className="group relative flex-1 bg-black overflow-hidden">
                  {isPlaying ? (
                    <iframe
                      ref={ytFrameRef}
                      key={`full-${currentSong.youtubeId}-${youtubeSeekStart}-${replayToken}`}
                      onLoad={(e) => {
                        disableYoutubeCaptions(e.currentTarget);
                        setTimeout(() => disableYoutubeCaptions(ytFrameRef.current), 800);
                      }}
                      className="h-full w-full pointer-events-none"
                      src={`https://www.youtube-nocookie.com/embed/${
                        currentSong.youtubeId || 'Zzn9-ATB9aU'
                      }?autoplay=1&start=${youtubeSeekStart}&controls=0&rel=0&modestbranding=1&cc_load_policy=0&iv_load_policy=3&fs=0&disablekb=1&enablejsapi=1&playsinline=1`}
                      title={currentSong.title}
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  ) : (
                    <img
                      src={
                        (!ytThumbErr && currentSong.youtubeId.trim()
                          ? `https://i.ytimg.com/vi/${currentSong.youtubeId.trim()}/hqdefault.jpg`
                          : activeWallpaper ?? WALLPAPER_PRESETS[0].url) ?? undefined
                      }
                      alt={currentSong.title}
                      referrerPolicy="no-referrer"
                      onError={() => setYtThumbErr(true)}
                      className="h-full w-full object-contain bg-black pointer-events-none"
                    />
                  )}
                  <KaraokeEffectOverlay
                    effect={activeEffect}
                    opacity={effectOpacity}
                    isPlaying={isPlaying}
                    className="z-[5]"
                  />
                  <button
                    type="button"
                    onClick={() => switchScreenWithSync('home')}
                    aria-label="Thu nhỏ khung hình"
                    className="absolute inset-0 z-10 bg-transparent focus:outline-none cursor-pointer"
                  />
                </div>
              ) : currentSong.mediaUrl.trim() ? (
                <div className="group relative flex-1 bg-black">
                  <video
                    ref={videoRef}
                    key={`full-vid-${currentSong.mediaUrl}`}
                    src={currentSong.mediaUrl}
                    autoPlay={isPlaying}
                    playsInline
                    onLoadedMetadata={(e) => {
                      if (pendingVideoTimeRef.current !== null) {
                        e.currentTarget.currentTime = pendingVideoTimeRef.current;
                        pendingVideoTimeRef.current = null;
                      }
                      e.currentTarget.volume = Math.max(0, Math.min(1, volume / 100));
                    }}
                    onTimeUpdate={(e) => setElapsed(e.currentTarget.currentTime)}
                    className="h-full w-full bg-black object-contain"
                  />
                  <KaraokeEffectOverlay
                    effect={activeEffect}
                    opacity={effectOpacity}
                    isPlaying={isPlaying}
                    className="z-[5]"
                  />
                  <button
                    type="button"
                    onClick={() => switchScreenWithSync('home')}
                    aria-label="Thu nhỏ khung hình"
                    className="absolute inset-0 z-10 bg-transparent focus:outline-none cursor-pointer"
                  />
                </div>
              ) : (
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => switchScreenWithSync('home')}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      switchScreenWithSync('home');
                    }
                  }}
                  className="group relative flex flex-1 flex-col justify-between overflow-hidden p-5 sm:p-8 cursor-pointer focus:outline-none"
                >
                  {activeWallpaper && !wallpaperErr && (
                    <img
                      src={activeWallpaper}
                      alt=""
                      referrerPolicy="no-referrer"
                      onError={() => setWallpaperErr(true)}
                      className="absolute inset-0 h-full w-full object-cover opacity-35"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/55 to-black/75" />

                  <div className="relative h-1" />

                  <div className="relative my-auto flex flex-col items-center justify-center gap-2.5 text-center px-4">
                    {(currentSong.lyricsSample && currentSong.lyricsSample.length > 0
                      ? currentSong.lyricsSample
                      : [
                          'Đang phát luồng video demo từ Server nội bộ',
                          'Hỗ trợ tách lời bằng 2 kênh âm thanh (Dual-Track / L-R)',
                          'Không quảng cáo và tự động chuyển bài tiếp theo',
                        ]
                    ).map((line, idx) => {
                      const active = idx === activeLyricIndex;
                      return (
                        <div
                          key={idx}
                          style={{
                            color: active
                              ? settings.accentColor
                              : 'rgba(226,232,240,0.45)',
                          }}
                          className={`font-display transition-colors duration-200 ${
                            active
                              ? 'text-lg sm:text-2xl font-bold tracking-tight'
                              : 'text-sm sm:text-base font-medium'
                          }`}
                        >
                          {line}
                        </div>
                      );
                    })}
                  </div>

                  <div className="relative h-1" />

                  <KaraokeEffectOverlay
                    effect={activeEffect}
                    opacity={effectOpacity}
                    isPlaying={isPlaying}
                    className="z-[5]"
                  />
                </div>
              )}

              {/* Clean minimal bottom bar inside Player Mode (title/singer & 6-button bar hidden per user markup) */}
              <div className="flex items-center gap-3 border-t border-white/10 bg-[#0A0D12] px-3 sm:px-4 py-2 text-xs">
                {currentSong && (
                  <div className="flex flex-1 items-center gap-2.5 min-w-0">
                    <span className="font-mono text-[10px] tabular-nums text-slate-300 w-9 shrink-0">
                      {formatDuration(Math.min(elapsed, currentSong.durationSec))}
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={Math.max(1, currentSong.durationSec)}
                      value={Math.min(elapsed, currentSong.durationSec)}
                      onChange={(e) => handleSeek(Number(e.target.value))}
                      aria-label="Thanh trượt tua nhanh chậm"
                      className="h-1.5 flex-1 cursor-pointer"
                      style={{ accentColor: settings.accentColor }}
                    />
                    <span className="font-mono text-[10px] tabular-nums text-slate-300 w-9 text-right shrink-0">
                      {formatDuration(currentSong.durationSec)}
                    </span>
                  </div>
                )}

                <div className="flex items-center gap-2 shrink-0 ml-auto">
                  {currentSong?.sourceType === 'SERVER' && (
                    <div className="flex items-center rounded-md bg-white/5 text-slate-200">
                      <button
                        type="button"
                        onClick={() => setToneShift((t) => Math.max(-4, t - 1))}
                        className="px-2 py-1 hover:bg-white/10 rounded-l-md"
                        aria-label="Hạ tone"
                      >
                        <ChevronLeft size={13} />
                      </button>
                      <span className="px-1.5 font-mono text-[11px] tabular-nums">
                        {toneShift === 0 ? '0' : toneShift > 0 ? `+${toneShift}` : toneShift}
                      </span>
                      <button
                        type="button"
                        onClick={() => setToneShift((t) => Math.min(4, t + 1))}
                        className="px-2 py-1 hover:bg-white/10 rounded-r-md"
                        aria-label="Tăng tone"
                      >
                        <ChevronRight size={13} />
                      </button>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => switchScreenWithSync('home')}
                    className="flex items-center gap-1 rounded-md px-2.5 py-1 text-slate-300 hover:bg-white/10 hover:text-white whitespace-nowrap shrink-0"
                  >
                    <ChevronLeft size={14} />
                    <span>Hàng đợi</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Screen mode switcher bar beneath the TV bezel */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1 rounded-lg bg-[#13161B] p-1 ring-1 ring-white/8">
          {(
            [
              { id: 'boot', label: 'Launcher Boot' },
              { id: 'home', label: 'Trong ứng dụng' },
              { id: 'player', label: 'Trình phát 2 nguồn' },
            ] as { id: TVScreenMode; label: string }[]
          ).map((mode) => (
            <button
              key={mode.id}
              type="button"
              onClick={() => onChangeScreenMode(mode.id)}
              style={
                screenMode === mode.id
                  ? { backgroundColor: settings.accentColor, color: '#FFFFFF' }
                  : undefined
              }
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                screenMode === mode.id
                  ? ''
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {mode.label}
            </button>
          ))}
        </div>

        <div className="text-xs text-slate-400 tabular-nums">
          {screenMode === 'boot'
            ? 'Màn hình khởi động · 1 Icon Karaoke'
            : screenMode === 'home'
            ? `Chờ phát: ${queue.length} bài`
            : 'Đang phát video 16:9'}
        </div>
      </div>
    </div>
  );
}
