import {
  ArrowUp,
  ListMusic,
  Mic,
  Music2,
  Pause,
  Play,
  QrCode,
  RefreshCw,
  RotateCcw,
  Search,
  SkipForward,
  SlidersHorizontal,
  Square,
  Trash2,
  Tv,
  Volume1,
  Volume2,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DEFAULT_SOUNDCLOUD_SONGS, DEFAULT_STATE } from '../data/defaults';
import { BUILTIN_EFFECTS } from '../data/effects';
import type { DemoSong, InAppGeneralSettings, KaraokeEffectItem } from '../types';
import {
  DEFAULT_BOX_PORT,
  fetchBoxState,
  loadRemoteTarget,
  loadSimulatorState,
  parseQrPairingPayload,
  REMOTE_CHANNEL_NAME,
  saveRemoteTarget,
  searchBoxSongs,
  sendBoxCommand,
  sendSimulatorCommand,
  type RemoteCommandPayload,
  type RemotePairingTarget,
  type RemoteSharedState,
} from '../utils/remoteSync';
import { autoCorrectQuery, scoreSongMatch } from '../utils/smartSearch';
import { loadInAppGeneralSettings } from './InAppSettingsOverlay';
import { QrScannerModal } from './QrScannerModal';
import { SongCardThumb } from './SongCardThumb';

type RemoteTab = 'KARAOKE' | 'YOUTUBE' | 'SOUNDCLOUD' | 'EFFECTS';

function readInitialTargetFromUrl(): RemotePairingTarget | null {
  if (typeof window === 'undefined') return null;
  const full = window.location.href;
  const params = new URLSearchParams(window.location.search);
  if (
    params.has('room') ||
    params.has('lan') ||
    params.has('id') ||
    params.has('host') ||
    params.has('code') ||
    params.has('pin')
  ) {
    const hostParam = params.get('host');
    if (hostParam) {
      const port = Number(params.get('port')) || DEFAULT_BOX_PORT;
      const pin = params.get('code') ?? params.get('pin') ?? undefined;
      return {
        mode: 'box',
        roomId: params.get('room') || hostParam,
        host: hostParam,
        port,
        pin,
      };
    }
    const parsed = parseQrPairingPayload(full);
    if (parsed) return parsed;
  }
  return loadRemoteTarget();
}

function getSongThumbUrl(song: DemoSong | null): string | null {
  if (!song) return null;
  if (song.thumbnailUrl && song.thumbnailUrl.trim()) return song.thumbnailUrl.trim();
  if (song.sourceType === 'YOUTUBE' && song.youtubeId && song.youtubeId.trim()) {
    return `https://i.ytimg.com/vi/${song.youtubeId.trim()}/hqdefault.jpg`;
  }
  return null;
}

