import {
  Download,
  ShieldCheck,
  Smartphone,
  Tv,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { DemoSettingsPanel } from './components/DemoSettingsPanel';
import { IconEditorPanel } from './components/IconEditorPanel';
import { SongCatalogPanel, type CatalogFilter } from './components/SongCatalogPanel';
import { TVOutMonitor } from './components/TVOutMonitor';
import { TVPreviewStage } from './components/TVPreviewStage';
import { VirtualKeyboardDock } from './components/VirtualKeyboardDock';
import { DEFAULT_SOUNDCLOUD_SONGS, DEFAULT_STATE } from './data/defaults';
import { BUILTIN_EFFECTS } from './data/effects';
import type {
  AppStudioState,
  CustomStageMedia,
  DemoSong,
  KaraokeEffectItem,
  StudioTab,
  TvBannerItem,
  TVScreenMode,
} from './types';
import { exportConfigJson } from './utils/exportAssets';
import {
  deleteLocalMediaFile,
  getAllLocalMediaUrls,
  PREVIEW_DEMO_MEDIA_ID,
  pruneLocalMediaExcept,
  saveLocalMediaBatch,
} from './utils/localMediaStore';
import {
  publishSimulatorState,
  REMOTE_CHANNEL_NAME,
  type RemoteCommandPayload,
} from './utils/remoteSync';
import { loadInAppGeneralSettings } from './components/InAppSettingsOverlay';

const STORAGE_KEY = 'karaoke_box_studio_v1';
const QUEUE_KEY = 'karaoke_box_queue_v1';
const FAV_KEY = 'karaoke_box_favorites_v1';
const EFFECT_KEY = 'karaoke_box_effects_v1';
const STAGE_MEDIA_KEY = 'karaoke_box_stage_media_v1';

interface PersistedStageMedia {
  previewDemoMedia: CustomStageMedia | null;
  tvBanners: TvBannerItem[];
}

function loadInitialStageMedia(): PersistedStageMedia {
  try {
    const raw = localStorage.getItem(STAGE_MEDIA_KEY);
    if (!raw) return { previewDemoMedia: null, tvBanners: [] };
    const parsed = JSON.parse(raw) as Partial<PersistedStageMedia>;
    return {
      previewDemoMedia: parsed.previewDemoMedia ?? null,
      tvBanners: Array.isArray(parsed.tvBanners) ? parsed.tvBanners : [],
    };
  } catch {
    return { previewDemoMedia: null, tvBanners: [] };
  }
}

const DEFAULT_QUEUE_IDS = ['song-2', 'song-6', 'song-1', 'song-11'];
const DEFAULT_FAV_IDS = ['song-2', 'song-6', 'song-11', 'song-4'];

interface PersistedEffects {
  activeEffectId: string;
  effectOpacity: number;
  customEffects: KaraokeEffectItem[];
}

function loadInitialEffects(): PersistedEffects {
  try {
    const raw = localStorage.getItem(EFFECT_KEY);
    if (!raw) {
      return { activeEffectId: 'fx-none', effectOpacity: 80, customEffects: [] };
    }
    const parsed = JSON.parse(raw) as Partial<PersistedEffects>;
    const customEffects = Array.isArray(parsed.customEffects)
      ? parsed.customEffects.filter(
          (fx) => fx && typeof fx.mediaUrl === 'string' && !fx.mediaUrl.startsWith('blob:')
        )
      : [];
    return {
      activeEffectId:
        typeof parsed.activeEffectId === 'string' ? parsed.activeEffectId : 'fx-none',
      effectOpacity:
        typeof parsed.effectOpacity === 'number'
          ? Math.max(15, Math.min(100, parsed.effectOpacity))
          : 80,
      customEffects,
    };
  } catch {
    return { activeEffectId: 'fx-none', effectOpacity: 80, customEffects: [] };
  }
}

function loadInitialState(): AppStudioState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        ...DEFAULT_STATE,
        songs: [...DEFAULT_STATE.songs, ...DEFAULT_SOUNDCLOUD_SONGS],
      };
    }
    const parsed = JSON.parse(raw) as Partial<AppStudioState>;
    // Ensure older saved songs preserve youtubeCategory tags
    let songs =
      Array.isArray(parsed.songs) && parsed.songs.length > 0
        ? parsed.songs.map((s) =>
            s.sourceType === 'YOUTUBE' && !s.youtubeCategory
              ? { ...s, youtubeCategory: 'KARAOKE' as const }
              : s
          )
        : DEFAULT_STATE.songs;
    // Seed any missing default SoundCloud tracks into existing saved catalogs
    const existingIds = new Set(songs.map((s) => s.id));
    const missingSc = DEFAULT_SOUNDCLOUD_SONGS.filter((sc) => !existingIds.has(sc.id));
    if (missingSc.length > 0) {
      songs = [...songs, ...missingSc];
    }
    return {
      appIcon: { ...DEFAULT_STATE.appIcon, ...(parsed.appIcon ?? {}) },
      tiles:
        Array.isArray(parsed.tiles) && parsed.tiles.length > 0
          ? parsed.tiles
          : DEFAULT_STATE.tiles,
      settings: { ...DEFAULT_STATE.settings, ...(parsed.settings ?? {}) },
      songs,
    };
  } catch {
    return DEFAULT_STATE;
  }
}

