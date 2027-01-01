import {
  Cable,
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
  Loader2,
  Mic,
  MicOff,
  Music2,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Search,
  Settings,
  SkipForward,
  SlidersHorizontal,
  Trash2,
  Tv,
  Upload,
  Volume1,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getAppStrings } from '../utils/i18n';
import {
  formatDuration,
  searchSongsSmart,
  WALLPAPER_PRESETS,
} from '../data/defaults';
import type {
  AppIconConfig,
  CustomStageMedia,
  DemoSettings,
  DemoSong,
  EffectBlendMode,
  InAppGeneralSettings,
  KaraokeEffectItem,
  TvBannerItem,
  TVScreenMode,
} from '../types';
import { SquareAppIcon } from './AppIconPreview';
import { CleanSoundCloudStage } from './CleanSoundCloudStage';
import { KboxActivationGate } from './KboxActivationGate';
import { ScoreStageOverlay } from './ScoreStageOverlay';
import {
  IN_APP_SETTINGS_KEY,
  InAppSettingsOverlay,
  loadInAppGeneralSettings,
} from './InAppSettingsOverlay';
import { KaraokeEffectOverlay } from './KaraokeEffectOverlay';
import {
  ANDROID_LAUNCHER_APPS,
  formatLauncherDate,
  getEffectiveLauncherDate,
  LAUNCHER_DATETIME_KEY,
  LauncherAppDrawerOverlay,
  type LauncherDateTimeConfig,
  LauncherDateTimeOverlay,
  LauncherNetworkOverlay,
  loadLauncherDateTime,
  SixDashIcon,
} from './LauncherOverlays';
import { SongCardThumb, SongMiniThumb } from './SongCardThumb';
import { VirtualKeyboardDock } from './VirtualKeyboardDock';
import {
  loadYoutubePlayerConfig,
  saveYoutubePlayerConfig,
  YT_PLAYER_CONFIG_EVENT,
  type YoutubePlayerModeConfig,
} from './YoutubePlayerModeCard';
import {
  loadVideoPosterUrl,
  VIDEO_POSTER_EVENT,
} from '../utils/videoPosterStore';
import {
  autoCorrectQuery,
  buildSearchSuggestions,
  cleanSongTitle,
  detectSearchLang,
  scoreSongMatch,
  type SearchSuggestionItem,
} from '../utils/smartSearch';

const EFFECT_AUTO_OFF_SECONDS = 5;
const SOUNDCLOUD_URL_RE = /^https?:\/\/(?:www\.|m\.|on\.)?soundcloud\.com\/.+/i;

function isSoundCloudUrl(raw: string): boolean {
  return SOUNDCLOUD_URL_RE.test(raw.trim());
}