export function KboxRemoteApp() {
  const [inAppSettings, setInAppSettings] = useState<InAppGeneralSettings>(() =>
    loadInAppGeneralSettings()
  );
  const accentColor = DEFAULT_STATE.settings.accentColor;

  const [target, setTarget] = useState<RemotePairingTarget | null>(() =>
    readInitialTargetFromUrl()
  );
  const [scannerOpen, setScannerOpen] = useState(false);
  const [connectionOk, setConnectionOk] = useState(false);
  const [connectionMsg, setConnectionMsg] = useState<string>('Chưa kết nối TV Box');
  const [mobilePanel, setMobilePanel] = useState<'songs' | 'queue'>('songs');

  const [activeTab, setActiveTab] = useState<RemoteTab>('KARAOKE');
  const [searchQuery, setSearchQuery] = useState('KARAOKE ');
  const [ytSearchNonce, setYtSearchNonce] = useState(0);
  const [scSearchNonce, setScSearchNonce] = useState(0);

  const [sharedState, setSharedState] = useState<RemoteSharedState>(() => {
    const sim = loadSimulatorState();
    return (
      sim ?? {
        deviceId: inAppSettings.deviceId,
        deviceName: 'KBOX Karaoke TV',
        requirePasscode: false,
        isPlaying: false,
        currentSong: null,
        queue: [],
        volume: 80,
        vocalOn: false,
        activeEffectId: 'fx-none',
        catalog: [...DEFAULT_STATE.songs, ...DEFAULT_SOUNDCLOUD_SONGS],
        effects: BUILTIN_EFFECTS,
        updatedAt: Date.now(),
      }
    );
  });

  const [liveYtResults, setLiveYtResults] = useState<DemoSong[]>([]);
  const [liveScResults, setLiveScResults] = useState<DemoSong[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 2600);
  }, []);

  // Update document title & manifest when running standalone KBOX Remote Control
  useEffect(() => {
    const prevTitle = document.title;
    document.title = 'KBOX Remote Control';
    let manifestLink = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
    let created = false;
    const prevHref = manifestLink?.getAttribute('href') ?? null;
    if (!manifestLink) {
      manifestLink = document.createElement('link');
      manifestLink.rel = 'manifest';
      document.head.appendChild(manifestLink);
      created = true;
    }
    manifestLink.setAttribute('href', '/remote-manifest.json');
    return () => {
      document.title = prevTitle;
      if (created && manifestLink) {
        manifestLink.remove();
      } else if (manifestLink && prevHref) {
        manifestLink.setAttribute('href', prevHref);
      } else if (manifestLink) {
        manifestLink.removeAttribute('href');
      }
    };
  }, []);

  useEffect(() => {
    const onSettingsChanged = () => setInAppSettings(loadInAppGeneralSettings());
    window.addEventListener('kbox-inapp-settings-changed', onSettingsChanged);
    window.addEventListener('storage', onSettingsChanged);
    return () => {
      window.removeEventListener('kbox-inapp-settings-changed', onSettingsChanged);
      window.removeEventListener('storage', onSettingsChanged);
    };
  }, []);

  // Persist pairing target & auto-open scanner if user came straight to /remote with nothing paired
  const handlePaired = useCallback(
    (next: RemotePairingTarget) => {
      setTarget(next);
      saveRemoteTarget(next);
      if (next.mode === 'box') {
        notify(`Đang kết nối TV Box ${next.host}:${next.port ?? DEFAULT_BOX_PORT}...`);
      } else {
        setConnectionOk(true);
        setConnectionMsg('Đã kết nối TV mô phỏng');
        notify('Đã kết nối TV mô phỏng trên trình duyệt.');
      }
    },
    [notify]
  );

  const handleDisconnect = useCallback(() => {
    setTarget(null);
    saveRemoteTarget(null);
    setConnectionOk(false);
    setConnectionMsg('Chưa kết nối TV Box');
    notify('Đã ngắt kết nối TV Box.');
  }, [notify]);

  // Listen to BroadcastChannel + localStorage fallback when paired to TV Simulator
  useEffect(() => {
    if (target?.mode === 'box') return;

    const applySimState = (st: RemoteSharedState | null) => {
      if (!st) return;
      setSharedState(st);
      if (target?.mode === 'simulator') {
        setConnectionOk(true);
        setConnectionMsg(`TV mô phỏng · ${st.deviceName || st.deviceId.slice(-5)}`);
      }
    };

    const existing = loadSimulatorState();
    if (existing) applySimState(existing);

    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel(REMOTE_CHANNEL_NAME);
      channel.onmessage = (ev: MessageEvent) => {
        const msg = ev.data as { kind?: string; payload?: RemoteSharedState };
        if (msg?.kind === 'state' && msg.payload) {
          applySimState(msg.payload);
        }
      };
    }

    const onStorage = (ev: StorageEvent) => {
      if (ev.key === 'kbox_remote_sim_state_v1' && ev.newValue) {
        try {
          applySimState(JSON.parse(ev.newValue) as RemoteSharedState);
        } catch {
          // ignore
        }
      }
    };
    window.addEventListener('storage', onStorage);
    return () => {
      channel?.close();
      window.removeEventListener('storage', onStorage);
    };
  }, [target]);

  // Poll real Android TV Box HTTP server when paired in 'box' mode
  useEffect(() => {
    if (!target || target.mode !== 'box') return;
    let cancelled = false;
    const poll = async () => {
      try {
        const st = await fetchBoxState(target, 3000);
        if (cancelled) return;
        setSharedState((prev) => ({
          ...prev,
          ...st,
          catalog: prev.catalog,
          effects: prev.effects,
        }));
        setConnectionOk(true);
        setConnectionMsg(`TV Box · ${target.host}`);
      } catch {
        if (cancelled) return;
        setConnectionOk(false);
        setConnectionMsg(`Mất kết nối ${target.host}:${target.port ?? DEFAULT_BOX_PORT}`);
      }
    };
    void poll();
    const timer = setInterval(() => void poll(), 2200);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [target]);

  // Send command to either real TV Box LAN server OR TV Simulator BroadcastChannel
  const dispatchCommand = useCallback(
    async (cmd: RemoteCommandPayload, successToast?: string) => {
      if (!target) {
        setScannerOpen(true);
        notify('Hãy quét mã QR trên TV hoặc nhập IP Box để điều khiển.');
        return;
      }
      if (target.mode === 'box') {
        const res = await sendBoxCommand(target, cmd);
        if (res.ok) {
          if (successToast) notify(successToast);
          // Optimistically refresh state
          try {
            const st = await fetchBoxState(target, 2500);
            setSharedState((prev) => ({
              ...prev,
              ...st,
              catalog: prev.catalog,
              effects: prev.effects,
            }));
            setConnectionOk(true);
          } catch {
            // next poll will retry
          }
        } else {
          notify(res.error || 'Không gửi được lệnh tới TV Box.');
        }
      } else {
        sendSimulatorCommand(cmd);
        if (successToast) notify(successToast);
      }
    },
    [target, notify]
  );

  // Live YouTube search (uses TV Box LAN server when paired to Box, else local /api/youtube/search)
  useEffect(() => {
    if (activeTab !== 'YOUTUBE') return;
    const raw = searchQuery.trim();
    const { corrected } = autoCorrectQuery(raw, 'vi');
    const isDefaultFresh = !corrected || corrected.toLowerCase() === 'karaoke';
    const year = new Date().getFullYear();
    const pool = [
      `karaoke nhạc trẻ mới nhất ${year}`,
      `karaoke hit mới nhất ${year}`,
      `karaoke tuyển chọn mới nhất ${year}`,
      `karaoke ballad mới nhất ${year}`,
      `karaoke bolero mới nhất ${year}`,
    ];
    const effectiveQuery = isDefaultFresh
      ? pool[Math.abs(ytSearchNonce) % pool.length]
      : corrected;

    let cancelled = false;
    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        if (target?.mode === 'box' && connectionOk) {
          const boxItems = await searchBoxSongs(target, 'YOUTUBE', effectiveQuery);
          if (!cancelled && boxItems.length > 0) {
            setLiveYtResults(boxItems);
            return;
          }
        }
        const res = await fetch(
          `/api/youtube/search?q=${encodeURIComponent(effectiveQuery)}&embedOnly=1${isDefaultFresh ? '&sort=new' : ''}`
        );
        if (!res.ok) throw new Error();
        const data = (await res.json()) as {
          results?: {
            youtubeId: string;
            title: string;
            channel: string;
            durationSec: number;
          }[];
        };
        if (cancelled) return;
        setLiveYtResults(
          (data.results ?? []).map((item, idx) => ({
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
          }))
        );
      } catch {
        // Keep previous/fallback list
      } finally {
        if (!cancelled) setIsSearching(false);
      }
    }, 180);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [activeTab, searchQuery, ytSearchNonce, target, connectionOk]);

  // Live SoundCloud search
  useEffect(() => {
    if (activeTab !== 'SOUNDCLOUD') return;
    const raw = searchQuery.trim();
    const effectiveQuery = raw || 'nhac viet remix lofi';

    let cancelled = false;
    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        if (target?.mode === 'box' && connectionOk) {
          const boxItems = await searchBoxSongs(target, 'SOUNDCLOUD', effectiveQuery);
          if (!cancelled && boxItems.length > 0) {
            setLiveScResults(boxItems);
            return;
          }
        }
        const res = await fetch(
          `/api/soundcloud/search?q=${encodeURIComponent(effectiveQuery)}`
        );
        if (!res.ok) throw new Error();
        const data = (await res.json()) as {
          results?: {
            id: string;
            title: string;
            artist: string;
            permalinkUrl: string;
            artworkUrl?: string;
            durationSec: number;
            playCount?: number;
          }[];
        };
        if (cancelled) return;
        setLiveScResults(
          (data.results ?? []).map((item, idx) => ({
            id: `sc-live-${item.id}`,
            code: `SC-${String(idx + 1).padStart(2, '0')}`,
            title: item.title,
            singer: item.artist || 'SoundCloud',
            author: item.artist || 'SoundCloud',
            tone: 'NAM',
            sourceType: 'SOUNDCLOUD',
            mediaUrl: item.permalinkUrl,
            youtubeId: '',
            thumbnailUrl: item.artworkUrl || undefined,
            vocalMode: 'BEAT_ONLY',
            durationSec: item.durationSec || 210,
            updatedAt: new Date().toISOString().slice(0, 10),
            playCount: item.playCount || 0,
          }))
        );
      } catch {
        // ignore
      } finally {
        if (!cancelled) setIsSearching(false);
      }
    }, 220);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [activeTab, searchQuery, scSearchNonce, target, connectionOk]);

  const baseCatalog = useMemo<DemoSong[]>(() => {
    if (sharedState.catalog && sharedState.catalog.length > 0) {
      return sharedState.catalog;
    }
    return [...DEFAULT_STATE.songs, ...DEFAULT_SOUNDCLOUD_SONGS];
  }, [sharedState.catalog]);

  const effectsList = useMemo<KaraokeEffectItem[]>(() => {
    if (sharedState.effects && sharedState.effects.length > 0) {
      return sharedState.effects;
    }
    return BUILTIN_EFFECTS;
  }, [sharedState.effects]);

  const displayedSongs = useMemo<DemoSong[]>(() => {
    const qRaw = searchQuery.trim();
    const isGenericKaraoke = !qRaw || qRaw.toLowerCase() === 'karaoke';
    if (activeTab === 'YOUTUBE') {
      return liveYtResults.length > 0
        ? liveYtResults
        : baseCatalog.filter((s) => s.sourceType === 'YOUTUBE');
    }
    if (activeTab === 'SOUNDCLOUD') {
      return liveScResults.length > 0
        ? liveScResults
        : baseCatalog.filter((s) => s.sourceType === 'SOUNDCLOUD');
    }
    const pool = baseCatalog.filter((s) => s.sourceType === 'SERVER');
    if (isGenericKaraoke) return pool;
    const { corrected } = autoCorrectQuery(qRaw, 'vi');
    return pool
      .map((song) => ({ song, score: scoreSongMatch(song, corrected) }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((x) => x.song);
  }, [activeTab, searchQuery, liveYtResults, liveScResults, baseCatalog]);

  const queuedIdSet = useMemo(
    () => new Set(sharedState.queue.map((q) => q.id)),
    [sharedState.queue]
  );

  const tabColors = inAppSettings.tabColors;

  return (
    <div className="flex h-[100dvh] w-full flex-col bg-[#080B10] text-slate-100 overflow-hidden select-none">
      {/* Top App Bar */}
      <header className="flex shrink-0 items-center justify-between gap-2 border-b border-white/10 bg-[#0C1016] px-3 py-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <div
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl shadow-md"
            style={{ backgroundColor: accentColor }}
          >
            <Mic size={18} className="text-white" />
          </div>
          <div className="min-w-0">
            <div className="truncate font-display text-sm font-extrabold tracking-tight text-white">
              KBOX Remote Control
            </div>
            <div className="flex items-center gap-1.5 text-[10px] font-semibold">
              {connectionOk ? (
                <>
                  <Wifi size={11} className="shrink-0 text-emerald-400" />
                  <span className="truncate text-emerald-300">{connectionMsg}</span>
                </>
              ) : (
                <>
                  <WifiOff size={11} className="shrink-0 text-amber-400" />
                  <span className="truncate text-amber-300">{connectionMsg}</span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            data-theme-ignore="true"
            onClick={() => setScannerOpen(true)}
            style={connectionOk ? undefined : { backgroundColor: accentColor }}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition ${
              connectionOk
                ? 'bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-400/40 hover:bg-emerald-500/30'
                : 'text-white shadow-lg hover:brightness-110'
            }`}
          >
            <QrCode size={15} />
            <span>{connectionOk ? 'Đổi Box' : 'Quét QR TV'}</span>
          </button>
          <a
            href="/"
            title="Quay về màn hình TV Box Studio"
            className="hidden sm:inline-flex items-center gap-1 rounded-xl bg-white/5 px-2.5 py-2 text-xs font-semibold text-slate-300 ring-1 ring-white/10 hover:bg-white/10 hover:text-white transition"
          >
            <Tv size={14} />
            <span>Studio</span>
          </a>
        </div>
      </header>

      {/* Tier 1: Exact In-App 4 Folder Tabs */}
      <div className="shrink-0 space-y-2 border-b border-white/10 bg-[#0A0D13] px-3 py-2.5">
        <div className="grid grid-cols-4 gap-1.5">
          {(
            [
              { id: 'KARAOKE', label: 'KARAOKE', el: 'tabKaraoke', color: tabColors.karaoke, Icon: Mic },
              { id: 'YOUTUBE', label: 'YOUTUBE', el: 'tabYoutube', color: tabColors.youtube, Icon: Play },
              { id: 'SOUNDCLOUD', label: 'SOUNDCLOUD', el: 'tabSoundcloud', color: tabColors.soundcloud, Icon: Music2 },
              { id: 'EFFECTS', label: 'HIỆU ỨNG', el: 'tabEffects', color: tabColors.effects, Icon: SlidersHorizontal },
            ] as const
          ).map(({ id, label, el, color, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                data-ui-el={el}
                onClick={() => {
                  setActiveTab(id);
                  setMobilePanel('songs');
                  if (id === 'KARAOKE') setSearchQuery('KARAOKE ');
                  if (id === 'YOUTUBE') {
                    setSearchQuery('KARAOKE ');
                    setYtSearchNonce((n) => n + 1);
                  }
                  if (id === 'SOUNDCLOUD') {
                    setSearchQuery('');
                    setScSearchNonce((n) => n + 1);
                  }
                }}
                style={
                  active
                    ? {
                        boxShadow: `0 0 0 2px ${color}`,
                        backgroundColor: `${color}30`,
                      }
                    : { backgroundColor: `${color}14` }
                }
                className="flex min-w-0 items-center justify-center gap-1 rounded-xl px-2 py-2.5 ring-1 ring-white/10 transition hover:brightness-110"
              >
                <Icon size={14} className="shrink-0" style={{ color }} />
                <span className="truncate font-display text-[10px] sm:text-xs font-bold text-white">
                  {label}
                </span>
              </button>
            );
          })}
        </div>

        {/* Search Bar + Mobile List/Queue Switch */}
        <div className="flex items-center gap-2">
          {activeTab !== 'EFFECTS' && (
            <div className="relative flex flex-1 items-center">
              <Search
                size={15}
                className="pointer-events-none absolute left-3 text-slate-400"
              />
              <input
                ref={searchInputRef}
                type="text"
                data-ui-el="searchBar"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    if (activeTab === 'YOUTUBE') setYtSearchNonce((n) => n + 1);
                    if (activeTab === 'SOUNDCLOUD') setScSearchNonce((n) => n + 1);
                  }
                }}
                placeholder={
                  activeTab === 'SOUNDCLOUD'
                    ? 'Tìm nhạc SoundCloud...'
                    : 'Nhập tên bài hát, ca sĩ hoặc chữ cái đầu...'
                }
                className="w-full rounded-xl bg-black/70 py-2 pl-9 pr-9 text-xs sm:text-sm text-white placeholder:text-slate-500 ring-1 ring-white/15 focus:outline-none focus:ring-amber-400/60"
              />
              {searchQuery && (
                <button
                  type="button"
                  data-theme-ignore="true"
                  onClick={() => {
                    setSearchQuery(activeTab === 'SOUNDCLOUD' ? '' : 'KARAOKE ');
                    searchInputRef.current?.focus();
                  }}
                  className="absolute right-2 rounded-md p-1 text-slate-400 hover:bg-white/10 hover:text-white"
                  aria-label="Xóa từ khóa"
                >
                  <X size={14} />
                </button>
              )}
            </div>
          )}

          {activeTab === 'EFFECTS' && (
            <div className="flex-1 text-xs font-semibold text-slate-300">
              Chọn hiệu ứng sân khấu phát trực tiếp lên TV
            </div>
          )}

          <button
            type="button"
            data-theme-ignore="true"
            onClick={() =>
              setMobilePanel((p) => (p === 'songs' ? 'queue' : 'songs'))
            }
            className={`inline-flex md:hidden shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold ring-1 transition ${
              mobilePanel === 'queue'
                ? 'bg-amber-500/25 text-amber-200 ring-amber-400/50'
                : 'bg-white/8 text-slate-200 ring-white/15'
            }`}
          >
            <ListMusic size={14} />
            <span>{sharedState.queue.length}</span>
          </button>
        </div>
      </div>

      {/* Main 16:9 In-App Layout adapted for Phone & Tablet:
          - Left column: 16:9 Thumbnail-Only Preview (NO video!) + Transport Controls + Queue
          - Right column: Song / Effects Catalog (exact In-App split) */}
      <main className="flex min-h-0 flex-1 flex-col md:grid md:grid-cols-[1.08fr_0.92fr] lg:grid-cols-[1.12fr_0.88fr] gap-0 overflow-hidden">
        {/* LEFT COLUMN (mirrors In-App left video + controls + queue column) */}
        <section
          className={`flex-col border-b md:border-b-0 md:border-r border-white/10 bg-[#0A0E14] p-2.5 gap-2.5 flex md:min-h-0 md:overflow-y-auto ${
            mobilePanel === 'queue' ? 'min-h-0 flex-1 overflow-y-auto' : 'shrink-0'
          }`}
        >
          {/* Exact 16:9 Thumbnail-Only Preview Stage (never plays video on Remote) */}
          <div className="shrink-0 rounded-2xl bg-[#040608] p-1.5 ring-1 ring-white/12 shadow-2xl">
            <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-[#10141C]">
              {(() => {
                const thumbUrl = getSongThumbUrl(sharedState.currentSong);
                const cur = sharedState.currentSong;
                return (
                  <>
                    {thumbUrl ? (
                      <img
                        src={thumbUrl}
                        alt={cur?.title || 'Ảnh thu nhỏ bài hát'}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 bg-gradient-to-br from-[#121826] to-[#080B10] text-slate-400">
                        <Music2 size={32} className="text-slate-500" />
                        <span className="text-xs font-semibold">
                          {cur ? 'Không có ảnh thu nhỏ' : 'TV đang chờ bài hát'}
                        </span>
                      </div>
                    )}
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-black/35" />

                    {/* Top-left KBOX + Source badge (mirrors In-App TV frame) */}
                    <div className="pointer-events-none absolute left-2 top-2 right-2 flex items-center justify-between gap-1.5">
                      <div className="flex items-center gap-1.5">
                        <span className="rounded-md bg-black/75 px-1.5 py-0.5 text-[9px] font-extrabold tracking-wider text-amber-300 ring-1 ring-white/15">
                          KBOX
                        </span>
                        <span
                          className={`rounded-md px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wide text-white shadow ${
                            cur?.sourceType === 'YOUTUBE'
                              ? 'bg-red-600/90'
                              : cur?.sourceType === 'SOUNDCLOUD'
                              ? 'bg-orange-500/90'
                              : cur
                              ? 'bg-emerald-600/90'
                              : 'bg-white/15'
                          }`}
                        >
                          {cur ? cur.sourceType : 'CHỜ PHÁT'}
                        </span>
                      </div>
                      <span className="rounded-md bg-black/75 px-1.5 py-0.5 text-[9px] font-semibold text-amber-200 ring-1 ring-white/15">
                        Chỉ hiển thị ảnh
                      </span>
                    </div>

                    {/* Paused indicator */}
                    {cur && !sharedState.isPlaying && (
                      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                        <div className="inline-flex items-center gap-1.5 rounded-xl bg-black/80 px-3 py-1.5 text-xs font-extrabold text-amber-300 ring-1 ring-amber-400/40 shadow-xl">
                          <Pause size={14} />
                          <span>TẠM DỪNG</span>
                        </div>
                      </div>
                    )}

                    {/* Bottom song info strip */}
                    <div className="pointer-events-none absolute bottom-2 left-2.5 right-2.5 flex items-end justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs sm:text-sm font-bold text-white drop-shadow">
                          {cur ? cur.title : 'Chưa phát bài nào trên TV'}
                        </div>
                        <div className="truncate text-[10px] text-slate-300 drop-shadow">
                          {cur
                            ? `${cur.singer || cur.sourceType} · Đang phát video trên TV`
                            : 'Chọn bài bên phải để phát lên TV'}
                        </div>
                      </div>
                      <span className="shrink-0 rounded-md bg-black/75 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-300 tabular-nums">
                        {sharedState.volume}%
                      </span>
                    </div>
                  </>
                );
              })()}
            </div>
          </div>

          {/* Exact In-App Transport Controls Bar (directly under the 16:9 Thumbnail frame) */}
          <div className="shrink-0 space-y-2 rounded-2xl bg-[#0D1219] p-2 ring-1 ring-white/10">
            <div className="grid grid-cols-6 gap-1.5">
              <button
                type="button"
                data-ui-el="btnPlay"
                onClick={() => void dispatchCommand({ type: 'TOGGLE_PLAY' })}
                style={{ backgroundColor: accentColor }}
                className="flex flex-col items-center justify-center gap-0.5 rounded-xl py-2 text-white font-bold shadow hover:brightness-110 transition"
              >
                {sharedState.isPlaying ? <Pause size={15} /> : <Play size={15} />}
                <span className="text-[9px] leading-none">
                  {sharedState.isPlaying ? 'Tạm' : 'Phát'}
                </span>
              </button>

              <button
                type="button"
                data-ui-el="btnNext"
                onClick={() => void dispatchCommand({ type: 'NEXT' }, 'Đã qua bài')}
                className="flex flex-col items-center justify-center gap-0.5 rounded-xl bg-white/10 py-2 text-white font-semibold hover:bg-white/15 transition"
              >
                <SkipForward size={15} />
                <span className="text-[9px] leading-none">Qua bài</span>
              </button>

              <button
                type="button"
                data-ui-el="btnReplay"
                onClick={() =>
                  void dispatchCommand({ type: 'REPLAY' }, 'Đang hát lại từ đầu')
                }
                className="flex flex-col items-center justify-center gap-0.5 rounded-xl bg-white/10 py-2 text-white font-semibold hover:bg-white/15 transition"
              >
                <RotateCcw size={15} />
                <span className="text-[9px] leading-none">Hát lại</span>
              </button>

              <button
                type="button"
                data-ui-el="btnVocal"
                onClick={() => void dispatchCommand({ type: 'TOGGLE_VOCAL' })}
                className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-2 font-semibold transition ${
                  sharedState.vocalOn
                    ? 'bg-emerald-500/25 text-emerald-200 ring-1 ring-emerald-400/50'
                    : 'bg-white/10 text-white hover:bg-white/15'
                }`}
              >
                <Mic size={15} />
                <span className="text-[9px] leading-none">
                  {sharedState.vocalOn ? 'Có lời' : 'Tách lời'}
                </span>
              </button>

              <button
                type="button"
                data-ui-el="btnVolDown"
                onClick={() => void dispatchCommand({ type: 'VOLUME_DOWN' })}
                className="flex flex-col items-center justify-center gap-0.5 rounded-xl bg-white/10 py-2 text-white font-semibold hover:bg-white/15 transition"
              >
                <Volume1 size={15} />
                <span className="text-[9px] leading-none">Âm -</span>
              </button>

              <button
                type="button"
                data-ui-el="btnVolUp"
                onClick={() => void dispatchCommand({ type: 'VOLUME_UP' })}
                className="flex flex-col items-center justify-center gap-0.5 rounded-xl bg-white/10 py-2 text-white font-semibold hover:bg-white/15 transition"
              >
                <Volume2 size={15} />
                <span className="text-[9px] leading-none">Âm +</span>
              </button>
            </div>

            <div className="flex items-center gap-2 px-1">
              <Volume1 size={13} className="shrink-0 text-slate-400" />
              <input
                type="range"
                min={0}
                max={100}
                value={sharedState.volume}
                onChange={(e) =>
                  void dispatchCommand({
                    type: 'VOLUME_SET',
                    volume: Number(e.target.value),
                  })
                }
                aria-label="Âm lượng TV"
                className="h-1.5 flex-1 cursor-pointer"
                style={{ accentColor }}
              />
              <span className="w-8 text-right font-mono text-[10px] font-bold text-amber-300 tabular-nums">
                {sharedState.volume}%
              </span>
              {sharedState.currentSong && (
                <button
                  type="button"
                  data-theme-ignore="true"
                  onClick={() =>
                    void dispatchCommand(
                      { type: 'STOP' },
                      'Đã dừng phát trên TV'
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-lg bg-rose-500/20 px-2 py-1 text-[10px] font-bold text-rose-200 ring-1 ring-rose-500/35 hover:bg-rose-500/30 transition shrink-0"
                >
                  <Square size={9} />
                  <span>Dừng</span>
                </button>
              )}
            </div>
          </div>

          {/* Queue Panel directly beneath preview + controls (hidden on narrow mobile when viewing songs tab) */}
          <div
            className={`min-h-[140px] flex-1 flex-col overflow-hidden rounded-2xl bg-[#0D1219] ring-1 ring-white/10 ${
              mobilePanel === 'queue' ? 'flex' : 'hidden md:flex'
            }`}
          >
            <div className="flex shrink-0 items-center justify-between border-b border-white/10 px-3 py-2">
              <div className="flex items-center gap-1.5">
                <ListMusic size={14} style={{ color: accentColor }} />
                <span className="font-display text-xs font-bold text-white">
                  Bài phát tiếp theo ({sharedState.queue.length})
                </span>
              </div>
              {sharedState.queue.length > 0 && (
                <button
                  type="button"
                  data-theme-ignore="true"
                  onClick={() =>
                    void dispatchCommand(
                      { type: 'QUEUE_CLEAR' },
                      'Đã xóa toàn bộ hàng đợi'
                    )
                  }
                  className="rounded-md bg-white/5 px-2 py-0.5 text-[10px] font-semibold text-rose-300 hover:bg-rose-500/20"
                >
                  Xóa hết
                </button>
              )}
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto p-2 space-y-1.5">
              {sharedState.queue.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-1.5 py-6 text-center text-[11px] text-slate-500">
                  <ListMusic size={22} className="text-slate-700" />
                  <span>Hàng đợi trống. Chọn bài để gửi lên TV.</span>
                </div>
              ) : (
                sharedState.queue.map((song, idx) => (
                  <div
                    key={`${song.id}-${idx}`}
                    data-ui-el="queueItem"
                    className="flex items-center gap-2 rounded-xl bg-[#121720] p-2 ring-1 ring-white/10"
                  >
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-white/8 text-[10px] font-bold text-amber-300">
                      {idx + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-bold text-white">
                        {song.title}
                      </div>
                      <div className="truncate text-[10px] text-slate-400">
                        {song.singer}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      {idx > 0 && (
                        <button
                          type="button"
                          data-theme-ignore="true"
                          title="Ưu tiên lên đầu"
                          onClick={() =>
                            void dispatchCommand(
                              {
                                type: 'QUEUE_PRIORITIZE',
                                songId: song.id,
                                queueIndex: idx,
                              },
                              `Đã ưu tiên "${song.title}"`
                            )
                          }
                          className="rounded-lg bg-amber-500/20 p-1.5 text-amber-300 hover:bg-amber-500/35"
                        >
                          <ArrowUp size={12} />
                        </button>
                      )}
                      <button
                        type="button"
                        data-theme-ignore="true"
                        title="Xóa khỏi hàng đợi"
                        onClick={() =>
                          void dispatchCommand({
                            type: 'QUEUE_REMOVE',
                            songId: song.id,
                            queueIndex: idx,
                          })
                        }
                        className="rounded-lg bg-white/5 p-1.5 text-slate-400 hover:bg-rose-500/25 hover:text-rose-200"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>

        {/* RIGHT COLUMN: Song / Effects Catalog (mirrors In-App right column) */}
        <section
          className={`min-h-0 flex-1 overflow-y-auto bg-[#080B10] p-2.5 ${
            mobilePanel === 'queue' ? 'hidden md:block' : 'block'
          }`}
        >
          {activeTab === 'EFFECTS' ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5">
              {effectsList.map((fx) => {
                const active = sharedState.activeEffectId === fx.id;
                return (
                  <button
                    key={fx.id}
                    type="button"
                    data-ui-el="songCard"
                    onClick={() =>
                      void dispatchCommand(
                        { type: 'SET_EFFECT', effectId: fx.id },
                        `Hiệu ứng TV: ${fx.name}`
                      )
                    }
                    style={
                      active
                        ? { boxShadow: `0 0 0 2px ${accentColor}` }
                        : undefined
                    }
                    className={`flex flex-col items-start justify-between gap-2 rounded-xl p-3 text-left ring-1 transition ${
                      active
                        ? 'bg-amber-500/20 text-white ring-amber-400/60'
                        : 'bg-[#12161E] text-slate-200 ring-white/10 hover:bg-[#191F2B]'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between">
                      <SlidersHorizontal size={16} style={{ color: active ? accentColor : '#94A3B8' }} />
                      {active && (
                        <span className="rounded bg-amber-500/30 px-1.5 py-0.5 text-[9px] font-bold text-amber-200">
                          ĐANG BẬT
                        </span>
                      )}
                    </div>
                    <span className="font-display text-xs font-bold leading-snug">
                      {fx.name}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <>
              <div className="mb-2 flex items-center justify-between text-[11px] text-slate-400">
                <span>
                  {isSearching
                    ? 'Đang tìm bài hát mới...'
                    : `${displayedSongs.length} bài hát · Chạm để chọn · Bấm Phát để hát ngay`}
                </span>
                {(activeTab === 'YOUTUBE' || activeTab === 'SOUNDCLOUD') && (
                  <button
                    type="button"
                    data-theme-ignore="true"
                    onClick={() => {
                      if (activeTab === 'YOUTUBE') setYtSearchNonce((n) => n + 1);
                      else setScSearchNonce((n) => n + 1);
                    }}
                    className="inline-flex items-center gap-1 rounded-md bg-white/5 px-2 py-1 text-[10px] font-semibold text-slate-300 hover:bg-white/10"
                  >
                    <RefreshCw size={11} />
                    <span>Làm mới</span>
                  </button>
                )}
              </div>

              {displayedSongs.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-2 rounded-2xl bg-[#10141C] py-16 text-center ring-1 ring-white/10">
                  <Search size={28} className="text-slate-600" />
                  <p className="text-xs text-slate-400">
                    Không tìm thấy bài hát phù hợp. Hãy thử từ khóa khác.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5">
                  {displayedSongs.map((song) => (
                    <SongCardThumb
                      key={song.id}
                      song={song}
                      wallpaperId={DEFAULT_STATE.settings.wallpaperId}
                      customWallpaperUrl={null}
                      accentColor={accentColor}
                      isQueued={queuedIdSet.has(song.id)}
                      isCurrent={sharedState.currentSong?.id === song.id}
                      onAddToQueue={(s) =>
                        void dispatchCommand(
                          { type: 'QUEUE_ADD', song: s },
                          `Đã thêm "${s.title}" vào hàng đợi`
                        )
                      }
                      onPlayNow={(s) =>
                        void dispatchCommand(
                          { type: 'PLAY_SONG', song: s },
                          `Đang phát "${s.title}" trên TV`
                        )
                      }
                    />
                  ))}
                </div>
              )}
            </>
          )}
        </section>
      </main>

      {/* Toast Notification */}
      {toast && (
        <div className="pointer-events-none fixed left-1/2 top-16 z-50 -translate-x-1/2 rounded-xl bg-black/90 px-4 py-2 text-xs font-semibold text-white ring-1 ring-white/20 shadow-2xl">
          {toast}
        </div>
      )}

      {/* QR Scanner & Manual Box Pairing Modal */}
      <QrScannerModal
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onPaired={handlePaired}
        currentTarget={target}
        accentColor={accentColor}
        onDisconnect={handleDisconnect}
      />
    </div>
  );
}