function loadStringArray(key: string, fallback: string[]): string[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

const NAV_ITEMS: { id: StudioTab; label: string }[] = [
  { id: 'preview', label: 'Xem trước TV' },
  { id: 'icons', label: 'Chỉnh sửa icon' },
  { id: 'settings', label: 'Thiết lập demo' },
  { id: 'catalog', label: 'Kho video' },
];

export default function App() {
  const [state, setState] = useState<AppStudioState>(loadInitialState);
  const [activeTab, setActiveTab] = useState<StudioTab>('preview');
  const [screenMode, setScreenMode] = useState<TVScreenMode>('home');
  const [catalogFilter, setCatalogFilter] = useState<CatalogFilter>('ALL');

  const [searchQuery, setSearchQuery] = useState('KARAOKE ');

  const [queueIds, setQueueIds] = useState<string[]>(() =>
    loadStringArray(QUEUE_KEY, DEFAULT_QUEUE_IDS)
  );
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() =>
    loadStringArray(FAV_KEY, DEFAULT_FAV_IDS)
  );
  const [currentSongId, setCurrentSongId] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [vocalOn, setVocalOn] = useState(state.settings.defaultVocalOn);
  const [volume, setVolume] = useState(80);
  const [replayToken, setReplayToken] = useState(0);
  const [toast, setToast] = useState<string | null>(null);

  const initialStageMedia = useMemo(() => loadInitialStageMedia(), []);
  const [previewDemoMedia, setPreviewDemoMedia] = useState<CustomStageMedia | null>(
    initialStageMedia.previewDemoMedia
  );
  const [tvBanners, setTvBanners] = useState<TvBannerItem[]>(initialStageMedia.tvBanners);
  const [tvBannerPlaying, setTvBannerPlaying] = useState(true);
  const [showTvOut, setShowTvOut] = useState<boolean>(() => {
    try {
      const raw = localStorage.getItem('karaoke_box_show_tv_out_v1');
      return raw === null ? true : raw === 'true';
    } catch {
      return true;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('karaoke_box_show_tv_out_v1', String(showTvOut));
    } catch {
      // ignore
    }
  }, [showTvOut]);

  const initialEffects = useMemo(() => loadInitialEffects(), []);
  const [activeEffectId, setActiveEffectId] = useState<string>(initialEffects.activeEffectId);
  const [effectOpacity, setEffectOpacity] = useState<number>(initialEffects.effectOpacity);
  const [customEffects, setCustomEffects] = useState<KaraokeEffectItem[]>(
    initialEffects.customEffects
  );

  const notify = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 2800);
    return () => clearTimeout(timer);
  }, [toast]);

  // Persist stage media metadata (actual local files live in IndexedDB)
  useEffect(() => {
    try {
      localStorage.setItem(
        STAGE_MEDIA_KEY,
        JSON.stringify({ previewDemoMedia, tvBanners })
      );
    } catch {
      // ignore
    }
  }, [previewDemoMedia, tvBanners]);

  // Rehydrate locally imported video/audio/banner blobs from IndexedDB on startup
  useEffect(() => {
    let active = true;
    getAllLocalMediaUrls().then((urlMap) => {
      if (!active || Object.keys(urlMap).length === 0) return;
      if (urlMap[PREVIEW_DEMO_MEDIA_ID]) {
        setPreviewDemoMedia((prev) =>
          prev ? { ...prev, mediaUrl: urlMap[PREVIEW_DEMO_MEDIA_ID], isStoredLocal: true } : prev
        );
      }
      setTvBanners((prev) => {
        let changed = false;
        const next = prev.map((b) => {
          const fresh = urlMap[b.id];
          if (fresh && b.mediaUrl !== fresh) {
            changed = true;
            return { ...b, mediaUrl: fresh, isStoredLocal: true };
          }
          return b;
        });
        return changed ? next : prev;
      });
      setState((prev) => {
        let changed = false;
        const songs = prev.songs.map((s) => {
          const freshUrl = urlMap[s.id];
          if (freshUrl && s.mediaUrl !== freshUrl) {
            changed = true;
            return { ...s, mediaUrl: freshUrl };
          }
          return s;
        });
        return changed ? { ...prev, songs } : prev;
      });
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota overflow if large custom images uploaded
    }
  }, [state]);

  useEffect(() => {
    try {
      localStorage.setItem(QUEUE_KEY, JSON.stringify(queueIds));
    } catch {
      // ignore
    }
  }, [queueIds]);

  useEffect(() => {
    try {
      localStorage.setItem(FAV_KEY, JSON.stringify(favoriteIds));
    } catch {
      // ignore
    }
  }, [favoriteIds]);

  useEffect(() => {
    try {
      const persistCustom = customEffects.filter(
        (fx) => !fx.mediaUrl || !fx.mediaUrl.startsWith('blob:')
      );
      localStorage.setItem(
        EFFECT_KEY,
        JSON.stringify({
          activeEffectId: persistCustom.some((c) => c.id === activeEffectId) ||
            BUILTIN_EFFECTS.some((b) => b.id === activeEffectId)
            ? activeEffectId
            : 'fx-none',
          effectOpacity,
          customEffects: persistCustom,
        })
      );
    } catch {
      // ignore storage quota errors
    }
  }, [activeEffectId, effectOpacity, customEffects]);

  const allEffects = useMemo(
    () => [...BUILTIN_EFFECTS, ...customEffects],
    [customEffects]
  );

  const handleSelectEffect = useCallback(
    (id: string) => {
      setActiveEffectId(id);
      const found = [...BUILTIN_EFFECTS, ...customEffects].find((fx) => fx.id === id);
      if (found) {
        notify(
          found.builtinId === 'none'
            ? 'Đã tắt hiệu ứng nền.'
            : `Đã bật hiệu ứng: ${found.name}`
        );
      }
    },
    [customEffects, notify]
  );

  const handleAddCustomEffect = useCallback(
    (effect: KaraokeEffectItem) => {
      setCustomEffects((prev) => [...prev, effect]);
      setActiveEffectId(effect.id);
      notify(`Đã thêm & bật hiệu ứng: ${effect.name}`);
    },
    [notify]
  );

  const handleDeleteCustomEffect = useCallback(
    (id: string) => {
      setCustomEffects((prev) => {
        const target = prev.find((fx) => fx.id === id);
        if (target?.mediaUrl?.startsWith('blob:')) {
          URL.revokeObjectURL(target.mediaUrl);
        }
        return prev.filter((fx) => fx.id !== id);
      });
      setActiveEffectId((cur) => (cur === id ? 'fx-none' : cur));
      notify('Đã xóa hiệu ứng tùy chỉnh.');
    },
    [notify]
  );

  const queue = useMemo(
    () =>
      queueIds
        .map((id) => state.songs.find((s) => s.id === id))
        .filter((s): s is DemoSong => Boolean(s)),
    [queueIds, state.songs]
  );

  const handleSetPreviewDemoMedia = useCallback(
    (media: CustomStageMedia | null, file?: File) => {
      if (!media) {
        void deleteLocalMediaFile(PREVIEW_DEMO_MEDIA_ID);
        setPreviewDemoMedia((prev) => {
          if (prev?.mediaUrl?.startsWith('blob:')) URL.revokeObjectURL(prev.mediaUrl);
          return null;
        });
        notify('Đã xóa Video / Ảnh Demo (khung nhỏ).');
        return;
      }
      setPreviewDemoMedia((prev) => {
        if (prev?.mediaUrl?.startsWith('blob:') && prev.mediaUrl !== media.mediaUrl) {
          URL.revokeObjectURL(prev.mediaUrl);
        }
        return media;
      });
      if (file) {
        void saveLocalMediaBatch([{ songId: PREVIEW_DEMO_MEDIA_ID, file }]).then(
          ({ failedCount }) => {
            notify(
              failedCount > 0
                ? 'Đã chọn Demo nhưng vượt dung lượng bộ nhớ trình duyệt.'
                : `Đã lưu ${media.kind === 'image' ? 'ảnh' : 'video'} Demo cho khung preview nhỏ.`
            );
          }
        );
      } else {
        void deleteLocalMediaFile(PREVIEW_DEMO_MEDIA_ID);
        notify(`Đã cập nhật ${media.kind === 'image' ? 'ảnh' : 'video'} Demo (khung nhỏ).`);
      }
    },
    [notify]
  );

  const handleAddTvBanners = useCallback(
    (items: TvBannerItem[], fileMap?: Record<string, File>) => {
      if (items.length === 0) return;
      setTvBanners((prev) => [...items, ...prev]);
      const entries = fileMap
        ? items
            .filter((b) => fileMap[b.id])
            .map((b) => ({ songId: b.id, file: fileMap[b.id] }))
        : [];
      if (entries.length > 0) {
        void saveLocalMediaBatch(entries).then(({ savedIds, failedCount }) => {
          notify(
            failedCount > 0
              ? `Đã lưu ${savedIds.length} banner; ${failedCount} ảnh vượt dung lượng bộ nhớ.`
              : `Đã thêm & lưu ${savedIds.length} ảnh Banner TV.`
          );
        });
      } else {
        notify(`Đã thêm ${items.length} banner bài hát mới cho TV.`);
      }
    },
    [notify]
  );

  const handleDeleteTvBanner = useCallback(
    (id: string) => {
      void deleteLocalMediaFile(id);
      setTvBanners((prev) => {
        const target = prev.find((b) => b.id === id);
        if (target?.mediaUrl?.startsWith('blob:')) URL.revokeObjectURL(target.mediaUrl);
        return prev.filter((b) => b.id !== id);
      });
      notify('Đã xóa ảnh Banner TV.');
    },
    [notify]
  );

  const currentSong = useMemo(
    () => (currentSongId ? state.songs.find((s) => s.id === currentSongId) ?? null : null),
    [currentSongId, state.songs]
  );

  const playSongNow = useCallback(
    (song: DemoSong) => {
      setState((prev) => {
        if (prev.songs.some((s) => s.id === song.id)) return prev;
        return { ...prev, songs: [song, ...prev.songs] };
      });
      setCurrentSongId(song.id);
      setIsPlaying(true);
      setScreenMode('player');
      setActiveTab('preview');
      notify(
        `Đang phát (${
          song.sourceType === 'SERVER'
            ? 'Kho Server'
            : song.sourceType === 'SOUNDCLOUD'
            ? 'SoundCloud'
            : 'YouTube'
        }): ${song.title}`
      );
    },
    [notify]
  );

  const handleNextSong = useCallback(() => {
    if (queue.length > 0) {
      const [next, ...rest] = queue;
      setCurrentSongId(next.id);
      setQueueIds(rest.map((s) => s.id));
      setIsPlaying(true);
      notify(`Chuyển bài: ${next.title}`);
    } else {
      // Hàng đợi trống: dừng phát và quay về ảnh/video Demo, không tự phát bài YouTube hay Server
      setCurrentSongId(null);
      setIsPlaying(false);
      notify('Hàng đợi trống — hiển thị ảnh/video Demo.');
    }
  }, [queue, notify]);

  const addToQueue = useCallback(
    (song: DemoSong) => {
      setState((prev) => {
        if (prev.songs.some((s) => s.id === song.id)) return prev;
        return { ...prev, songs: [song, ...prev.songs] };
      });
      if (queueIds.includes(song.id)) {
        notify(`"${song.title}" đã nằm trong hàng đợi phát.`);
        return;
      }
      setQueueIds((prev) => (prev.includes(song.id) ? prev : [...prev, song.id]));
      notify(`Đã chuyển "${song.title}" vào hàng đợi phát.`);
    },
    [queueIds, notify]
  );

  const prioritizeQueueSong = useCallback(
    (id: string) => {
      setQueueIds((prev) => [id, ...prev.filter((item) => item !== id)]);
      notify('Đã ưu tiên bài hát lên đầu hàng đợi.');
    },
    [notify]
  );

  const removeQueueSong = useCallback((id: string) => {
    setQueueIds((prev) => prev.filter((item) => item !== id));
  }, []);

  const toggleFavorite = useCallback(
    (id: string) => {
      const song = state.songs.find((s) => s.id === id);
      const exists = favoriteIds.includes(id);
      setFavoriteIds((prev) =>
        prev.includes(id) ? prev.filter((item) => item !== id) : [id, ...prev]
      );
      if (song) {
        notify(
          exists
            ? `Đã bỏ "${song.title}" khỏi Yêu thích.`
            : `Đã thêm "${song.title}" vào Yêu thích.`
        );
      }
    },
    [state.songs, favoriteIds, notify]
  );

  const handleReplay = useCallback(() => {
    setReplayToken((n) => n + 1);
    setIsPlaying(true);
    notify('Đang phát lại bài hát từ đầu.');
  }, [notify]);

  const handleVolumeDown = useCallback(() => {
    const next = Math.max(0, volume - 5);
    setVolume(next);
    window.dispatchEvent(
      new CustomEvent('kbox-volume-osd', { detail: { volume: next } })
    );
    notify(`Âm lượng: ${next}%`);
  }, [volume, notify]);

  const handleVolumeUp = useCallback(() => {
    const next = Math.min(100, volume + 5);
    setVolume(next);
    window.dispatchEvent(
      new CustomEvent('kbox-volume-osd', { detail: { volume: next } })
    );
    notify(`Âm lượng: ${next}%`);
  }, [volume, notify]);

  const handleToggleVocal = useCallback(() => {
    const next = !vocalOn;
    setVocalOn(next);
    notify(next ? 'Đã bật lời ca sĩ (Track 2).' : 'Đã tắt lời ca sĩ (Track 1 · Beat).');
  }, [vocalOn, notify]);

  // Broadcast live TV simulator state to standalone KBOX Remote Control tabs
  useEffect(() => {
    const gen = loadInAppGeneralSettings();
    publishSimulatorState({
      deviceId: gen.deviceId,
      deviceName: gen.deviceName || 'KBOX Karaoke TV',
      requirePasscode: gen.requirePasscode,
      isPlaying,
      currentSong,
      queue,
      volume,
      vocalOn,
      activeEffectId,
      catalog: state.songs,
      effects: allEffects,
      updatedAt: Date.now(),
    });
  }, [isPlaying, currentSong, queue, volume, vocalOn, activeEffectId, state.songs, allEffects]);

  // Listen for commands from KBOX Remote Control (BroadcastChannel + localStorage fallback)
  useEffect(() => {
    const applyCmd = (cmd: RemoteCommandPayload) => {
      switch (cmd.type) {
        case 'PLAY_SONG':
          if (cmd.song) playSongNow(cmd.song);
          break;
        case 'QUEUE_ADD':
          if (cmd.song) addToQueue(cmd.song);
          break;
        case 'QUEUE_PRIORITIZE':
          if (cmd.songId) prioritizeQueueSong(cmd.songId);
          break;
        case 'QUEUE_REMOVE':
          if (cmd.songId) removeQueueSong(cmd.songId);
          break;
        case 'QUEUE_CLEAR':
          setQueueIds([]);
          notify('Đã xóa hàng đợi từ Remote.');
          break;
        case 'TOGGLE_PLAY':
          setIsPlaying((p) => !p);
          break;
        case 'PLAY':
          setIsPlaying(true);
          break;
        case 'PAUSE':
          setIsPlaying(false);
          break;
        case 'NEXT':
          handleNextSong();
          break;
        case 'REPLAY':
          handleReplay();
          break;
        case 'STOP':
          setCurrentSongId(null);
          setIsPlaying(false);
          notify('Đã dừng phát từ Remote.');
          break;
        case 'VOLUME_UP':
          handleVolumeUp();
          break;
        case 'VOLUME_DOWN':
          handleVolumeDown();
          break;
        case 'VOLUME_SET':
          if (typeof cmd.volume === 'number') {
            const nextVol = Math.max(0, Math.min(100, Math.round(cmd.volume)));
            setVolume(nextVol);
            window.dispatchEvent(
              new CustomEvent('kbox-volume-osd', { detail: { volume: nextVol } })
            );
          }
          break;
        case 'TOGGLE_VOCAL':
          handleToggleVocal();
          break;
        case 'SET_EFFECT':
          if (cmd.effectId) handleSelectEffect(cmd.effectId);
          break;
        default:
          break;
      }
    };

    let ch: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      ch = new BroadcastChannel(REMOTE_CHANNEL_NAME);
      ch.onmessage = (ev: MessageEvent) => {
        const msg = ev.data as { kind?: string; payload?: RemoteCommandPayload };
        if (msg?.kind === 'command' && msg.payload) {
          applyCmd(msg.payload);
        }
      };
    }

    const onStorage = (ev: StorageEvent) => {
      if (ev.key === 'kbox_remote_last_cmd_v1' && ev.newValue) {
        try {
          const parsed = JSON.parse(ev.newValue) as RemoteCommandPayload;
          applyCmd(parsed);
        } catch {
          // ignore
        }
      }
    };
    window.addEventListener('storage', onStorage);
    return () => {
      ch?.close();
      window.removeEventListener('storage', onStorage);
    };
  }, [
    playSongNow,
    addToQueue,
    prioritizeQueueSong,
    removeQueueSong,
    handleNextSong,
    handleReplay,
    handleVolumeUp,
    handleVolumeDown,
    handleToggleVocal,
    handleSelectEffect,
    notify,
  ]);

  // Simple remote keyboard shortcuts on preview tab
  useEffect(() => {
    if (activeTab !== 'preview') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }
      if (e.key === 'Enter' && screenMode === 'boot') {
        e.preventDefault();
        setScreenMode('home');
      } else if (e.key === 'Escape') {
        if (screenMode === 'player') setScreenMode('home');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTab, screenMode]);

  const handleSaveSong = (song: DemoSong) => {
    setState((prev) => {
      const exists = prev.songs.some((s) => s.id === song.id);
      return {
        ...prev,
        songs: exists
          ? prev.songs.map((s) => (s.id === song.id ? song : s))
          : [song, ...prev.songs],
      };
    });
    notify(`Đã lưu bài "${song.title}".`);
  };

  const handleDeleteSong = (id: string) => {
    void deleteLocalMediaFile(id);
    setState((prev) => ({
      ...prev,
      songs: prev.songs.filter((s) => s.id !== id),
    }));
    setQueueIds((prev) => prev.filter((item) => item !== id));
    setFavoriteIds((prev) => prev.filter((item) => item !== id));
    notify('Đã xóa bài hát khỏi danh sách demo.');
  };

  const handleBulkImportSongs = (
    imported: DemoSong[],
    mode: 'merge' | 'replace',
    localFiles?: Record<string, File>
  ) => {
    if (imported.length === 0) return;
    const getDedupeKey = (s: DemoSong) => {
      if (s.sourceType === 'YOUTUBE' && s.youtubeId) return `yt:${s.youtubeId}`;
      if (s.mediaUrl && !s.mediaUrl.startsWith('blob:')) return `url:${s.mediaUrl}`;
      return `name:${s.title.toLowerCase()}|${s.singer.toLowerCase()}`;
    };

    const existingKeys =
      mode === 'replace' ? new Set<string>() : new Set(state.songs.map(getDedupeKey));
    const acceptedSongs: DemoSong[] = [];
    for (const s of imported) {
      const key = getDedupeKey(s);
      if (existingKeys.has(key)) continue;
      existingKeys.add(key);
      acceptedSongs.push(s);
    }

    setState((prev) =>
      mode === 'replace'
        ? { ...prev, songs: imported }
        : { ...prev, songs: [...acceptedSongs, ...prev.songs] }
    );
    if (mode === 'replace') {
      setCurrentSongId(imported[0]?.id ?? null);
      setQueueIds(imported.slice(0, 5).map((s) => s.id));
      void pruneLocalMediaExcept(new Set(imported.map((s) => s.id)));
    }

    const songsToPersist = mode === 'replace' ? imported : acceptedSongs;
    const entriesToSave = localFiles
      ? songsToPersist
          .filter((s) => localFiles[s.id])
          .map((s) => ({ songId: s.id, file: localFiles[s.id] }))
      : [];

    if (entriesToSave.length > 0) {
      notify(`Đang lưu ${entriesToSave.length} video vào bộ nhớ trình duyệt...`);
      void saveLocalMediaBatch(entriesToSave).then(({ savedIds, failedCount }) => {
        if (failedCount > 0) {
          notify(
            `Đã lưu ${savedIds.length} video; ${failedCount} file vượt dung lượng bộ nhớ trình duyệt.`
          );
        } else {
          notify(
            `Đã lưu ${savedIds.length} video vào bộ nhớ trình duyệt (tải lại trang vẫn phát được).`
          );
        }
      });
      return;
    }

    notify(
      mode === 'replace'
        ? `Đã thay thế toàn bộ kho bằng ${imported.length} bài hát.`
        : `Đã nhập thêm ${acceptedSongs.length} bài hát (tự động đặt tên & bỏ trùng).`
    );
  };

  const handleExportJson = () => {
    exportConfigJson(state);
    notify('Đã xuất file karaoke_box_config.json.');
  };

  const accent = state.settings.accentColor;

  return (
    <div className="min-h-screen bg-[#0B0D10] text-slate-100 flex flex-col">
      {/* Top Bar Contract: 3 zones, single row, clean typography */}
      <header className="sticky top-0 z-30 flex items-center justify-between gap-8 border-b border-white/8 bg-[#0B0D10]/95 px-4 sm:px-6 h-14 backdrop-blur-md">
        <button
          type="button"
          onClick={() => {
            setActiveTab('preview');
            setScreenMode('home');
          }}
          className="font-display text-base sm:text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0"
        >
          KaraokeBox Studio
        </button>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium h-full">
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`relative flex h-full items-center whitespace-nowrap shrink-0 transition-colors ${
                  active ? 'text-white' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <span>{item.label}</span>
                {active && (
                  <span
                    className="absolute bottom-0 left-0 right-0 h-0.5"
                    style={{ backgroundColor: accent }}
                  />
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <a
            href="/access"
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/15 px-3 py-2 text-xs font-semibold text-emerald-200 ring-1 ring-emerald-400/35 hover:bg-emerald-500/25 transition whitespace-nowrap shrink-0"
            title="Mở ứng dụng Quản lý cấp quyền truy cập ứng dụng"
          >
            <ShieldCheck size={14} />
            <span className="hidden sm:inline">Cấp quyền</span>
          </a>
          <a
            href="/remote"
            className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-2 text-xs font-semibold text-white ring-1 ring-white/15 hover:bg-white/15 transition whitespace-nowrap shrink-0"
            title="Mở ứng dụng tách riêng KBOX Remote Control"
          >
            <Smartphone size={14} />
            <span className="hidden sm:inline">KBOX Remote</span>
          </a>
          <button
            type="button"
            onClick={handleExportJson}
            style={{ backgroundColor: accent }}
            className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold text-white hover:opacity-95 transition whitespace-nowrap shrink-0"
          >
            <Download size={14} />
            <span>Xuất JSON</span>
          </button>
        </div>
      </header>

      {/* Mobile navigation strip */}
      <nav className="flex md:hidden items-center gap-1 overflow-x-auto border-b border-white/8 px-3 py-2 bg-[#0B0D10]">
        {NAV_ITEMS.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              style={
                active ? { backgroundColor: accent, color: '#FFFFFF' } : undefined
              }
              className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 ${
                active ? '' : 'text-slate-400 hover:text-white'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 sm:px-6 py-6">
        {/* TAB 1: FULL-WIDTH MAIN 16:9 TV BOX + EXTERNAL SEARCH & FAVORITES THUMBNAILS */}
        {activeTab === 'preview' && (
          <div
            className={`flex flex-col gap-5 mx-auto w-full ${
              showTvOut ? 'max-w-[1440px]' : 'max-w-[1220px]'
            }`}
          >
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-white">
                  {screenMode === 'boot' ? '1. Launcher Boot' : '2. Ứng dụng Karaoke Box'}
                </h1>
                <p className="mt-1 text-xs sm:text-sm text-slate-400">
                  {screenMode === 'boot'
                    ? 'Màn hình khởi động tách riêng trước khi vào ứng dụng Karaoke.'
                    : 'Giao diện chọn bài bên trái và màn hình xuất TV (HDMI Out) bên phải.'}
                </p>
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-400 tabular-nums">
                <div className="inline-flex items-center rounded-lg bg-[#13161B] p-1 ring-1 ring-white/10">
                  <button
                    type="button"
                    onClick={() => setScreenMode('boot')}
                    style={
                      screenMode === 'boot'
                        ? { backgroundColor: accent, color: '#FFFFFF' }
                        : undefined
                    }
                    className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition whitespace-nowrap ${
                      screenMode === 'boot' ? '' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Launcher Boot
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (screenMode === 'boot') setScreenMode('home');
                    }}
                    style={
                      screenMode !== 'boot'
                        ? { backgroundColor: accent, color: '#FFFFFF' }
                        : undefined
                    }
                    className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition whitespace-nowrap ${
                      screenMode !== 'boot' ? '' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Ứng dụng Karaoke
                  </button>
                </div>
                {screenMode !== 'boot' && (
                  <button
                    type="button"
                    onClick={() => setShowTvOut((v) => !v)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium ring-1 transition whitespace-nowrap ${
                      showTvOut
                        ? 'bg-white/12 text-white ring-white/20'
                        : 'bg-[#13161B] text-slate-300 ring-white/10 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <Tv size={13} style={showTvOut ? { color: accent } : undefined} />
                    <span>{showTvOut ? 'Ẩn TV Out' : 'Hiện TV Out'}</span>
                  </button>
                )}
              </div>
            </div>

            <div
              className={`grid gap-5 items-start ${
                showTvOut
                  ? 'grid-cols-1 xl:grid-cols-[minmax(0,1.45fr)_minmax(340px,0.75fr)]'
                  : 'grid-cols-1'
              }`}
            >
              <div className="min-w-0">
                <TVPreviewStage
                  appIcon={state.appIcon}
                  settings={state.settings}
                  songs={state.songs}
                  queue={queue}
                  favoriteIds={favoriteIds}
                  currentSong={currentSong}
                  screenMode={screenMode}
                  onChangeScreenMode={setScreenMode}
                  searchQuery={searchQuery}
                  onChangeSearchQuery={setSearchQuery}
                  onOpenSettings={() => setActiveTab('settings')}
                  isPlaying={isPlaying}
                  onTogglePlay={() => setIsPlaying((p) => !p)}
                  onNextSong={handleNextSong}
                  onPlaySong={playSongNow}
                  onAddToQueue={addToQueue}
                  onPrioritizeQueue={prioritizeQueueSong}
                  onRemoveQueue={removeQueueSong}
                  onToggleFavorite={toggleFavorite}
                  vocalOn={vocalOn}
                  onToggleVocal={handleToggleVocal}
                  volume={volume}
                  replayToken={replayToken}
                  onReplay={handleReplay}
                  onVolumeDown={handleVolumeDown}
                  onVolumeUp={handleVolumeUp}
                  effects={allEffects}
                  activeEffectId={activeEffectId}
                  effectOpacity={effectOpacity}
                  onSelectEffect={handleSelectEffect}
                  onChangeEffectOpacity={setEffectOpacity}
                  onAddCustomEffect={handleAddCustomEffect}
                  onDeleteCustomEffect={handleDeleteCustomEffect}
                  previewDemoMedia={previewDemoMedia}
                  tvBanners={tvBanners}
                  tvBannerPlaying={tvBannerPlaying}
                  onToggleTvBannerPlay={() => setTvBannerPlaying((p) => !p)}
                  onStopCurrentSong={() => {
                    setCurrentSongId(null);
                    notify('Đã dừng bài hát, quay về Video Demo & Banner TV.');
                  }}
                  onOpenDemoCatalog={() => {
                    setCatalogFilter('DEMO');
                    setActiveTab('catalog');
                  }}
                  onOpenBannerCatalog={() => {
                    setCatalogFilter('TV_BANNER');
                    setActiveTab('catalog');
                  }}
                />
              </div>

              {showTvOut && (
                <div className="min-w-0 xl:sticky xl:top-20">
                  <TVOutMonitor
                    settings={state.settings}
                    currentSong={currentSong}
                    isPlaying={isPlaying}
                    tvBanners={tvBanners}
                    tvBannerPlaying={tvBannerPlaying}
                    onToggleTvBannerPlay={() => setTvBannerPlaying((p) => !p)}
                    activeEffect={allEffects.find((fx) => fx.id === activeEffectId) ?? null}
                    effectOpacity={effectOpacity}
                    onStopCurrentSong={() => {
                      setCurrentSongId(null);
                      notify('Đã dừng bài hát, quay về Banner TV.');
                    }}
                    onOpenBannerCatalog={() => {
                      setCatalogFilter('TV_BANNER');
                      setActiveTab('catalog');
                    }}
                  />
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: ICON & BANNER EDITOR */}
        {activeTab === 'icons' && (
          <div className="grid grid-cols-1 lg:grid-cols-[1.05fr_0.95fr] gap-6 items-start">
            <div className="flex flex-col gap-4 min-w-0">
              <div>
                <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-white">
                  Chỉnh sửa icon Karaoke & Banner TV
                </h1>
                <p className="mt-1 text-xs sm:text-sm text-slate-400">
                  Mọi thay đổi cập nhật trực tiếp lên icon trên màn hình Launcher Boot và tải được về file PNG chuẩn Android TV.
                </p>
              </div>

              <IconEditorPanel
                appIcon={state.appIcon}
                tiles={state.tiles}
                accentColor={accent}
                onChangeAppIcon={(appIcon) => setState((prev) => ({ ...prev, appIcon }))}
                onChangeTiles={(tiles) => setState((prev) => ({ ...prev, tiles }))}
                onResetIcons={() => {
                  setState((prev) => ({
                    ...prev,
                    appIcon: DEFAULT_STATE.appIcon,
                    tiles: DEFAULT_STATE.tiles,
                  }));
                  notify('Đã khôi phục icon mặc định.');
                }}
                onNotify={notify}
              />
            </div>

            <div className="lg:sticky lg:top-20 flex flex-col gap-3">
              <div className="text-xs font-medium text-slate-400">
                Xem trước Launcher Boot & Ứng dụng
              </div>
              <TVPreviewStage
                compact
                appIcon={state.appIcon}
                settings={state.settings}
                songs={state.songs}
                queue={queue}
                favoriteIds={favoriteIds}
                currentSong={currentSong}
                screenMode={screenMode}
                onChangeScreenMode={setScreenMode}
                searchQuery={searchQuery}
                onChangeSearchQuery={setSearchQuery}
                onOpenSettings={() => setActiveTab('settings')}
                isPlaying={isPlaying}
                onTogglePlay={() => setIsPlaying((p) => !p)}
                onNextSong={handleNextSong}
                onPlaySong={playSongNow}
                onAddToQueue={addToQueue}
                onPrioritizeQueue={prioritizeQueueSong}
                onRemoveQueue={removeQueueSong}
                onToggleFavorite={toggleFavorite}
                vocalOn={vocalOn}
                onToggleVocal={handleToggleVocal}
                volume={volume}
                replayToken={replayToken}
                onReplay={handleReplay}
                onVolumeDown={handleVolumeDown}
                onVolumeUp={handleVolumeUp}
                effects={allEffects}
                activeEffectId={activeEffectId}
                effectOpacity={effectOpacity}
                onSelectEffect={handleSelectEffect}
                onChangeEffectOpacity={setEffectOpacity}
                onAddCustomEffect={handleAddCustomEffect}
                onDeleteCustomEffect={handleDeleteCustomEffect}
              />
            </div>
          </div>
        )}

        {/* TAB 3: DEMO SETTINGS */}
        {activeTab === 'settings' && (
          <div className="grid grid-cols-1 lg:grid-cols-[1.05fr_0.95fr] gap-6 items-start">
            <div className="flex flex-col gap-4 min-w-0">
              <div>
                <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-white">
                  Thiết lập demo & Kết nối 2 nguồn
                </h1>
                <p className="mt-1 text-xs sm:text-sm text-slate-400">
                  Cấu hình hình nền, màu nhấn, đường dẫn Server dữ liệu video, ngày đồng bộ bài mới và mã AndroidManifest.xml.
                </p>
              </div>

              <DemoSettingsPanel
                settings={state.settings}
                appIcon={state.appIcon}
                songs={state.songs}
                onChangeSettings={(settings) =>
                  setState((prev) => ({ ...prev, settings }))
                }
                onImportState={(next) => setState(next)}
                onResetAll={() => {
                  setState(DEFAULT_STATE);
                  setQueueIds(DEFAULT_QUEUE_IDS);
                  setFavoriteIds(DEFAULT_FAV_IDS);
                  setCurrentSongId(null);
                  setScreenMode('home');
                  notify('Đã đặt lại toàn bộ thiết lập về mặc định.');
                }}
                onNotify={notify}
              />
            </div>

            <div className="lg:sticky lg:top-20 flex flex-col gap-3">
              <div className="text-xs font-medium text-slate-400">
                Xem trước TV Box với thiết lập hiện tại
              </div>
              <TVPreviewStage
                compact
                appIcon={state.appIcon}
                settings={state.settings}
                songs={state.songs}
                queue={queue}
                favoriteIds={favoriteIds}
                currentSong={currentSong}
                screenMode={screenMode}
                onChangeScreenMode={setScreenMode}
                searchQuery={searchQuery}
                onChangeSearchQuery={setSearchQuery}
                onOpenSettings={() => setActiveTab('settings')}
                isPlaying={isPlaying}
                onTogglePlay={() => setIsPlaying((p) => !p)}
                onNextSong={handleNextSong}
                onPlaySong={playSongNow}
                onAddToQueue={addToQueue}
                onPrioritizeQueue={prioritizeQueueSong}
                onRemoveQueue={removeQueueSong}
                onToggleFavorite={toggleFavorite}
                vocalOn={vocalOn}
                onToggleVocal={handleToggleVocal}
                volume={volume}
                replayToken={replayToken}
                onReplay={handleReplay}
                onVolumeDown={handleVolumeDown}
                onVolumeUp={handleVolumeUp}
                effects={allEffects}
                activeEffectId={activeEffectId}
                effectOpacity={effectOpacity}
                onSelectEffect={handleSelectEffect}
                onChangeEffectOpacity={setEffectOpacity}
                onAddCustomEffect={handleAddCustomEffect}
                onDeleteCustomEffect={handleDeleteCustomEffect}
              />
            </div>
          </div>
        )}

        {/* TAB 4: DUAL-SOURCE VIDEO CATALOG */}
        {activeTab === 'catalog' && (
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-white">
                  Kho dữ liệu video demo (KARAOKE & YOUTUBE)
                </h1>
                <p className="mt-1 text-xs sm:text-sm text-slate-400">
                  Thêm bài hát từ Server hoặc dán link YouTube (chỉ gắn nhãn Karaoke hoặc Nhạc ca sĩ hát), quản lý ngày cập nhật và đưa vào hàng đợi.
                </p>
              </div>
              <div className="text-xs text-slate-400 font-mono tabular-nums">
                Mốc đồng bộ hiện tại: {state.settings.lastSyncDate}
              </div>
            </div>

            <SongCatalogPanel
              songs={state.songs}
              lastSyncDate={state.settings.lastSyncDate}
              serverBaseUrl={state.settings.serverBaseUrl}
              accentColor={accent}
              activeFilter={catalogFilter}
              onChangeFilter={setCatalogFilter}
              onPlaySong={playSongNow}
              onAddToQueue={addToQueue}
              onSaveSong={handleSaveSong}
              onBulkImportSongs={handleBulkImportSongs}
              onDeleteSong={handleDeleteSong}
              onNotify={notify}
              previewDemoMedia={previewDemoMedia}
              onSetPreviewDemoMedia={handleSetPreviewDemoMedia}
              tvBanners={tvBanners}
              onAddTvBanners={handleAddTvBanners}
              onDeleteTvBanner={handleDeleteTvBanner}
              customEffects={customEffects}
              onAddCustomEffect={handleAddCustomEffect}
              onDeleteCustomEffect={handleDeleteCustomEffect}
            />
          </div>
        )}
      </main>

      {/* Non-blocking Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 rounded-lg bg-[#1A1F27] px-4 py-2.5 text-xs font-medium text-white ring-1 ring-white/15 shadow-xl"
        >
          {toast}
        </div>
      )}
      {/* Global multi-language on-screen keyboard for inputs outside the TV Box frame */}
      <VirtualKeyboardDock accentColor={accent} ignoreSelector="[data-tv-frame='true']" />
    </div>
  );
}