function formatSlugLabel(slug: string): string {
  return decodeURIComponent(slug)
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function buildSoundCloudSong(rawUrl: string): DemoSong | null {
  const cleanUrl = rawUrl.trim();
  if (!isSoundCloudUrl(cleanUrl)) return null;
  let artist = 'SoundCloud';
  let title = 'Nhạc SoundCloud';
  try {
    const parsed = new URL(cleanUrl);
    const parts = parsed.pathname.split('/').filter(Boolean);
    if (parts.length >= 2) {
      artist = formatSlugLabel(parts[0]);
      title = formatSlugLabel(parts[1] === 'sets' && parts[2] ? parts[2] : parts[1]);
    } else if (parts.length === 1) {
      title = formatSlugLabel(parts[0]);
    }
  } catch {
    // Keep defaults if URL parsing fails
  }
  const idHash = cleanUrl.replace(/[^a-zA-Z0-9]/g, '').slice(-16) || String(Date.now());
  return {
    id: `sc-link-${idHash}`,
    code: 'SC-URL',
    title,
    singer: artist,
    author: artist,
    tone: 'NAM',
    sourceType: 'SOUNDCLOUD',
    mediaUrl: cleanUrl,
    youtubeId: '',
    vocalMode: 'BEAT_ONLY',
    durationSec: 240,
    updatedAt: new Date().toISOString().slice(0, 10),
    playCount: 0,
  };
}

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
  previewDemoMedia?: CustomStageMedia | null;
  tvBanners?: TvBannerItem[];
  tvBannerPlaying?: boolean;
  onToggleTvBannerPlay?: () => void;
  onStopCurrentSong?: () => void;
  onOpenDemoCatalog?: () => void;
  onOpenBannerCatalog?: () => void;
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
  previewDemoMedia = null,
  tvBanners = [],
  tvBannerPlaying = true,
  onToggleTvBannerPlay,
  onOpenBannerCatalog,
  compact = false,
}: TVPreviewStageProps) {
  const [wallpaperErr, setWallpaperErr] = useState(false);
  const [elapsed, setElapsed] = useState(34);
  const [youtubeSeekStart, setYoutubeSeekStart] = useState(0);
  const [autoFullLeft, setAutoFullLeft] = useState(10);
  const [toneShift, setToneShift] = useState<number>(0);
  const [clockText, setClockText] = useState('20:15');
  const [pickerSource, setPickerSource] = useState<
    'SERVER' | 'YOUTUBE' | 'SOUNDCLOUD' | 'EFFECTS' | null
  >(() => (loadInAppGeneralSettings().visibleTabs.karaoke ? 'SERVER' : null));
  const [showAddEffectForm, setShowAddEffectForm] = useState(false);
  const [newEffectName, setNewEffectName] = useState('');
  const [newEffectUrl, setNewEffectUrl] = useState('');
  const [newEffectKind, setNewEffectKind] = useState<'video' | 'image'>('video');
  const [newEffectBlend, setNewEffectBlend] = useState<EffectBlendMode>('screen');
  const [liveYtResults, setLiveYtResults] = useState<DemoSong[]>([]);
  const [liveYtLoading, setLiveYtLoading] = useState(false);
  const [liveYtError, setLiveYtError] = useState<string | null>(null);
  const [liveYtFilteredCount, setLiveYtFilteredCount] = useState(0);
  const [ytSearchNonce, setYtSearchNonce] = useState<number>(() => {
    try {
      const next = (Number(localStorage.getItem('kbox_yt_fresh_seed_v1') || '0') + 1) % 10000;
      localStorage.setItem('kbox_yt_fresh_seed_v1', String(next));
      return next;
    } catch {
      return Math.floor(Date.now() / 1000) % 100;
    }
  });
  const [liveScResults, setLiveScResults] = useState<DemoSong[]>([]);
  const [liveScLoading, setLiveScLoading] = useState(false);
  const [liveScError, setLiveScError] = useState<string | null>(null);
  const [scSearchNonce, setScSearchNonce] = useState(0);
  const [ytPlayerConfig, setYtPlayerConfig] = useState<YoutubePlayerModeConfig>(
    loadYoutubePlayerConfig
  );
  const [videoPosterUrl, setVideoPosterUrl] = useState<string>(loadVideoPosterUrl);
  const [autoFallbackActive, setAutoFallbackActive] = useState(false);
  const [vocalOsdText, setVocalOsdText] = useState<'MUSIC' | 'KARAOKE' | null>(null);
  const [showVolumeOsd, setShowVolumeOsd] = useState(false);
  const [ytThumbErr, setYtThumbErr] = useState(false);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [copyrightSkipNotice, setCopyrightSkipNotice] = useState<string | null>(null);
  const autoSkipTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const skippedSongIdRef = useRef<string | null>(null);
  const onNextSongRef = useRef(onNextSong);
  const queueLenRef = useRef(queue.length);
  onNextSongRef.current = onNextSong;
  queueLenRef.current = queue.length;
  const [effectSecondsLeft, setEffectSecondsLeft] = useState<number | null>(null);
  const [effectRunToken, setEffectRunToken] = useState(0);
  const [showAppDrawer, setShowAppDrawer] = useState(false);
  const [showNetworkPanel, setShowNetworkPanel] = useState(false);
  const [showDateTimePanel, setShowDateTimePanel] = useState(false);
  const [dateText, setDateText] = useState(() => formatLauncherDate(new Date()));
  const [launcherDateTime, setLauncherDateTime] = useState<LauncherDateTimeConfig>(
    loadLauncherDateTime
  );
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
  const [tvBannerIndex, setTvBannerIndex] = useState(0);
  const [showInAppSettings, setShowInAppSettings] = useState(false);
  const [inAppSettings, setInAppSettings] = useState<InAppGeneralSettings>(
    loadInAppGeneralSettings
  );
  const [appBootActive, setAppBootActive] = useState(false);
  const [appBootProgress, setAppBootProgress] = useState(0);
  const [appBootRemSec, setAppBootRemSec] = useState(0);
  const [bootUpdateVersion, setBootUpdateVersion] = useState<string>('');
  const appBootTimerRef = useRef<number | null>(null);

  const launchAppWithSplash = () => {
    setShowAppDrawer(false);
    setShowNetworkPanel(false);
    setPickerSource(null);
    const latest = loadInAppGeneralSettings();
    const delaySec = Math.max(2, Math.min(60, latest.bootDelaySec || 3));
    const totalMs = delaySec * 1000;
    setAppBootProgress(0);
    setAppBootRemSec(delaySec);
    setBootUpdateVersion('');
    setAppBootActive(true);
    onChangeScreenMode('home');

    // Always rotate & force-refresh YouTube feed on app boot so new songs load immediately
    const nextSeed = ytSearchNonce + 1;
    try {
      localStorage.setItem('kbox_yt_fresh_seed_v1', String(nextSeed % 10000));
    } catch {}
    setYtSearchNonce(nextSeed);
    fetchFreshYoutubeFeed(nextSeed, true);

    // Check for newer app version online during boot splash
    fetch(
      `/api/app-update/check?url=${encodeURIComponent(
        'https://github.com/ledanh82-pixel/Appbox/releases/download/latest-apk/version.json'
      )}`
    )
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (
          data?.versionName &&
          String(data.versionName).trim() !== '3.68.9' &&
          Number(data.versionCode) > 1
        ) {
          setBootUpdateVersion(String(data.versionName).trim());
        }
      })
      .catch(() => {});

    if (appBootTimerRef.current) window.clearInterval(appBootTimerRef.current);
    const startAt = Date.now();
    appBootTimerRef.current = window.setInterval(() => {
      const elapsed = Date.now() - startAt;
      const pct = Math.min(100, Math.round((elapsed / totalMs) * 100));
      const rem = Math.max(0, Math.ceil((totalMs - elapsed) / 1000));
      setAppBootProgress(pct);
      setAppBootRemSec(rem);
      if (elapsed >= totalMs) {
        if (appBootTimerRef.current) window.clearInterval(appBootTimerRef.current);
        appBootTimerRef.current = null;
        setAppBootActive(false);
      }
    }, 100);
  };

  const fetchFreshYoutubeFeed = useCallback(
    async (seed: number, forceFresh = false) => {
      const currentYear = new Date().getFullYear();
      const freshQueries = [
        `karaoke nhạc trẻ mới nhất ${currentYear}`,
        `karaoke hit mới nhất ${currentYear}`,
        `karaoke tuyển chọn mới nhất ${currentYear}`,
        `karaoke ballad mới nhất ${currentYear}`,
        `karaoke bolero mới nhất ${currentYear}`,
        `karaoke remix mới nhất ${currentYear}`,
      ];
      const q = freshQueries[Math.abs(seed) % freshQueries.length];
      setLiveYtLoading(true);
      setLiveYtError(null);
      try {
        const res = await fetch(
          `/api/youtube/search?q=${encodeURIComponent(q)}&embedOnly=1&sort=new&seed=${encodeURIComponent(
            String(seed)
          )}${forceFresh ? '&fresh=1' : ''}&_t=${Date.now()}`,
          { cache: 'no-store' }
        );
        if (!res.ok) return;
        const data = (await res.json()) as {
          results?: {
            youtubeId: string;
            title: string;
            channel: string;
            durationSec: number;
          }[];
          filteredOutCount?: number;
        };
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
        if (mapped.length > 0) {
          setLiveYtResults(mapped);
          setLiveYtFilteredCount(
            typeof data.filteredOutCount === 'number' ? data.filteredOutCount : 0
          );
        }
      } catch {
        // Keep current list on transient network error
      } finally {
        setLiveYtLoading(false);
      }
    },
    []
  );

  // Preload fresh new YouTube karaoke songs automatically every time the app starts
  useEffect(() => {
    fetchFreshYoutubeFeed(ytSearchNonce, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    return () => {
      if (appBootTimerRef.current) window.clearInterval(appBootTimerRef.current);
    };
  }, []);
  const [scorePopup, setScorePopup] = useState<number | null>(null);
  const [standbyActive, setStandbyActive] = useState(false);
  const t = useMemo(
    () => getAppStrings(inAppSettings.language),
    [inAppSettings.language]
  );

  // Greeting marquee runs exclusively on the TV Out screen (TVOutMonitor)

  // Auto-hide random scoring popup after 5s and mirror to TV Out HDMI screen
  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent('kbox-score-popup', { detail: scorePopup })
    );
    if (scorePopup === null) return;
    const timer = setTimeout(() => setScorePopup(null), 5000);
    return () => clearTimeout(timer);
  }, [scorePopup]);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const searchBoxRef = useRef<HTMLDivElement>(null);
  const effectFileInputRef = useRef<HTMLInputElement>(null);
  const tvFrameRef = useRef<HTMLDivElement>(null);
  const [searchFocused, setSearchFocused] = useState(false);
  const [activeSugIdx, setActiveSugIdx] = useState(-1);
  const [kbLangCode, setKbLangCode] = useState<string>(() => {
    try {
      return localStorage.getItem('karaoke_box_keyboard_lang_v1') || 'vi';
    } catch {
      return 'vi';
    }
  });

  useEffect(() => {
    const syncKbLang = (ev: Event) => {
      const detail = (ev as CustomEvent<string>).detail;
      if (detail) setKbLangCode(detail);
    };
    window.addEventListener('karaoke:keyboard-lang-changed', syncKbLang);
    return () => window.removeEventListener('karaoke:keyboard-lang-changed', syncKbLang);
  }, []);

  const activeSearchLang = useMemo(
    () =>
      detectSearchLang(
        kbLangCode === 'handwrite' || kbLangCode === 'num'
          ? inAppSettings.language
          : kbLangCode || inAppSettings.language
      ),
    [kbLangCode, inAppSettings.language]
  );

  useEffect(() => {
    const onDocPointer = (e: PointerEvent) => {
      if (!searchBoxRef.current) return;
      if (searchBoxRef.current.contains(e.target as Node)) return;
      setSearchFocused(false);
      setActiveSugIdx(-1);
    };
    document.addEventListener('pointerdown', onDocPointer);
    return () => document.removeEventListener('pointerdown', onDocPointer);
  }, []);
  const videoRef = useRef<HTMLVideoElement>(null);
  const ytFrameRef = useRef<HTMLIFrameElement>(null);
  const elapsedRef = useRef(elapsed);
  const pendingVideoTimeRef = useRef<number | null>(null);
  const vocalOsdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const volumeOsdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const youtubeOriginParam =
    typeof window !== 'undefined' && window.location.origin
      ? `&origin=${encodeURIComponent(window.location.origin)}`
      : '';

  useEffect(() => {
    try {
      localStorage.setItem(IN_APP_SETTINGS_KEY, JSON.stringify(inAppSettings));
      window.dispatchEvent(
        new CustomEvent('kbox-inapp-settings-changed', { detail: inAppSettings })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [inAppSettings]);

  useEffect(() => {
    const syncCfg = (ev: Event) => {
      const detail = (ev as CustomEvent<YoutubePlayerModeConfig>).detail;
      if (detail) {
        setYtPlayerConfig(detail);
      } else {
        setYtPlayerConfig(loadYoutubePlayerConfig());
      }
    };
    window.addEventListener(YT_PLAYER_CONFIG_EVENT, syncCfg);
    window.addEventListener('storage', syncCfg);
    return () => {
      window.removeEventListener(YT_PLAYER_CONFIG_EVENT, syncCfg);
      window.removeEventListener('storage', syncCfg);
    };
  }, []);

  const triggerAutoSkipCopyright = (songId: string, reason: string) => {
    if (skippedSongIdRef.current === songId) return;
    skippedSongIdRef.current = songId;
    if (autoSkipTimerRef.current) clearTimeout(autoSkipTimerRef.current);

    if (queueLenRef.current > 0) {
      setCopyrightSkipNotice(`${reason} Đang tự động qua bài tiếp theo...`);
      autoSkipTimerRef.current = setTimeout(() => {
        setCopyrightSkipNotice(null);
        onNextSongRef.current();
      }, 1600);
    } else {
      setCopyrightSkipNotice(`${reason} Vui lòng chọn bài khác trong danh sách.`);
    }
  };

  useEffect(() => {
    setAutoFallbackActive(false);
    setCopyrightSkipNotice(null);
    skippedSongIdRef.current = null;
    if (autoSkipTimerRef.current) {
      clearTimeout(autoSkipTimerRef.current);
      autoSkipTimerRef.current = null;
    }

    if (
      !currentSong ||
      currentSong.sourceType !== 'YOUTUBE' ||
      !currentSong.youtubeId.trim()
    ) {
      return;
    }
    const id = currentSong.youtubeId.trim();
    const songId = currentSong.id;
    const hasDirectFallback = Boolean(currentSong.fallbackMediaUrl?.trim());
    if (!/^[A-Za-z0-9_-]{11}$/.test(id)) {
      if (!hasDirectFallback) {
        triggerAutoSkipCopyright(songId, 'Mã video không hợp lệ.');
      }
      return;
    }

    let cancelled = false;
    fetch(`/api/youtube/check-embed?ids=${encodeURIComponent(id)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { results?: Record<string, boolean> } | null) => {
        if (cancelled || !data?.results || data.results[id] !== false) return;
        if (ytPlayerConfig.autoFallbackToExo && hasDirectFallback) {
          setAutoFallbackActive(true);
        } else {
          triggerAutoSkipCopyright(
            songId,
            'Video có bản quyền hoặc bị chủ kênh chặn phát.'
          );
        }
      })
      .catch(() => {
        // Ignore transient network errors
      });
    return () => {
      cancelled = true;
    };
  }, [currentSong?.id, currentSong?.youtubeId, currentSong?.sourceType, currentSong?.fallbackMediaUrl, ytPlayerConfig.mode, ytPlayerConfig.autoFallbackToExo]);

  // Listen to YouTube IFrame postMessage errors (100/101/150/152/153 = copyright/blocked/removed)
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (!currentSong || currentSong.sourceType !== 'YOUTUBE') return;
      if (
        typeof event.origin === 'string' &&
        !event.origin.includes('youtube')
      ) {
        return;
      }
      let payload: { event?: string; info?: unknown } | null = null;
      if (typeof event.data === 'string') {
        try {
          payload = JSON.parse(event.data) as { event?: string; info?: unknown };
        } catch {
          return;
        }
      } else if (event.data && typeof event.data === 'object') {
        payload = event.data as { event?: string; info?: unknown };
      }
      if (!payload) return;
      if (payload.event === 'onError') {
        const code = Number(payload.info);
        if ([100, 101, 150, 152, 153].includes(code)) {
          triggerAutoSkipCopyright(
            currentSong.id,
            `Video có bản quyền / bị chặn phát (mã ${code}).`
          );
        } else if (code === 2 || code === 5) {
          triggerAutoSkipCopyright(
            currentSong.id,
            `Không thể phát video YouTube (mã ${code}).`
          );
        }
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [currentSong?.id, currentSong?.sourceType]);

  useEffect(() => {
    if (tvBanners.length === 0) {
      setTvBannerIndex(0);
    } else if (tvBannerIndex >= tvBanners.length) {
      setTvBannerIndex(0);
    }
  }, [tvBanners.length, tvBannerIndex]);

  useEffect(() => {
    if (screenMode !== 'player' || currentSong || !tvBannerPlaying || tvBanners.length <= 1) {
      return;
    }
    const timer = setInterval(() => {
      setTvBannerIndex((prev) => (prev + 1) % tvBanners.length);
    }, 6000);
    return () => clearInterval(timer);
  }, [screenMode, currentSong, tvBannerPlaying, tvBanners.length]);

  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<string>).detail;
      setVideoPosterUrl(typeof detail === 'string' ? detail : loadVideoPosterUrl());
    };
    window.addEventListener(VIDEO_POSTER_EVENT, handler);
    return () => window.removeEventListener(VIDEO_POSTER_EVENT, handler);
  }, []);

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

  const handleYoutubeIframeLoad = (frame: HTMLIFrameElement | null) => {
    if (!frame) return;
    // Subscribe to YouTube IFrame API events so onError (copyright/blocked) is reported via postMessage
    frame.contentWindow?.postMessage(
      JSON.stringify({ event: 'listening', id: currentSong?.youtubeId || 'yt' }),
      '*'
    );
    disableYoutubeCaptions(frame);
    const enforce = (resume: boolean) => {
      if (!ytFrameRef.current) return;
      disableYoutubeCaptions(ytFrameRef.current);
      if (resume && isPlaying) {
        ytFrameRef.current.contentWindow?.postMessage(
          JSON.stringify({ event: 'command', func: 'playVideo', args: [] }),
          '*'
        );
      }
    };
    setTimeout(() => enforce(true), 350);
    setTimeout(() => enforce(true), 1100);
    setTimeout(() => enforce(false), 2400);
    setTimeout(() => enforce(false), 4200);
  };

  useEffect(() => {
    setYtThumbErr(false);
    setVideoError(null);
  }, [currentSong?.id, currentSong?.youtubeId, currentSong?.mediaUrl]);

  // Live YouTube search when the YOUTUBE tab is active (triggers immediately from first char + auto-corrects typos)
  useEffect(() => {
    if (pickerSource !== 'YOUTUBE') return;
    const raw = searchQuery.trim();
    if (isSoundCloudUrl(raw)) return;
    const { corrected } = autoCorrectQuery(raw, activeSearchLang);
    const isDefaultFresh =
      !corrected || corrected.toLowerCase() === 'karaoke';
    const currentYear = new Date().getFullYear();
    const freshQueries = [
      `karaoke nhạc trẻ mới nhất ${currentYear}`,
      `karaoke hit mới nhất ${currentYear}`,
      `karaoke tuyển chọn mới nhất ${currentYear}`,
      `karaoke ballad mới nhất ${currentYear}`,
      `karaoke bolero mới nhất ${currentYear}`,
      `karaoke remix mới nhất ${currentYear}`,
    ];
    const effectiveQuery = isDefaultFresh
      ? freshQueries[Math.abs(ytSearchNonce) % freshQueries.length]
      : corrected;

    let cancelled = false;
    const controller = new AbortController();
    const delay = ytSearchNonce > 0 ? 0 : 120;

    const timer = setTimeout(async () => {
      setLiveYtLoading(true);
      setLiveYtError(null);
      try {
        const res = await fetch(
          `/api/youtube/search?q=${encodeURIComponent(effectiveQuery)}&embedOnly=1${
            isDefaultFresh
              ? `&sort=new&fresh=1&seed=${encodeURIComponent(String(ytSearchNonce))}&_t=${Date.now()}`
              : ''
          }`,
          { signal: controller.signal, cache: 'no-store' }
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
          filteredOutCount?: number;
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
        setLiveYtFilteredCount(
          typeof data.filteredOutCount === 'number' ? data.filteredOutCount : 0
        );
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
  }, [pickerSource, searchQuery, ytSearchNonce, activeSearchLang]);

  // Live SoundCloud search when the SOUNDCLOUD tab is active (triggers immediately from first char + auto-corrects typos)
  useEffect(() => {
    if (pickerSource !== 'SOUNDCLOUD') return;
    const raw = searchQuery.trim();
    if (isSoundCloudUrl(raw)) return;
    const { corrected } = autoCorrectQuery(raw, activeSearchLang);
    const cleaned = corrected.replace(/\bkaraoke\b/gi, '').replace(/\s+/g, ' ').trim();
    const effectiveQuery = cleaned || 'nhac viet lofi remix';

    let cancelled = false;
    const controller = new AbortController();
    const delay = scSearchNonce > 0 ? 0 : 120;

    const timer = setTimeout(async () => {
      setLiveScLoading(true);
      setLiveScError(null);
      try {
        const res = await fetch(
          `/api/soundcloud/search?q=${encodeURIComponent(effectiveQuery)}`,
          { signal: controller.signal }
        );
        if (!res.ok) {
          throw new Error('Không thể tải kết quả từ SoundCloud.');
        }
        const data = (await res.json()) as {
          results?: {
            id: string;
            title: string;
            artist: string;
            permalinkUrl: string;
            artworkUrl: string;
            durationSec: number;
            playCount: number;
          }[];
        };
        if (cancelled) return;
        const mapped: DemoSong[] = (data.results ?? []).map((item, idx) => ({
          id: item.id || `sc-live-${idx}`,
          code: `SC-${String(idx + 1).padStart(2, '0')}`,
          title: item.title,
          singer: item.artist || 'SoundCloud',
          author: item.artist || 'SoundCloud',
          tone: 'NAM',
          sourceType: 'SOUNDCLOUD',
          mediaUrl: item.permalinkUrl,
          youtubeId: '',
          vocalMode: 'BEAT_ONLY',
          durationSec: item.durationSec || 240,
          updatedAt: new Date().toISOString().slice(0, 10),
          playCount: item.playCount || 0,
          thumbnailUrl: item.artworkUrl || undefined,
        }));
        setLiveScResults(mapped);
      } catch (err) {
        if (cancelled) return;
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setLiveScError('Không kết nối được tìm kiếm SoundCloud trực tiếp — đang hiển thị danh sách sẵn có.');
      } finally {
        if (!cancelled) setLiveScLoading(false);
      }
    }, delay);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      controller.abort();
    };
  }, [pickerSource, searchQuery, scSearchNonce, activeSearchLang]);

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

  const rightClickCountRef = useRef(0);
  const rightClickTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const onVolumeOsd = () => {
      setShowVolumeOsd(true);
      if (volumeOsdTimerRef.current) clearTimeout(volumeOsdTimerRef.current);
      volumeOsdTimerRef.current = setTimeout(() => {
        setShowVolumeOsd(false);
      }, 2200);
    };
    window.addEventListener('kbox-volume-osd', onVolumeOsd);
    return () => {
      window.removeEventListener('kbox-volume-osd', onVolumeOsd);
      if (vocalOsdTimerRef.current) clearTimeout(vocalOsdTimerRef.current);
      if (volumeOsdTimerRef.current) clearTimeout(volumeOsdTimerRef.current);
      if (rightClickTimerRef.current) clearTimeout(rightClickTimerRef.current);
    };
  }, []);

  const handleTvContextMenu = (e: React.MouseEvent<HTMLDivElement>) => {
    if (screenMode === 'boot') return;
    e.preventDefault();
    rightClickCountRef.current += 1;
    if (rightClickTimerRef.current) clearTimeout(rightClickTimerRef.current);
    if (rightClickCountRef.current >= 4) {
      rightClickCountRef.current = 0;
      setShowInAppSettings(true);
      return;
    }
    rightClickTimerRef.current = setTimeout(() => {
      rightClickCountRef.current = 0;
    }, 2500);
  };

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
    if (pickerSource === 'SOUNDCLOUD' || pickerSource === 'EFFECTS') {
      onChangeSearchQuery('');
      searchInputRef.current?.focus();
      return;
    }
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
    try {
      localStorage.setItem(LAUNCHER_DATETIME_KEY, JSON.stringify(launcherDateTime));
    } catch {
      // Ignore storage errors
    }
  }, [launcherDateTime]);

  useEffect(() => {
    const baseMs = launcherDateTime.autoSync
      ? 0
      : getEffectiveLauncherDate(launcherDateTime).getTime() - Date.now();
    const updateClock = () => {
      const effective = launcherDateTime.autoSync
        ? new Date()
        : new Date(Date.now() + baseMs);
      setClockText(
        effective.toLocaleTimeString('vi-VN', {
          hour: '2-digit',
          minute: '2-digit',
          hour12: !settings.use24hClock,
        })
      );
      setDateText(formatLauncherDate(effective));
    };
    updateClock();
    const timer = setInterval(updateClock, 15000);
    return () => clearInterval(timer);
  }, [settings.use24hClock, launcherDateTime]);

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
  }, [isPlaying, screenMode, currentSong?.sourceType, currentSong?.id, currentSong?.mediaUrl]);

  const switchScreenWithSync = (target: TVScreenMode) => {
    if (currentSong?.sourceType === 'YOUTUBE') {
      setYoutubeSeekStart(Math.floor(elapsedRef.current));
    }
    if (currentSong?.sourceType === 'SERVER' && currentSong.mediaUrl.trim()) {
      pendingVideoTimeRef.current = elapsedRef.current;
    }
    setAutoFullLeft(10);
    onChangeScreenMode(target);
  };

  const resetAutoFullTimer = () => {
    setAutoFullLeft(10);
  };

  useEffect(() => {
    setAutoFullLeft(10);
  }, [screenMode, currentSong?.id, searchQuery, isPlaying, compact]);

  // Silently auto-expand to full 16:9 after 10 seconds of inactivity on 'home' while playing
  useEffect(() => {
    if (compact || screenMode !== 'home' || !currentSong || !isPlaying || showInAppSettings) return;
    if (autoFullLeft <= 0) {
      if (currentSong.sourceType === 'YOUTUBE') {
        setYoutubeSeekStart(Math.floor(elapsedRef.current));
      }
      if (currentSong.sourceType === 'SERVER' && currentSong.mediaUrl.trim()) {
        pendingVideoTimeRef.current = elapsedRef.current;
      }
      setAutoFullLeft(10);
      onChangeScreenMode('player');
      return;
    }
    const timer = setTimeout(() => {
      setAutoFullLeft((prev) => prev - 1);
    }, 1000);
    return () => clearTimeout(timer);
  }, [compact, screenMode, currentSong, isPlaying, autoFullLeft, showInAppSettings, onChangeScreenMode]);

  useEffect(() => {
    if (!isPlaying || !currentSong) return;
    if (screenMode === 'boot') return;
    if (currentSong.sourceType === 'SERVER' && currentSong.mediaUrl.trim().length > 0) {
      return;
    }
    const timer = setInterval(() => {
      setElapsed((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [screenMode, isPlaying, currentSong]);

  useEffect(() => {
    if (!isPlaying || !currentSong) return;
    if (screenMode === 'boot') return;
    if (currentSong.sourceType === 'SERVER' && currentSong.mediaUrl.trim().length > 0) {
      return;
    }
    if (elapsed >= currentSong.durationSec) {
      setElapsed(0);
      if (inAppSettings.scoringEnabled && currentSong.sourceType !== 'SOUNDCLOUD') {
        setScorePopup(82 + Math.floor(Math.random() * 19));
      }
      onNextSong();
    }
  }, [elapsed, screenMode, isPlaying, currentSong, onNextSong, inAppSettings.scoringEnabled]);

  const handleSeek = (nextSec: number) => {
    const safeSec = Math.max(0, Math.min(currentSong?.durationSec ?? 240, nextSec));
    setElapsed(safeSec);
    elapsedRef.current = safeSec;
    setAutoFullLeft(10);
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
        inAppSettings.combinedSearch
          ? 'ALL'
          : pickerSource && pickerSource !== 'EFFECTS'
          ? pickerSource
          : 'ALL',
        activeSearchLang
      ),
    [songs, searchQuery, pickerSource, inAppSettings.combinedSearch, activeSearchLang]
  );

  const searchSuggestions = useMemo(() => {
    if (pickerSource === 'EFFECTS' || isSoundCloudUrl(searchQuery)) return [];
    const scope = inAppSettings.combinedSearch
      ? 'ALL'
      : pickerSource === 'SERVER' || pickerSource === 'YOUTUBE' || pickerSource === 'SOUNDCLOUD'
      ? pickerSource
      : 'ALL';
    return buildSearchSuggestions({
      rawQuery: searchQuery,
      sourceScope: scope,
      localSongs: songs,
      liveYtSongs: liveYtResults,
      liveScSongs: liveScResults,
      lang: activeSearchLang,
      maxItems: 7,
    });
  }, [
    searchQuery,
    pickerSource,
    inAppSettings.combinedSearch,
    songs,
    liveYtResults,
    liveScResults,
    activeSearchLang,
  ]);

  const applySearchSuggestion = (item: SearchSuggestionItem) => {
    const nextQuery = item.query;
    onChangeSearchQuery(nextQuery);
    setSearchFocused(false);
    setActiveSugIdx(-1);
    if (item.source === 'YOUTUBE' || pickerSource === 'YOUTUBE') {
      setYtSearchNonce((n) => n + 1);
    } else if (item.source === 'SOUNDCLOUD' || pickerSource === 'SOUNDCLOUD') {
      setScSearchNonce((n) => n + 1);
    }
  };

  const visibleEffects = useMemo(
    () => effects.filter((fx) => !(fx.kind === 'builtin' && fx.builtinId === 'none')),
    [effects]
  );

  const activeEffect = useMemo(
    () => effects.find((fx) => fx.id === activeEffectId) ?? null,
    [effects, activeEffectId]
  );

  const isEffectActive = Boolean(
    activeEffect && !(activeEffect.kind === 'builtin' && activeEffect.builtinId === 'none')
  );

  // Auto-turn off every active effect after 20 seconds
  useEffect(() => {
    if (!isEffectActive) {
      setEffectSecondsLeft(null);
      return;
    }
    setEffectSecondsLeft(EFFECT_AUTO_OFF_SECONDS);
  }, [activeEffectId, effectRunToken, isEffectActive]);

  useEffect(() => {
    if (!isEffectActive || effectSecondsLeft === null) return;
    if (effectSecondsLeft <= 0) {
      setEffectSecondsLeft(null);
      onSelectEffect?.('fx-none');
      return;
    }
    const timer = setTimeout(() => {
      setEffectSecondsLeft((prev) => (prev === null ? null : prev - 1));
    }, 1000);
    return () => clearTimeout(timer);
  }, [isEffectActive, effectSecondsLeft, onSelectEffect]);

  const handleTriggerEffect = (id: string) => {
    setEffectRunToken((n) => n + 1);
    onSelectEffect?.(id);
  };

  const handleSubmitSoundCloudLink = (mode: 'play' | 'queue', rawOverride: string) => {
    const song = buildSoundCloudSong(rawOverride.trim());
    if (!song) return;
    if (mode === 'play') {
      onPlaySong(song);
    } else {
      onAddToQueue(song);
    }
  };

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
        <div
          ref={tvFrameRef}
          data-tv-frame="true"
          onContextMenu={handleTvContextMenu}
          className="relative aspect-video w-full overflow-hidden rounded-lg bg-[#090B0F] select-none"
        >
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
                    setShowDateTimePanel(false);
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
                    setShowDateTimePanel(false);
                    onOpenSettings();
                  }}
                  title="Cài đặt Android TV"
                  aria-label="Cài đặt Android TV"
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-black/45 text-slate-200 ring-1 ring-white/15 backdrop-blur-sm hover:bg-white/15 hover:text-white transition"
                >
                  <Settings size={15} />
                </button>

                {(settings.showClock || launcherDateTime.showDate) && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowAppDrawer(false);
                      setShowNetworkPanel(false);
                      setShowDateTimePanel(true);
                    }}
                    title="Bấm để cài đặt ngày, tháng, năm & giờ"
                    aria-label="Cài đặt ngày tháng năm và giờ"
                    className="ml-1 flex flex-col items-end rounded-lg bg-black/35 px-2.5 py-1 ring-1 ring-white/10 backdrop-blur-sm hover:bg-white/15 transition leading-tight"
                  >
                    {settings.showClock && (
                      <span className="font-mono text-sm sm:text-base font-semibold tabular-nums text-white">
                        {clockText}
                      </span>
                    )}
                    {launcherDateTime.showDate && (
                      <span className="font-mono text-[10px] sm:text-[11px] font-medium tabular-nums text-slate-300">
                        {dateText}
                      </span>
                    )}
                  </button>
                )}
              </div>

              {/* Bottom-docked Android TV launcher row: KBox Karaoke + Pinned Apps + 4 total 6-Dash Add Apps Slots */}
              <div className="mt-auto mb-1 sm:mb-2 flex flex-wrap items-start justify-center gap-4 sm:gap-6 px-2">
                {/* Main Karaoke App Icon (tap directly to open app) */}
                <button
                  type="button"
                  onClick={launchAppWithSplash}
                  className="group flex flex-col items-center gap-2 focus:outline-none"
                  aria-label={`Mở ứng dụng ${appIcon.appName}`}
                >
                  <div
                    style={{
                      boxShadow: `0 0 0 2.5px ${settings.accentColor}, 0 18px 42px rgba(0,0,0,0.58)`,
                      borderRadius: `${Math.max(12, Math.round((96 * appIcon.borderRadius) / 100) + 8)}px`,
                    }}
                    className="p-1.5 bg-black/35 backdrop-blur-sm transition-transform duration-150 group-hover:scale-[1.06] group-active:scale-[0.98]"
                  >
                    <SquareAppIcon config={appIcon} size={compact ? 52 : 84} />
                  </div>
                  <span
                    className={`font-display font-bold tracking-tight text-white ${
                      compact ? 'text-[10px]' : 'text-xs sm:text-sm'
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
                  const boxSize = compact ? 64 : 96;
                  return (
                    <div
                      key={app.id}
                      className="group relative flex flex-col items-center gap-2"
                    >
                      <div
                        style={{
                          width: `${boxSize}px`,
                          height: `${boxSize}px`,
                          backgroundColor: app.bgColor,
                          color: app.iconColor,
                          borderRadius: `${Math.max(12, Math.round((96 * appIcon.borderRadius) / 100) + 8)}px`,
                        }}
                        className="flex items-center justify-center ring-1 ring-white/20 shadow-xl transition-transform duration-150 group-hover:scale-[1.05]"
                      >
                        <IconComp size={compact ? 26 : 38} />
                      </div>
                      <span
                        className={`font-display font-medium text-slate-100 truncate ${
                          compact ? 'text-[10px] max-w-[64px]' : 'text-xs sm:text-sm max-w-[96px]'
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

                {/* 4 total 6-dash slots (fills remaining slots next to KBox Karaoke & pinned apps) */}
                {Array.from({ length: Math.max(0, 4 - pinnedAppIds.length) }).map((_, slotIdx) => {
                  const boxSize = compact ? 64 : 96;
                  return (
                    <button
                      key={`empty-slot-${slotIdx}`}
                      type="button"
                      onClick={() => {
                        setShowNetworkPanel(false);
                        setShowAppDrawer(true);
                      }}
                      title="Chèn thêm ứng dụng Android ra Launcher"
                      aria-label="Chèn thêm ứng dụng Android ra Launcher"
                      className="group flex flex-col items-center gap-2 focus:outline-none"
                    >
                      <div
                        style={{
                          width: `${boxSize}px`,
                          height: `${boxSize}px`,
                          borderRadius: `${Math.max(12, Math.round((96 * appIcon.borderRadius) / 100) + 8)}px`,
                        }}
                        className="flex items-center justify-center bg-black/45 text-slate-200 ring-1 ring-dashed ring-white/30 backdrop-blur-sm transition-all duration-150 group-hover:scale-[1.06] group-hover:bg-white/15 group-hover:text-white"
                      >
                        <SixDashIcon size={compact ? 24 : 34} />
                      </div>
                      <span
                        className={`font-display font-medium text-slate-300 group-hover:text-white ${
                          compact ? 'text-[10px]' : 'text-xs sm:text-sm'
                        }`}
                      >
                        Thêm ứng dụng
                      </span>
                    </button>
                  );
                })}
              </div>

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

              {showDateTimePanel && (
                <LauncherDateTimeOverlay
                  config={launcherDateTime}
                  accentColor={settings.accentColor}
                  onChange={setLauncherDateTime}
                  onClose={() => setShowDateTimePanel(false)}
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
                {/* TIER 1: Top-left ALWAYS-OPEN Search Input & Settings + Live Suggestions */}
                <div className="relative z-30 flex items-center gap-2 min-w-0">
                  <div ref={searchBoxRef} className="relative flex flex-1 items-center">
                    <Search
                      size={14}
                      data-ui-el-icon="search"
                      style={{ color: settings.accentColor }}
                      className="pointer-events-none absolute left-3 z-10"
                    />
                    <input
                      ref={searchInputRef}
                      data-ui-el="search"
                      type="text"
                      spellCheck={false}
                      autoCorrect="off"
                      autoCapitalize="none"
                      value={searchQuery}
                      onFocus={() => setSearchFocused(true)}
                      onChange={(e) => {
                        if (pickerSource === 'EFFECTS') setPickerSource(null);
                        setSearchFocused(true);
                        setActiveSugIdx(-1);
                        onChangeSearchQuery(e.target.value);
                      }}
                      onKeyDown={(e) => {
                        if ((e.key === 'ArrowDown' || e.key === 'ArrowRight') && searchSuggestions.length > 0) {
                          e.preventDefault();
                          setSearchFocused(true);
                          setActiveSugIdx((prev) => (prev + 1) % searchSuggestions.length);
                          return;
                        }
                        if ((e.key === 'ArrowUp' || e.key === 'ArrowLeft') && searchSuggestions.length > 0) {
                          e.preventDefault();
                          setSearchFocused(true);
                          setActiveSugIdx((prev) =>
                            prev <= 0 ? searchSuggestions.length - 1 : prev - 1
                          );
                          return;
                        }
                        if (e.key === 'Escape') {
                          setSearchFocused(false);
                          setActiveSugIdx(-1);
                          return;
                        }
                        if (e.key === 'Enter') {
                          if (searchFocused && activeSugIdx >= 0 && searchSuggestions[activeSugIdx]) {
                            e.preventDefault();
                            applySearchSuggestion(searchSuggestions[activeSugIdx]);
                            return;
                          }
                          const { corrected, didCorrect } = autoCorrectQuery(searchQuery, activeSearchLang);
                          const finalQ = didCorrect ? corrected : searchQuery;
                          if (didCorrect) onChangeSearchQuery(corrected);
                          setSearchFocused(false);
                          setActiveSugIdx(-1);
                          if (pickerSource === 'YOUTUBE') {
                            e.preventDefault();
                            if (isSoundCloudUrl(finalQ)) {
                              handleSubmitSoundCloudLink('play', finalQ);
                              return;
                            }
                            setYtSearchNonce((n) => n + 1);
                          } else if (pickerSource === 'SOUNDCLOUD') {
                            e.preventDefault();
                            if (isSoundCloudUrl(finalQ)) {
                              handleSubmitSoundCloudLink('play', finalQ);
                              return;
                            }
                            setScSearchNonce((n) => n + 1);
                          }
                        }
                      }}
                      placeholder={
                        pickerSource === 'EFFECTS'
                          ? 'Tìm kiếm hiệu ứng...'
                          : pickerSource === 'SOUNDCLOUD'
                          ? 'Tìm bài hát, ca sĩ hoặc dán link SoundCloud...'
                          : pickerSource === 'YOUTUBE'
                          ? 'Tìm YouTube hoặc dán link SoundCloud...'
                          : t.searchPlaceholder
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
                      onClick={() => {
                        setActiveSugIdx(-1);
                        handleSmartClear();
                      }}
                      title={
                        pickerSource === 'SOUNDCLOUD' || pickerSource === 'EFFECTS'
                          ? 'Xóa từ khóa tìm kiếm'
                          : 'Bấm 1 lần: giữ KARAOKE · Bấm 2 lần: xóa hết · Bấm 3 lần: trả về KARAOKE'
                      }
                      aria-label="Xóa hoặc khôi phục từ khóa tìm kiếm"
                      className="absolute right-2 rounded p-0.5 text-slate-300 hover:bg-white/15 hover:text-white transition"
                    >
                      <X size={13} />
                    </button>

                    {/* Live Search Suggestions: Horizontal row of mini search-box columns matching exact search box width */}
                    {searchFocused && searchSuggestions.length > 0 && (
                      <div
                        role="listbox"
                        aria-label="Gợi ý tìm kiếm"
                        className="absolute left-0 right-0 top-full z-[60] mt-1.5 flex items-center gap-1.5 overflow-x-auto pb-0.5"
                      >
                        {searchSuggestions.map((item, idx) => {
                          const highlighted = idx === activeSugIdx;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              role="option"
                              aria-selected={highlighted}
                              title={item.subtitle ? `${item.label} — ${item.subtitle}` : item.label}
                              onMouseDown={(e) => e.preventDefault()}
                              onClick={() => applySearchSuggestion(item)}
                              style={
                                highlighted
                                  ? {
                                      boxShadow: `0 0 0 1.5px ${settings.accentColor}`,
                                      backgroundColor: 'rgba(18, 22, 30, 0.96)',
                                    }
                                  : item.source === 'CORRECT'
                                  ? {
                                      boxShadow: '0 0 0 1px rgba(251, 191, 36, 0.55)',
                                    }
                                  : undefined
                              }
                              className="flex min-w-[105px] max-w-[180px] flex-1 shrink-0 items-center gap-1.5 rounded-lg bg-black/88 px-2.5 py-1.5 text-left ring-1 ring-white/20 backdrop-blur-md shadow-[0_6px_18px_rgba(0,0,0,0.65)] hover:bg-[#1C222E] hover:ring-white/35 transition"
                            >
                              {item.source === 'CORRECT' ? (
                                <Search size={11} className="shrink-0 text-amber-400" />
                              ) : item.source === 'YOUTUBE' ? (
                                <Tv size={11} className="shrink-0 text-red-400" />
                              ) : item.source === 'SOUNDCLOUD' ? (
                                <Music2 size={11} className="shrink-0 text-orange-400" />
                              ) : (
                                <Mic size={11} className="shrink-0 text-amber-400" />
                              )}
                              <span
                                className={`truncate text-[11px] font-medium leading-tight ${
                                  item.source === 'CORRECT' ? 'text-amber-300' : 'text-white'
                                }`}
                              >
                                {item.label}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    data-ui-el="settingsBtn"
                    onClick={() => setShowInAppSettings(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-black/60 px-3 py-1.5 text-xs font-medium text-slate-200 ring-1 ring-white/15 backdrop-blur-sm hover:bg-black/75 hover:text-white transition whitespace-nowrap shrink-0"
                  >
                    <Settings size={14} />
                    <span>{t.settingsBtn}</span>
                  </button>
                </div>

                {/* TIER 2: Clean Thumbnail Card Grid OR Transparent Effects Gallery */}
                <div className="relative flex flex-1 min-h-0 flex-col rounded-xl bg-black/55 p-2.5 sm:p-3 ring-1 ring-white/10 backdrop-blur-sm overflow-hidden">
                  {pickerSource === 'EFFECTS' ? (
                    <div className="flex flex-1 min-h-0 flex-col gap-2">
                      {/* Countdown only — opacity slider and '+ Thêm video' moved to Kho Video -> Thêm kỹ xảo */}
                      {isEffectActive && effectSecondsLeft !== null && (
                        <div className="flex items-center justify-end border-b border-white/10 pb-1.5 shrink-0">
                          <span className="rounded bg-purple-500/20 px-2 py-0.5 font-mono text-[10px] tabular-nums text-purple-200 ring-1 ring-purple-400/30 whitespace-nowrap">
                            Tự tắt {effectSecondsLeft}s
                          </span>
                        </div>
                      )}

                      {/* Live miniature transparent effect cards */}
                      <div className="flex-1 overflow-y-auto pr-1">
                        <div
                          className={`grid grid-cols-2 ${
                            compact ? 'sm:grid-cols-2' : 'sm:grid-cols-3'
                          } gap-2 pb-1`}
                        >
                          {visibleEffects.map((fx) => {
                            const selected = fx.id === activeEffectId;
                            return (
                              <div
                                key={fx.id}
                                role="button"
                                tabIndex={0}
                                onClick={() => handleTriggerEffect(fx.id)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault();
                                    handleTriggerEffect(fx.id);
                                  }
                                }}
                                style={
                                  selected
                                    ? { boxShadow: `0 0 0 2px ${fx.accentColor}` }
                                    : undefined
                                }
                                className="group relative aspect-video overflow-hidden rounded-lg bg-gradient-to-br from-[#141720] via-[#0D1017] to-[#1A1523] ring-1 ring-white/10 cursor-pointer transition hover:brightness-110 focus:outline-none"
                              >
                                <KaraokeEffectOverlay
                                  effect={fx}
                                  opacity={100}
                                  isPlaying
                                  isThumb
                                />

                                <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/45 to-transparent px-2 pb-1.5 pt-4 flex items-center justify-between gap-1">
                                  <div className="truncate text-[10px] sm:text-[11px] font-semibold text-white leading-tight">
                                    {fx.name}
                                  </div>
                                  {selected && effectSecondsLeft !== null && (
                                    <span className="font-mono text-[9px] tabular-nums text-purple-200 shrink-0">
                                      {effectSecondsLeft}s
                                    </span>
                                  )}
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
                      {pickerSource === 'SOUNDCLOUD' &&
                        (liveScLoading || liveScError) && (
                          <div className="flex items-center justify-between gap-2 px-1 text-[10px] shrink-0">
                            {liveScLoading ? (
                              <span className="inline-flex items-center gap-1.5 text-slate-300">
                                <Loader2 size={11} className="animate-spin text-orange-400" />
                                <span>Đang cập nhật nguồn nhạc từ SoundCloud...</span>
                              </span>
                            ) : (
                              <span className="text-amber-300/90 truncate">{liveScError}</span>
                            )}
                          </div>
                        )}
                      {pickerSource === 'YOUTUBE' && (liveYtLoading || liveYtError) && (
                        <div className="flex items-center justify-between gap-2 px-1 text-[10px] shrink-0">
                          {liveYtLoading ? (
                            <span className="inline-flex items-center gap-1.5 text-slate-300">
                              <Loader2 size={11} className="animate-spin text-red-400" />
                              <span>Đang tìm video YouTube...</span>
                            </span>
                          ) : (
                            <span className="text-amber-300/90 truncate">{liveYtError}</span>
                          )}
                        </div>
                      )}
                      <div className="flex-1 overflow-y-auto pr-1">
                      {(() => {
                        const coreQ = searchMeta.coreQuery;
                        const filterStrict = (items: DemoSong[]) => {
                          if (!coreQ) {
                            return items.map((s) => ({
                              ...s,
                              title: cleanSongTitle(s.title),
                            }));
                          }
                          return items
                            .map((s) => ({
                              s,
                              sc: scoreSongMatch(s, coreQ, activeSearchLang),
                            }))
                            .filter((x) => x.sc > 0)
                            .sort((a, b) => b.sc - a.sc)
                            .map((x) => ({
                              ...x.s,
                              title: cleanSongTitle(x.s.title),
                            }));
                        };
                        const scActiveList =
                          liveScResults.length > 0
                            ? filterStrict(liveScResults)
                            : filterStrict(displayedSongs);
                        const ytActiveList =
                          liveYtResults.length > 0
                            ? filterStrict(liveYtResults)
                            : filterStrict(displayedSongs);
                        const activeList =
                          pickerSource === 'YOUTUBE'
                            ? ytActiveList
                            : pickerSource === 'SOUNDCLOUD'
                            ? scActiveList
                            : filterStrict(displayedSongs);

                        if (activeList.length === 0) {
                          return (
                            <div className="flex h-full flex-col items-center justify-center gap-1 text-center text-xs text-slate-400">
                              <span>
                                {pickerSource === 'SOUNDCLOUD' && liveScLoading
                                  ? 'Đang tải nguồn nhạc từ SoundCloud...'
                                  : pickerSource === 'SOUNDCLOUD'
                                  ? 'Chưa có bài nhạc SoundCloud phù hợp.'
                                  : pickerSource === 'YOUTUBE' && liveYtLoading
                                  ? 'Đang tải kết quả từ YouTube...'
                                  : 'Không tìm thấy bài hát khớp với từ khóa.'}
                              </span>
                              <span className="text-[10px] text-slate-500">
                                {pickerSource === 'SOUNDCLOUD'
                                  ? 'Nhập tên bài hát, ca sĩ hoặc dán link SoundCloud trực tiếp phía trên.'
                                  : pickerSource === 'YOUTUBE'
                                  ? 'Gõ tên bài hát hoặc ca sĩ vào ô tìm kiếm phía trên để tìm trực tiếp trên YouTube.'
                                  : 'Bấm X lần 2 trên ô tìm kiếm để tìm cả nhạc ca sĩ / album.'}
                              </span>
                            </div>
                          );
                        }

                        if (pickerSource === 'SOUNDCLOUD') {
                          return (
                            <div className="divide-y divide-white/8 pb-1">
                              {activeList.map((song) => {
                                const isQueued = queueIdSet.has(song.id);
                                const isCurrent = currentSong?.id === song.id;
                                return (
                                  <button
                                    key={song.id}
                                    type="button"
                                    onClick={() =>
                                      !currentSong ? onPlaySong(song) : onAddToQueue(song)
                                    }
                                    title="Chạm để phát ngay (nếu trống) hoặc thêm vào chờ phát"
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
                          );
                        }

                        return (
                          <div className={`grid grid-cols-2 ${compact ? 'sm:grid-cols-2' : 'sm:grid-cols-3'} gap-2 pb-1`}>
                            {activeList.map((song) => (
                              <SongCardThumb
                                key={song.id}
                                compact
                                song={song}
                                wallpaperId={settings.wallpaperId}
                                customWallpaperUrl={settings.customWallpaperUrl}
                                accentColor={settings.accentColor}
                                isQueued={queueIdSet.has(song.id)}
                                isCurrent={currentSong?.id === song.id}
                                onAddToQueue={(s) =>
                                  !currentSong ? onPlaySong(s) : onAddToQueue(s)
                                }
                                onPlayNow={onPlaySong}
                              />
                            ))}
                          </div>
                        );
                      })()}
                      </div>
                    </div>
                  )}

                  {!showInAppSettings && (
                    <VirtualKeyboardDock
                      accentColor={settings.accentColor}
                      embedded
                      placement="catalog"
                      scopeRef={tvFrameRef}
                    />
                  )}
                </div>

                {/* TIER 3: Dynamic source buttons controlled by Settings -> visibleTabs (+ single optional HDD folder) */}
                <div className="flex items-center gap-1.5 sm:gap-2">
                  {inAppSettings.visibleTabs.karaoke && (() => {
                    const tabColor = inAppSettings.tabColors?.karaoke || '#F59E0B';
                    const active = pickerSource === 'SERVER';
                    return (
                      <button
                        type="button"
                        data-ui-el="tabKaraoke"
                        onClick={() => {
                          const next = pickerSource === 'SERVER' ? null : 'SERVER';
                          setPickerSource(next);
                          setSearchFocused(false);
                          setActiveSugIdx(-1);
                          onChangeSearchQuery('KARAOKE ');
                        }}
                        style={
                          active
                            ? {
                                boxShadow: `0 0 0 2px ${tabColor}`,
                                backgroundColor: `${tabColor}2E`,
                              }
                            : { backgroundColor: `${tabColor}14` }
                        }
                        className="flex flex-1 items-center justify-center gap-1.5 rounded-xl px-2 py-2.5 ring-1 ring-white/10 hover:brightness-110 transition focus:outline-none min-w-0"
                      >
                        <Mic size={14} className="shrink-0" style={{ color: tabColor }} />
                        <span className="truncate font-display text-[10px] sm:text-xs font-bold tracking-tight text-white">
                          {t.tabKaraokeLabel}
                        </span>
                      </button>
                    );
                  })()}

                  {inAppSettings.visibleTabs.youtube && (() => {
                    const tabColor = inAppSettings.tabColors?.youtube || '#EF4444';
                    const active = pickerSource === 'YOUTUBE';
                    return (
                      <button
                        type="button"
                        data-ui-el="tabYoutube"
                        onClick={() => {
                          const next = pickerSource === 'YOUTUBE' ? null : 'YOUTUBE';
                          setPickerSource(next);
                          setSearchFocused(false);
                          setActiveSugIdx(-1);
                          onChangeSearchQuery('KARAOKE ');
                          if (next === 'YOUTUBE') {
                            setLiveYtResults([]);
                            setYtSearchNonce((n) => n + 1);
                          }
                        }}
                        style={
                          active
                            ? {
                                boxShadow: `0 0 0 2px ${tabColor}`,
                                backgroundColor: `${tabColor}2E`,
                              }
                            : { backgroundColor: `${tabColor}14` }
                        }
                        className="flex flex-1 items-center justify-center gap-1.5 rounded-xl px-2 py-2.5 ring-1 ring-white/10 hover:brightness-110 transition focus:outline-none min-w-0"
                      >
                        <Tv size={14} className="shrink-0" style={{ color: tabColor }} />
                        <span className="truncate font-display text-[10px] sm:text-xs font-bold tracking-tight text-white">
                          {t.tabYoutubeLabel}
                        </span>
                      </button>
                    );
                  })()}

                  {inAppSettings.visibleTabs.soundcloud && (() => {
                    const tabColor = inAppSettings.tabColors?.soundcloud || '#F97316';
                    const active = pickerSource === 'SOUNDCLOUD';
                    return (
                      <button
                        type="button"
                        data-ui-el="tabSoundcloud"
                        onClick={() => {
                          const next = pickerSource === 'SOUNDCLOUD' ? null : 'SOUNDCLOUD';
                          setPickerSource(next);
                          setSearchFocused(false);
                          setActiveSugIdx(-1);
                          onChangeSearchQuery('');
                          if (next === 'SOUNDCLOUD') {
                            setLiveScResults([]);
                            setScSearchNonce((n) => n + 1);
                          }
                        }}
                        style={
                          active
                            ? {
                                boxShadow: `0 0 0 2px ${tabColor}`,
                                backgroundColor: `${tabColor}2E`,
                              }
                            : { backgroundColor: `${tabColor}14` }
                        }
                        className="flex flex-1 items-center justify-center gap-1.5 rounded-xl px-2 py-2.5 ring-1 ring-white/10 hover:brightness-110 transition focus:outline-none min-w-0"
                      >
                        <Music2 size={14} className="shrink-0" style={{ color: tabColor }} />
                        <span className="truncate font-display text-[10px] sm:text-xs font-bold tracking-tight text-white">
                          {t.tabSoundcloudLabel}
                        </span>
                      </button>
                    );
                  })()}

                  {inAppSettings.visibleTabs.effects && (() => {
                    const tabColor = inAppSettings.tabColors?.effects || '#A855F7';
                    const active = pickerSource === 'EFFECTS';
                    return (
                      <button
                        type="button"
                        data-ui-el="tabEffects"
                        onClick={() => {
                          const next = pickerSource === 'EFFECTS' ? null : 'EFFECTS';
                          setPickerSource(next);
                          setSearchFocused(false);
                          setActiveSugIdx(-1);
                          onChangeSearchQuery('');
                        }}
                        style={
                          active
                            ? {
                                boxShadow: `0 0 0 2px ${tabColor}`,
                                backgroundColor: `${tabColor}2E`,
                              }
                            : { backgroundColor: `${tabColor}14` }
                        }
                        className="flex flex-1 items-center justify-center gap-1.5 rounded-xl px-2 py-2.5 ring-1 ring-white/10 hover:brightness-110 transition focus:outline-none min-w-0"
                      >
                        <SlidersHorizontal size={14} className="shrink-0" style={{ color: tabColor }} />
                        <span className="truncate font-display text-[10px] sm:text-xs font-bold tracking-tight text-white">
                          {t.tabEffectsLabel}
                        </span>
                      </button>
                    );
                  })()}

                  {inAppSettings.customHddFolderName.trim() && (
                    <button
                      type="button"
                      onClick={() => setPickerSource('SERVER')}
                      style={{ backgroundColor: '#162421' }}
                      className="flex flex-1 items-center justify-center rounded-xl px-2 py-2.5 ring-1 ring-emerald-400/25 hover:brightness-110 transition focus:outline-none min-w-0"
                    >
                      <span className="truncate font-display text-[10px] sm:text-xs font-bold tracking-tight text-emerald-200">
                        {inAppSettings.customHddFolderName.trim().toUpperCase()}
                      </span>
                    </button>
                  )}
                </div>
              </div>

              {/* RIGHT SIDE: Clean Live TV Viewport + Seek Bar + Next-Up Queue */}
              {!compact && (
                <div className="flex min-w-0 min-h-0 flex-col justify-between gap-2 rounded-xl bg-black/55 p-2.5 sm:p-3 ring-1 ring-white/10 backdrop-blur-sm">
                  {/* 16:9 Live TV Viewport (plays live YouTube / Server video / animated karaoke stage just like on TV; tap to expand full 16:9) */}
                  <div
                    data-ui-el="previewBox"
                    className="group relative aspect-video shrink-0 overflow-hidden rounded-lg bg-[#07080B] ring-1 ring-white/10"
                  >
                    {!currentSong ? (
                      videoPosterUrl ? (
                        <img
                          src={videoPosterUrl}
                          alt="Ảnh chờ tải video"
                          className="h-full w-full bg-[#090C11] object-cover pointer-events-none"
                        />
                      ) : previewDemoMedia?.mediaUrl ? (
                        previewDemoMedia.kind === 'image' ? (
                          <img
                            key={`demo-mini-img-${previewDemoMedia.mediaUrl}`}
                            src={previewDemoMedia.mediaUrl}
                            alt={previewDemoMedia.name}
                            className="h-full w-full bg-black object-cover pointer-events-none"
                          />
                        ) : (
                          <video
                            key={`demo-mini-${previewDemoMedia.mediaUrl}`}
                            src={previewDemoMedia.mediaUrl}
                            autoPlay
                            loop
                            muted
                            playsInline
                            className="h-full w-full bg-black object-cover pointer-events-none"
                          />
                        )
                      ) : (
                        <div className="h-full w-full bg-[#090C11]" />
                      )
                    ) : currentSong.sourceType === 'YOUTUBE' ? (() => {
                      const useExo =
                        ytPlayerConfig.mode === 'exoplayer' || autoFallbackActive;
                      const exoUrl =
                        currentSong.fallbackMediaUrl?.trim() ||
                        ytPlayerConfig.defaultFallbackUrl.trim();
                      if (useExo) {
                        return exoUrl ? (
                          <div className="relative h-full w-full bg-black">
                            <video
                              ref={videoRef}
                              key={`mini-exo-${exoUrl}`}
                              src={exoUrl}
                              poster={videoPosterUrl || undefined}
                              autoPlay={isPlaying}
                              playsInline
                              controls={false}
                              className="h-full w-full bg-black object-contain pointer-events-none"
                              onLoadedMetadata={(e) => {
                                if (pendingVideoTimeRef.current !== null) {
                                  e.currentTarget.currentTime = pendingVideoTimeRef.current;
                                  pendingVideoTimeRef.current = null;
                                }
                                if (isPlaying) e.currentTarget.play().catch(() => {});
                              }}
                              onEnded={onNextSong}
                            />
                            <span className="pointer-events-none absolute top-1.5 left-1.5 rounded bg-black/70 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-300 ring-1 ring-emerald-400/30">
                              ExoPlayer dự phòng
                            </span>
                          </div>
                        ) : (
                          <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 bg-[#0A0D12] p-3 text-center">
                            <span className="text-[11px] font-semibold text-amber-300">
                              Chưa có link ExoPlayer dự phòng
                            </span>
                            <span className="text-[9px] text-slate-400">
                              Thêm link MP4/HLS trong Kho video → YouTube
                            </span>
                          </div>
                        );
                      }
                      return isPlaying ? (
                        <div className="relative h-full w-full overflow-hidden bg-[#090C11]">
                          {videoPosterUrl && (
                            <img
                              src={videoPosterUrl}
                              alt=""
                              className="pointer-events-none absolute inset-0 h-full w-full object-cover"
                            />
                          )}
                          <iframe
                            ref={ytFrameRef}
                            key={`mini-${currentSong.youtubeId}-${youtubeSeekStart}-${replayToken}`}
                            onLoad={(e) => handleYoutubeIframeLoad(e.currentTarget)}
                            className="pointer-events-none absolute inset-0 h-full w-full"
                            src={`https://www.youtube-nocookie.com/embed/${
                              currentSong.youtubeId || 'Zzn9-ATB9aU'
                            }?autoplay=1&start=${youtubeSeekStart}&controls=0&rel=0&modestbranding=1&cc_load_policy=0&cc_lang_pref=none&iv_load_policy=3&fs=0&disablekb=1&enablejsapi=1&playsinline=1&vq=${
                              inAppSettings.youtubeQuality === '720p' ? 'hd720' : 'hd1080'
                            }${youtubeOriginParam}`}
                            title={currentSong.title}
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          />
                        </div>
                      ) : (
                        <img
                          src={
                            (videoPosterUrl
                              ? videoPosterUrl
                              : !ytThumbErr && currentSong.youtubeId.trim()
                                ? `https://i.ytimg.com/vi/${currentSong.youtubeId.trim()}/hqdefault.jpg`
                                : activeWallpaper ?? WALLPAPER_PRESETS[0].url) ?? undefined
                          }
                          alt={currentSong.title}
                          referrerPolicy="no-referrer"
                          onError={() => setYtThumbErr(true)}
                          className="h-full w-full object-cover pointer-events-none"
                        />
                      );
                    })() : currentSong.sourceType === 'SOUNDCLOUD' && isSoundCloudUrl(currentSong.mediaUrl) ? (
                      <div className="relative h-full w-full overflow-hidden bg-black">
                        <iframe
                          key={`mini-sc-${currentSong.mediaUrl}-${replayToken}-${isPlaying ? 'p' : 's'}`}
                          title={currentSong.title}
                          className="pointer-events-none absolute inset-0 h-full w-full border-0 opacity-0"
                          allow="autoplay"
                          src={`https://w.soundcloud.com/player/?url=${encodeURIComponent(
                            currentSong.mediaUrl.trim()
                          )}&auto_play=${
                            isPlaying ? 'true' : 'false'
                          }&buying=false&liking=false&sharing=false&download=false&show_comments=false&show_playcount=false&show_user=false&show_artwork=false&show_reposts=false&show_teaser=false&hide_related=true&visual=false`}
                        />
                        <CleanSoundCloudStage
                          title={currentSong.title}
                          singer={currentSong.singer}
                          artworkUrl={currentSong.thumbnailUrl}
                          fallbackBackdropUrl={activeWallpaper ?? undefined}
                          accentColor={inAppSettings.tabColors?.soundcloud || '#F97316'}
                          isPlaying={isPlaying}
                          compact
                        />
                      </div>
                    ) : currentSong.mediaUrl.trim() ? (
                      <div className="relative h-full w-full bg-black">
                        <video
                          ref={videoRef}
                          key={`mini-vid-${currentSong.mediaUrl}`}
                          src={currentSong.mediaUrl}
                          poster={videoPosterUrl || undefined}
                          autoPlay={isPlaying}
                          playsInline
                          onLoadedMetadata={(e) => {
                            if (pendingVideoTimeRef.current !== null) {
                              e.currentTarget.currentTime = pendingVideoTimeRef.current;
                              pendingVideoTimeRef.current = null;
                            }
                            e.currentTarget.volume = Math.max(0, Math.min(1, volume / 100));
                            if (isPlaying) e.currentTarget.play().catch(() => {});
                          }}
                          onLoadedData={(e) => {
                            if (e.currentTarget.videoWidth === 0) {
                              setVideoError(
                                'Không hiển thị được hình (video có thể là H.265/HEVC hoặc 10-bit). Hãy chuyển sang H.264 (yuv420p).'
                              );
                            } else {
                              setVideoError(null);
                            }
                          }}
                          onError={() => {
                            const url = currentSong.mediaUrl.trim();
                            if (url.startsWith('blob:')) {
                              setVideoError(
                                'Liên kết file cục bộ đã hết hạn (do tải lại trang). Vui lòng import lại file video.'
                              );
                            } else if (/^https?:\/\/192\.168\.|^https?:\/\/127\./i.test(url)) {
                              setVideoError(
                                `Không kết nối được tới máy chủ video: ${url}`
                              );
                            } else {
                              setVideoError(
                                'Không phát được video (bị chặn bản quyền, sai đường dẫn hoặc định dạng codec không hỗ trợ).'
                              );
                            }
                            if (queueLenRef.current > 0) {
                              triggerAutoSkipCopyright(
                                currentSong.id,
                                'Video bị lỗi hoặc chặn phát.'
                              );
                            }
                          }}
                          onTimeUpdate={(e) => setElapsed(e.currentTarget.currentTime)}
                          className="h-full w-full bg-black object-cover pointer-events-none"
                        />
                        {videoError && (
                          <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/85 p-3 text-center">
                            <p className="text-[11px] leading-snug text-amber-300">{videoError}</p>
                          </div>
                        )}
                      </div>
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

                    {/* Transparent tap-to-expand overlay only when media is active */}
                    {(currentSong || previewDemoMedia?.mediaUrl) && (
                      <button
                        type="button"
                        onClick={() => switchScreenWithSync('player')}
                        aria-label="Phóng to khung hình 16:9"
                        className="absolute inset-0 z-10 bg-transparent focus:outline-none cursor-pointer"
                      />
                    )}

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

                  {/* EXACT 6 CONTROL BUTTONS LEFT TO RIGHT (icon only):
                      1. Phát/Dừng (1 button) | 2. Qua bài | 3. Phát lại | 4. Lời (Track 1/2) | 5. Giảm | 6. Tăng */}
                  <div className="grid grid-cols-6 gap-1.5 shrink-0">
                    <button
                      type="button"
                      data-ui-el="ctrlPlay"
                      onClick={onTogglePlay}
                      style={{ backgroundColor: settings.accentColor }}
                      title={isPlaying ? 'Dừng' : 'Phát'}
                      aria-label={isPlaying ? 'Dừng' : 'Phát'}
                      className="flex items-center justify-center rounded-lg py-2.5 px-1 text-white hover:opacity-95 active:scale-95 transition"
                    >
                      {isPlaying ? <Pause size={18} /> : <Play size={18} />}
                    </button>

                    <button
                      type="button"
                      data-ui-el="ctrlNext"
                      onClick={onNextSong}
                      title="Qua bài"
                      aria-label="Qua bài"
                      className="flex items-center justify-center rounded-lg bg-[#0B0D10]/90 py-2.5 px-1 text-slate-200 ring-1 ring-white/10 hover:bg-white/10 hover:text-white active:scale-95 transition"
                    >
                      <SkipForward size={18} />
                    </button>

                    <button
                      type="button"
                      data-ui-el="ctrlReplay"
                      onClick={onReplay}
                      title="Phát lại từ đầu"
                      aria-label="Phát lại từ đầu"
                      className="flex items-center justify-center rounded-lg bg-[#0B0D10]/90 py-2.5 px-1 text-slate-200 ring-1 ring-white/10 hover:bg-white/10 hover:text-white active:scale-95 transition"
                    >
                      <RotateCcw size={18} />
                    </button>

                    <button
                      type="button"
                      data-ui-el="ctrlVocal"
                      onClick={handleToggleVocalWithOsd}
                      disabled={currentSong?.sourceType !== 'SERVER'}
                      title={
                        currentSong?.sourceType === 'SERVER'
                          ? vocalOn
                            ? 'Lời T2 (Chuyển Beat T1)'
                            : 'Beat T1 (Chuyển Lời T2)'
                          : 'Chỉ dùng khi phát bài trong mục KARAOKE (Server)'
                      }
                      aria-label="Chuyển Track lời / beat"
                      className={`flex items-center justify-center rounded-lg py-2.5 px-1 ring-1 ring-white/10 active:scale-95 transition disabled:opacity-40 disabled:cursor-not-allowed ${
                        currentSong?.sourceType === 'SERVER' && vocalOn
                          ? 'bg-white/15 text-white'
                          : 'bg-[#0B0D10]/90 text-slate-200 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      {vocalOn && currentSong?.sourceType === 'SERVER' ? (
                        <Mic size={18} />
                      ) : (
                        <MicOff size={18} />
                      )}
                    </button>

                    <button
                      type="button"
                      data-ui-el="ctrlVolDown"
                      onClick={handleVolumeDownWithOsd}
                      title="Giảm âm lượng"
                      aria-label="Giảm âm lượng"
                      className="flex items-center justify-center rounded-lg bg-[#0B0D10]/90 py-2.5 px-1 text-slate-200 ring-1 ring-white/10 hover:bg-white/10 hover:text-white active:scale-95 transition"
                    >
                      <Volume1 size={18} />
                    </button>

                    <button
                      type="button"
                      data-ui-el="ctrlVolUp"
                      onClick={handleVolumeUpWithOsd}
                      title="Tăng âm lượng"
                      aria-label="Tăng âm lượng"
                      className="flex items-center justify-center rounded-lg bg-[#0B0D10]/90 py-2.5 px-1 text-slate-200 ring-1 ring-white/10 hover:bg-white/10 hover:text-white active:scale-95 transition"
                    >
                      <Volume2 size={18} />
                    </button>
                  </div>

                  {/* ALWAYS-VISIBLE NEXT-UP QUEUE BOX */}
                  <div
                    data-ui-el="queueBox"
                    className="flex flex-1 min-h-0 flex-col rounded-lg bg-[#0B0D10]/85 p-2.5 ring-1 ring-white/10 overflow-hidden"
                  >
                    <div className="mb-1 flex items-center border-b border-white/10 pb-1 text-[11px]">
                      <span className="font-display font-semibold text-white truncate">
                        {t.nextUpTitle} ({queue.length})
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
                              {idx > 0 && !inAppSettings.disallowPrioritize && (
                                <button
                                  type="button"
                                  onClick={() => onPrioritizeQueue(song.id)}
                                  title="Ưu tiên lên đầu"
                                  className="rounded-md bg-white/8 px-2 py-1 text-[10px] font-medium text-slate-200 ring-1 ring-white/10 hover:bg-white/15 hover:text-white transition whitespace-nowrap"
                                >
                                  {t.prioritizeBtn}
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => onRemoveQueue(song.id)}
                                title="Xóa khỏi danh sách phát tiếp theo"
                                className="rounded-md bg-rose-500/12 px-2 py-1 text-[10px] font-medium text-rose-300 ring-1 ring-rose-500/25 hover:bg-rose-500/25 hover:text-rose-200 transition whitespace-nowrap"
                              >
                                {t.removeBtn}
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Greeting marquee renders exclusively on the TV Out HDMI screen */}

              {copyrightSkipNotice && (
                <div className="pointer-events-none absolute inset-x-0 top-1/2 z-40 flex -translate-y-1/2 justify-center px-6">
                  <div className="rounded-xl bg-black/90 px-5 py-3 text-center text-xs sm:text-sm font-semibold text-amber-300 ring-1 ring-amber-400/50 shadow-2xl">
                    {copyrightSkipNotice}
                  </div>
                </div>
              )}

              {scorePopup !== null && <ScoreStageOverlay score={scorePopup} />}

              {/* QR code is rendered exclusively at the top-left of the TV Out HDMI screen */}

              {standbyActive && (
                <div
                  onClick={() => setStandbyActive(false)}
                  className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-black text-center cursor-pointer"
                >
                  <div className="text-lg font-bold text-slate-300">
                    Chế độ chờ Standby
                  </div>
                  <div className="mt-1 text-xs text-slate-500">
                    Chạm vào màn hình để bật lại ứng dụng
                  </div>
                </div>
              )}

              {showInAppSettings && (
                <InAppSettingsOverlay
                  value={inAppSettings}
                  accentColor={settings.accentColor}
                  onChange={setInAppSettings}
                  onClose={() => {
                    setShowInAppSettings(false);
                    window.dispatchEvent(new CustomEvent('kbox-greeting-trigger'));
                  }}
                  onExitToLauncher={() => onChangeScreenMode('boot')}
                  onStandby={() => {
                    setShowInAppSettings(false);
                    setStandbyActive(true);
                  }}
                />
              )}
            </div>
          )}

          {/* MODE 3: DUAL-SOURCE PLAYER DEMO */}
          {screenMode === 'player' && (
            <div className="relative flex h-full w-full flex-col bg-[#07080B]">
              {!currentSong ? (
                <div className="group relative flex flex-1 min-h-0 flex-col items-center justify-center overflow-hidden bg-black">
                  {tvBanners.length > 0 ? (
                    <>
                      <img
                        key={`tv-banner-${tvBanners[tvBannerIndex % tvBanners.length].id}`}
                        src={tvBanners[tvBannerIndex % tvBanners.length].mediaUrl}
                        alt={tvBanners[tvBannerIndex % tvBanners.length].title}
                        className="h-full w-full bg-black object-contain transition-opacity duration-500"
                      />
                      <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent px-5 pb-4 pt-10 flex items-end justify-between gap-3">
                        <div className="min-w-0">
                          <div className="truncate font-display text-sm sm:text-lg font-bold text-white drop-shadow">
                            {tvBanners[tvBannerIndex % tvBanners.length].title}
                          </div>
                        </div>
                        {tvBanners.length > 1 && (
                          <span className="font-mono text-[11px] tabular-nums text-slate-200 bg-black/50 px-2 py-0.5 rounded shrink-0">
                            {(tvBannerIndex % tvBanners.length) + 1} / {tvBanners.length}
                          </span>
                        )}
                      </div>
                    </>
                  ) : (
                    <div className="flex flex-col items-center justify-center gap-3 p-6 text-center">
                      <ImageIcon size={28} className="text-slate-500" />
                      <div className="text-sm font-medium text-slate-200">
                        Chưa có hình ảnh banner bài nhạc mới cho màn hình TV.
                      </div>
                      {onOpenBannerCatalog && (
                        <button
                          type="button"
                          onClick={onOpenBannerCatalog}
                          style={{ backgroundColor: settings.accentColor }}
                          className="rounded-lg px-4 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0 hover:opacity-95"
                        >
                          + Thêm Banner trong Kho video
                        </button>
                      )}
                    </div>
                  )}
                  <KaraokeEffectOverlay
                    effect={activeEffect}
                    opacity={effectOpacity}
                    isPlaying={tvBannerPlaying}
                    className="z-[5]"
                  />
                </div>
              ) : currentSong.sourceType === 'YOUTUBE' ? (() => {
                const useExo =
                  ytPlayerConfig.mode === 'exoplayer' || autoFallbackActive;
                const exoUrl =
                  currentSong.fallbackMediaUrl?.trim() ||
                  ytPlayerConfig.defaultFallbackUrl.trim();
                return (
                <div className="group relative flex-1 min-h-0 bg-black overflow-hidden">
                  {useExo ? (
                    exoUrl ? (
                      <>
                        <video
                          ref={videoRef}
                          key={`full-exo-${exoUrl}`}
                          src={exoUrl}
                          autoPlay={isPlaying}
                          playsInline
                          controls={false}
                          className="h-full w-full bg-black object-contain pointer-events-none"
                          onEnded={onNextSong}
                        />
                        <div className="pointer-events-none absolute top-3 left-3 z-[6] flex items-center gap-1.5 rounded-md bg-black/75 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 ring-1 ring-emerald-400/30">
                          <span>ExoPlayer dự phòng</span>
                          {autoFallbackActive && (
                            <span className="text-slate-300 font-normal">
                              · Tự chuyển do YouTube bị chặn
                            </span>
                          )}
                        </div>
                      </>
                    ) : (
                      <div className="relative z-20 flex h-full w-full flex-col items-center justify-center gap-3 bg-[#090B10] p-6 text-center">
                        <div className="text-sm font-semibold text-amber-300">
                          ExoPlayer dự phòng chưa có link MP4 / HLS
                        </div>
                        <div className="max-w-md text-xs text-slate-400">
                          Vào mục Kho video → YouTube để thêm link luồng dự phòng mặc định hoặc riêng cho bài hát này.
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const next: YoutubePlayerModeConfig = {
                              ...ytPlayerConfig,
                              mode: 'youtube',
                            };
                            setYtPlayerConfig(next);
                            saveYoutubePlayerConfig(next);
                            setAutoFallbackActive(false);
                          }}
                          style={{ backgroundColor: settings.accentColor }}
                          className="rounded-lg px-4 py-2 text-xs font-semibold text-white hover:opacity-95 transition"
                        >
                          Chuyển về Mặc định YouTube
                        </button>
                      </div>
                    )
                  ) : isPlaying ? (
                    <div className="relative h-full w-full overflow-hidden bg-[#090C11]">
                      {videoPosterUrl && (
                        <img
                          src={videoPosterUrl}
                          alt=""
                          className="pointer-events-none absolute inset-0 h-full w-full object-cover"
                        />
                      )}
                      <iframe
                        ref={ytFrameRef}
                        key={`full-${currentSong.youtubeId}-${youtubeSeekStart}-${replayToken}`}
                        onLoad={(e) => handleYoutubeIframeLoad(e.currentTarget)}
                        className="pointer-events-none absolute inset-0 h-full w-full"
                        src={`https://www.youtube-nocookie.com/embed/${
                          currentSong.youtubeId || 'Zzn9-ATB9aU'
                        }?autoplay=1&start=${youtubeSeekStart}&controls=0&rel=0&modestbranding=1&cc_load_policy=0&cc_lang_pref=none&iv_load_policy=3&fs=0&disablekb=1&enablejsapi=1&playsinline=1${youtubeOriginParam}`}
                        title={currentSong.title}
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                      />
                    </div>
                  ) : (
                    <img
                      src={
                        (videoPosterUrl
                          ? videoPosterUrl
                          : !ytThumbErr && currentSong.youtubeId.trim()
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
                  {!(useExo && !exoUrl) && (
                    <button
                      type="button"
                      onClick={() => switchScreenWithSync('home')}
                      aria-label="Thu nhỏ khung hình"
                      className="absolute inset-0 z-10 bg-transparent focus:outline-none cursor-pointer"
                    />
                  )}
                </div>
                );
              })() : currentSong.sourceType === 'SOUNDCLOUD' && isSoundCloudUrl(currentSong.mediaUrl) ? (
                <div className="group relative flex-1 min-h-0 overflow-hidden bg-black">
                  <iframe
                    key={`full-sc-${currentSong.mediaUrl}-${replayToken}-${isPlaying ? 'p' : 's'}`}
                    title={currentSong.title}
                    className="pointer-events-none absolute inset-0 h-full w-full border-0 opacity-0"
                    allow="autoplay"
                    src={`https://w.soundcloud.com/player/?url=${encodeURIComponent(
                      currentSong.mediaUrl.trim()
                    )}&auto_play=${
                      isPlaying ? 'true' : 'false'
                    }&buying=false&liking=false&sharing=false&download=false&show_comments=false&show_playcount=false&show_user=false&show_artwork=false&show_reposts=false&show_teaser=false&hide_related=true&visual=false`}
                  />
                  <CleanSoundCloudStage
                    title={currentSong.title}
                    singer={currentSong.singer}
                    artworkUrl={currentSong.thumbnailUrl}
                    fallbackBackdropUrl={activeWallpaper ?? undefined}
                    accentColor={inAppSettings.tabColors?.soundcloud || '#F97316'}
                    isPlaying={isPlaying}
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
              ) : currentSong.mediaUrl.trim() ? (
                <div className="group relative flex-1 min-h-0 overflow-hidden bg-black">
                  <video
                    ref={videoRef}
                    key={`full-vid-${currentSong.mediaUrl}`}
                    src={currentSong.mediaUrl}
                    poster={videoPosterUrl || undefined}
                    autoPlay={isPlaying}
                    playsInline
                    onLoadedMetadata={(e) => {
                      if (pendingVideoTimeRef.current !== null) {
                        e.currentTarget.currentTime = pendingVideoTimeRef.current;
                        pendingVideoTimeRef.current = null;
                      }
                      e.currentTarget.volume = Math.max(0, Math.min(1, volume / 100));
                      if (isPlaying) e.currentTarget.play().catch(() => {});
                    }}
                    onLoadedData={(e) => {
                      if (e.currentTarget.videoWidth === 0) {
                        setVideoError(
                          'Không hiển thị được hình (video có thể là H.265/HEVC hoặc 10-bit). Hãy chuyển sang H.264 (yuv420p).'
                        );
                      } else {
                        setVideoError(null);
                      }
                    }}
                    onError={() => {
                      const url = currentSong.mediaUrl.trim();
                      if (url.startsWith('blob:')) {
                        setVideoError(
                          'Liên kết file cục bộ đã hết hạn (do tải lại trang). Vui lòng import lại file video.'
                        );
                      } else if (/^https?:\/\/192\.168\.|^https?:\/\/127\./i.test(url)) {
                        setVideoError(`Không kết nối được tới máy chủ video: ${url}`);
                      } else {
                        setVideoError(
                          'Không phát được video (sai đường dẫn, bị chặn hoặc định dạng codec không hỗ trợ).'
                        );
                      }
                    }}
                    onTimeUpdate={(e) => setElapsed(e.currentTarget.currentTime)}
                    className="h-full w-full bg-black object-contain"
                  />
                  {videoError && (
                    <div className="pointer-events-none absolute inset-0 z-[8] flex items-center justify-center bg-black/85 p-6 text-center">
                      <p className="max-w-md text-xs sm:text-sm leading-relaxed text-amber-300">
                        {videoError}
                      </p>
                    </div>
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

              {/* Bottom bar inside Player Mode: distinct Play/Pause for TV Output media vs seek bar for active song */}
              <div className="flex items-center gap-3 border-t border-white/10 bg-[#0A0D12] px-3 sm:px-4 py-2 text-xs">
                {currentSong ? (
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
                ) : (
                  <div className="flex flex-1 items-center gap-2 min-w-0">
                    {tvBanners.length > 1 && onToggleTvBannerPlay && (
                      <>
                        <button
                          type="button"
                          onClick={onToggleTvBannerPlay}
                          style={{ backgroundColor: settings.accentColor }}
                          className="inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-[11px] font-semibold text-white hover:opacity-95 whitespace-nowrap shrink-0"
                        >
                          {tvBannerPlaying ? <Pause size={13} /> : <Play size={13} />}
                          <span>{tvBannerPlaying ? 'Dừng chuyển' : 'Chạy banner'}</span>
                        </button>
                        <div className="inline-flex items-center rounded-md bg-white/8 text-slate-200 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              setTvBannerIndex(
                                (i) => (i - 1 + tvBanners.length) % tvBanners.length
                              )
                            }
                            aria-label="Banner trước"
                            className="px-1.5 py-1 hover:bg-white/15 rounded-l-md"
                          >
                            <ChevronLeft size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setTvBannerIndex((i) => (i + 1) % tvBanners.length)
                            }
                            aria-label="Banner sau"
                            className="px-1.5 py-1 hover:bg-white/15 rounded-r-md"
                          >
                            <ChevronRight size={13} />
                          </button>
                        </div>
                      </>
                    )}
                    <span className="truncate text-[11px] text-slate-400">
                      {tvBanners.length > 0
                        ? `Banner TV: ${tvBanners[tvBannerIndex % tvBanners.length].title}`
                        : 'Chưa có Banner TV bài mới'}
                    </span>
                  </div>
                )}

                {currentSong?.sourceType === 'SERVER' && (
                  <div className="flex items-center rounded-md bg-white/5 text-slate-200 shrink-0 ml-auto">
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
              </div>
            </div>
          )}
          {/* In-frame virtual keyboard when fullscreen settings or non-home screen is active */}
          {(showInAppSettings || screenMode !== 'home') && (
            <VirtualKeyboardDock
              accentColor={settings.accentColor}
              embedded
              placement="floating"
              scopeRef={tvFrameRef}
            />
          )}

          {/* Pre-App Boot Loader with top-left emblem & data-loading notice and bottom-left version/update banner */}
          {appBootActive && screenMode !== 'boot' && (
            <div className="absolute inset-0 z-50 overflow-hidden bg-[#06090F]">
              {/* Subtle radial glow framing the top-left loader */}
              <div
                className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full opacity-25 blur-3xl"
                style={{ backgroundColor: settings.accentColor }}
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-white/[0.03] via-transparent to-black/50" />

              {/* Top-left emblem image + loading data notification */}
              <div className="absolute left-5 top-5 flex items-center gap-3.5 rounded-xl bg-black/45 px-3.5 py-2.5 ring-1 ring-white/15 backdrop-blur-md shadow-xl">
                <div className="relative shrink-0">
                  <SquareAppIcon config={appIcon} size={compact ? 42 : 52} />
                  <div
                    className="pointer-events-none absolute -bottom-1 -right-1 h-4 w-4 rounded-full border-2 border-[#06090F] border-t-amber-400 animate-spin"
                    style={{ borderTopColor: settings.accentColor }}
                  />
                </div>
                <div className="flex flex-col gap-1 min-w-[170px] sm:min-w-[215px]">
                  <div className="flex items-center gap-2">
                    <span className="text-xs sm:text-sm font-bold text-white tracking-wide">
                      Đang truy cập vào dữ liệu...
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/12">
                    <div
                      className="h-full rounded-full transition-all duration-100"
                      style={{
                        width: `${appBootProgress}%`,
                        backgroundColor: settings.accentColor,
                      }}
                    />
                  </div>
                  <div className="text-[10px] font-medium text-slate-300 tabular-nums">
                    {appBootRemSec > 0
                      ? `Đang đồng bộ hệ thống · ${appBootProgress}% (${appBootRemSec}s)`
                      : 'Hoàn tất truy cập dữ liệu!'}
                  </div>
                </div>
              </div>

              {/* Understated centered brand watermark */}
              <div className="pointer-events-none flex h-full w-full flex-col items-center justify-center opacity-20 select-none">
                <div className="font-display text-3xl sm:text-5xl font-black tracking-[0.2em] text-white">
                  KBOX
                </div>
                <div className="mt-1 text-[10px] sm:text-xs font-semibold uppercase tracking-[0.35em] text-slate-400">
                  {appIcon.appName || 'KaraokeBox Studio'}
                </div>
              </div>

              {/* Bottom-left version & new update notice */}
              <div className="pointer-events-none absolute bottom-4 left-5 flex flex-wrap items-center gap-1.5 rounded-lg bg-black/50 px-3 py-1.5 ring-1 ring-white/10 backdrop-blur-sm">
                <span className="text-[11px] sm:text-xs font-bold tracking-wide text-slate-100">
                  KBOX 3.68.9
                </span>
                {bootUpdateVersion && (
                  <span className="text-[11px] sm:text-xs font-bold tracking-wide text-amber-300">
                    (CẬP NHẬT ỨNG DỤNG {bootUpdateVersion})
                  </span>
                )}
              </div>
            </div>
          )}
          {/* Remote Access Activation Gate (requires approval in Access Manager app before entering KBOX) */}
          <KboxActivationGate
            active={!compact && screenMode !== 'boot'}
            accentColor={settings.accentColor}
          />
          {/* Frame-level vertical Volume OSD on the right edge (visible in home, player, and when triggered by KBOX Remote Control) */}
          {showVolumeOsd && screenMode !== 'boot' && (
            <div className="pointer-events-none absolute right-3 top-1/2 z-[60] -translate-y-1/2">
              <div className="flex flex-col items-center gap-2 rounded-xl bg-[#0B0D10]/90 px-2.5 py-3 ring-1 ring-white/20 backdrop-blur-md shadow-2xl">
                <span className="font-mono text-[11px] font-bold tabular-nums text-white leading-none">
                  {volume}%
                </span>
                <div className="relative h-28 w-2 overflow-hidden rounded-full bg-white/20">
                  <div
                    className="absolute inset-x-0 bottom-0 rounded-full transition-all duration-150"
                    style={{
                      height: `${Math.max(0, Math.min(100, volume))}%`,
                      backgroundColor: settings.accentColor,
                    }}
                  />
                </div>
                {volume <= 0 ? (
                  <VolumeX size={14} className="shrink-0 text-slate-300" />
                ) : volume < 50 ? (
                  <Volume1 size={14} className="shrink-0 text-white" />
                ) : (
                  <Volume2 size={14} className="shrink-0 text-white" />
                )}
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
              onClick={() => {
                if (screenMode === 'boot' && mode.id === 'home') {
                  launchAppWithSplash();
                } else {
                  onChangeScreenMode(mode.id);
                }
              }}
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
          <button
            type="button"
            onClick={launchAppWithSplash}
            className="rounded-md px-2.5 py-1.5 text-xs font-medium text-amber-300 hover:bg-white/10 transition-colors whitespace-nowrap shrink-0"
            title="Xem màn hình Load Bootloader"
          >
            Load Boot
          </button>
        </div>

        <div className="text-xs text-slate-400 tabular-nums">
          {screenMode === 'boot'
            ? 'Màn hình khởi động · 1 Icon Karaoke'
            : screenMode === 'home'
            ? `Chờ phát: ${queue.length} bài`
            : currentSong
            ? 'Đang phát bài hát 16:9'
            : `Banner TV (${tvBanners.length})`}
        </div>
      </div>
    </div>
  );
}
