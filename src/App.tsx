import {
  Download,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { DemoSettingsPanel } from './components/DemoSettingsPanel';
import { IconEditorPanel } from './components/IconEditorPanel';
import { SongCatalogPanel, type CatalogFilter } from './components/SongCatalogPanel';
import { TVPreviewStage } from './components/TVPreviewStage';
import { DEFAULT_SOUNDCLOUD_SONGS, DEFAULT_STATE } from './data/defaults';
import { BUILTIN_EFFECTS } from './data/effects';
import type {
  AppStudioState,
  DemoSong,
  KaraokeEffectItem,
  StudioTab,
  TVScreenMode,
} from './types';
import { exportConfigJson } from './utils/exportAssets';

const STORAGE_KEY = 'karaoke_box_studio_v1';
const QUEUE_KEY = 'karaoke_box_queue_v1';
const FAV_KEY = 'karaoke_box_favorites_v1';
const EFFECT_KEY = 'karaoke_box_effects_v1';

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
  const [screenMode, setScreenMode] = useState<TVScreenMode>('boot');
  const [catalogFilter, setCatalogFilter] = useState<CatalogFilter>('ALL');

  const [searchQuery, setSearchQuery] = useState('KARAOKE ');

  const [queueIds, setQueueIds] = useState<string[]>(() =>
    loadStringArray(QUEUE_KEY, DEFAULT_QUEUE_IDS)
  );
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() =>
    loadStringArray(FAV_KEY, DEFAULT_FAV_IDS)
  );
  const [currentSongId, setCurrentSongId] = useState<string | null>('song-1');
  const [isPlaying, setIsPlaying] = useState(true);
  const [vocalOn, setVocalOn] = useState(state.settings.defaultVocalOn);
  const [volume, setVolume] = useState(80);
  const [replayToken, setReplayToken] = useState(0);
  const [toast, setToast] = useState<string | null>(null);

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

  const currentSong = useMemo(
    () => state.songs.find((s) => s.id === currentSongId) ?? state.songs[0] ?? null,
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
    } else if (state.songs.length > 0) {
      const idx = state.songs.findIndex((s) => s.id === currentSongId);
      const next = state.songs[(idx + 1) % state.songs.length];
      setCurrentSongId(next.id);
      setIsPlaying(true);
      notify(`Chuyển bài: ${next.title}`);
    }
  }, [queue, state.songs, currentSongId, notify]);

  const addToQueue = useCallback(
    (song: DemoSong) => {
      setState((prev) => {
        if (prev.songs.some((s) => s.id === song.id)) return prev;
        return { ...prev, songs: [song, ...prev.songs] };
      });
      setQueueIds((prev) => {
        if (prev.includes(song.id)) {
          notify(`"${song.title}" đã nằm trong hàng đợi phát.`);
          return prev;
        }
        notify(`Đã chuyển "${song.title}" vào hàng đợi phát.`);
        return [...prev, song.id];
      });
    },
    [notify]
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
      setFavoriteIds((prev) => {
        const exists = prev.includes(id);
        if (song) {
          notify(
            exists
              ? `Đã bỏ "${song.title}" khỏi Yêu thích.`
              : `Đã thêm "${song.title}" vào Yêu thích.`
          );
        }
        return exists ? prev.filter((item) => item !== id) : [id, ...prev];
      });
    },
    [state.songs, notify]
  );

  const handleReplay = useCallback(() => {
    setReplayToken((n) => n + 1);
    setIsPlaying(true);
    notify('Đang phát lại bài hát từ đầu.');
  }, [notify]);

  const handleVolumeDown = useCallback(() => {
    setVolume((v) => {
      const next = Math.max(0, v - 5);
      notify(`Âm lượng: ${next}%`);
      return next;
    });
  }, [notify]);

  const handleVolumeUp = useCallback(() => {
    setVolume((v) => {
      const next = Math.min(100, v + 5);
      notify(`Âm lượng: ${next}%`);
      return next;
    });
  }, [notify]);

  const handleToggleVocal = useCallback(() => {
    setVocalOn((prev) => {
      const next = !prev;
      notify(next ? 'Đã bật lời ca sĩ (Track 2).' : 'Đã tắt lời ca sĩ (Track 1 · Beat).');
      return next;
    });
  }, [notify]);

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
        else if (screenMode === 'home') setScreenMode('boot');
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
    setState((prev) => ({
      ...prev,
      songs: prev.songs.filter((s) => s.id !== id),
    }));
    setQueueIds((prev) => prev.filter((item) => item !== id));
    setFavoriteIds((prev) => prev.filter((item) => item !== id));
    notify('Đã xóa bài hát khỏi danh sách demo.');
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
            setScreenMode('boot');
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

        <div className="flex items-center shrink-0">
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
          <div className="flex flex-col gap-6 max-w-[1220px] mx-auto w-full">
            <div className="flex flex-col gap-5 min-w-0">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-white">
                    Launcher Boot & Ứng dụng Karaoke Box
                  </h1>
                  <p className="mt-1 text-xs sm:text-sm text-slate-400">
                    Bấm vào icon Karaoke trên màn hình Boot để vào ứng dụng; chọn bài từ KARAOKE hoặc YOUTUBE để đưa thẳng vào hàng đợi phát.
                  </p>
                </div>
                <div className="flex items-center gap-3 text-xs text-slate-400 tabular-nums">
                  <span>{state.songs.filter((s) => s.sourceType === 'SERVER').length} Server</span>
                  <span aria-hidden="true">·</span>
                  <span>{state.songs.filter((s) => s.sourceType === 'YOUTUBE').length} YouTube</span>
                </div>
              </div>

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
              />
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
                  setCurrentSongId('song-1');
                  setScreenMode('boot');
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
              accentColor={accent}
              activeFilter={catalogFilter}
              onChangeFilter={setCatalogFilter}
              onPlaySong={playSongNow}
              onAddToQueue={addToQueue}
              onSaveSong={handleSaveSong}
              onDeleteSong={handleDeleteSong}
              onNotify={notify}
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
    </div>
  );
}
