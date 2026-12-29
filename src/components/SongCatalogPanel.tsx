import {
  FileUp,
  Film,
  Image as ImageIcon,
  ListPlus,
  Pencil,
  Play,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { BulkImportModal } from './BulkImportModal';
import { useMemo, useRef, useState } from 'react';
import {
  formatDuration,
  getInitialsSearch,
  normalizeVietnamese,
} from '../data/defaults';
import type {
  CustomStageMedia,
  DemoSong,
  EffectBlendMode,
  KaraokeEffectItem,
  SourceType,
  TvBannerItem,
  VocalMode,
  VoiceTone,
  YoutubeCategory,
} from '../types';
import { TV_BANNER_PREFIX } from '../utils/localMediaStore';
import {
  loadOembedCache,
  type OembedCacheMap,
  saveOembedCache,
  YoutubeOembedPanel,
} from './YoutubeOembedPanel';
import {
  loadYoutubePlayerConfig,
  type YoutubePlayerModeConfig,
  YoutubePlayerModeCard,
} from './YoutubePlayerModeCard';
import {
  compressPosterFileToDataUrl,
  loadVideoPosterUrl,
  saveVideoPosterUrl,
} from '../utils/videoPosterStore';
import { TvLogoOverlayPanel } from './TvLogoOverlayPanel';

export type CatalogFilter =
  | 'ALL'
  | 'SERVER'
  | 'YOUTUBE'
  | 'SOUNDCLOUD'
  | 'LATEST'
  | 'DEMO'
  | 'TV_BANNER'
  | 'TV_LOGO'
  | 'ADD_EFFECT';

interface SongCatalogPanelProps {
  songs: DemoSong[];
  lastSyncDate: string;
  serverBaseUrl?: string;
  accentColor: string;
  activeFilter: CatalogFilter;
  onChangeFilter: (f: CatalogFilter) => void;
  onPlaySong: (song: DemoSong) => void;
  onAddToQueue: (song: DemoSong) => void;
  onSaveSong: (song: DemoSong) => void;
  onBulkImportSongs?: (
    songs: DemoSong[],
    mode: 'merge' | 'replace',
    localFiles?: Record<string, File>
  ) => void;
  onDeleteSong: (id: string) => void;
  onNotify: (message: string) => void;
  previewDemoMedia?: CustomStageMedia | null;
  onSetPreviewDemoMedia?: (media: CustomStageMedia | null, file?: File) => void;
  tvBanners?: TvBannerItem[];
  onAddTvBanners?: (items: TvBannerItem[], fileMap?: Record<string, File>) => void;
  onDeleteTvBanner?: (id: string) => void;
  customEffects?: KaraokeEffectItem[];
  onAddCustomEffect?: (effect: KaraokeEffectItem) => void;
  onDeleteCustomEffect?: (id: string) => void;
}

const EMPTY_FORM: DemoSong = {
  id: '',
  code: '',
  title: '',
  singer: '',
  author: '',
  tone: 'NAM',
  sourceType: 'SERVER',
  mediaUrl: '',
  youtubeId: '',
  youtubeCategory: 'KARAOKE',
  vocalMode: 'DUAL_TRACK',
  durationSec: 240,
  updatedAt: new Date().toISOString().slice(0, 10),
  playCount: 0,
};

export function extractYoutubeId(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const match = trimmed.match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([A-Za-z0-9_-]{11})/);
  return match ? match[1] : trimmed;
}

export function SongCatalogPanel({
  songs,
  lastSyncDate,
  serverBaseUrl = '',
  accentColor,
  activeFilter,
  onChangeFilter,
  onPlaySong,
  onAddToQueue,
  onSaveSong,
  onBulkImportSongs,
  onDeleteSong,
  onNotify,
  previewDemoMedia = null,
  onSetPreviewDemoMedia,
  tvBanners = [],
  onAddTvBanners,
  onDeleteTvBanner,
  customEffects = [],
  onAddCustomEffect,
  onDeleteCustomEffect,
}: SongCatalogPanelProps) {
  const [query, setQuery] = useState('');
  const [editingSong, setEditingSong] = useState<DemoSong | null>(null);
  const [showBulkImport, setShowBulkImport] = useState(false);
  const [demoUrlInput, setDemoUrlInput] = useState('');
  const [demoUrlKind, setDemoUrlKind] = useState<'video' | 'image'>('video');
  const [bannerTitleInput, setBannerTitleInput] = useState('');
  const [bannerUrlInput, setBannerUrlInput] = useState('');
  const [oembedCache, setOembedCache] = useState<OembedCacheMap>(loadOembedCache);
  const [showBlockedOnly, setShowBlockedOnly] = useState(false);
  const [checkingSingleId, setCheckingSingleId] = useState<string | null>(null);
  const [ytPlayerConfig, setYtPlayerConfig] = useState<YoutubePlayerModeConfig>(
    loadYoutubePlayerConfig
  );
  const [videoPosterUrl, setVideoPosterUrl] = useState<string>(loadVideoPosterUrl);
  const [posterUrlInput, setPosterUrlInput] = useState('');
  const [fxName, setFxName] = useState('');
  const [fxUrl, setFxUrl] = useState('');
  const [fxKind, setFxKind] = useState<'video' | 'image'>('video');
  const [fxBlend, setFxBlend] = useState<EffectBlendMode>('screen');
  const demoFileInputRef = useRef<HTMLInputElement>(null);
  const posterFileInputRef = useRef<HTMLInputElement>(null);
  const bannerFileInputRef = useRef<HTMLInputElement>(null);
  const effectFileInputRef = useRef<HTMLInputElement>(null);

  const handleUploadCustomEffectFile = (file: File | undefined) => {
    if (!file || !onAddCustomEffect) return;
    const isVideo =
      file.type.startsWith('video/') || /\.(webm|mp4|mov)$/i.test(file.name);
    const isWebm = file.type === 'video/webm' || /\.webm$/i.test(file.name);
    const isAlphaImg =
      file.type === 'image/gif' ||
      file.type === 'image/webp' ||
      file.type === 'image/png';
    const url = URL.createObjectURL(file);
    const cleanName = fxName.trim() || file.name.replace(/\.[^.]+$/, '').slice(0, 28);
    onAddCustomEffect({
      id: `fx-custom-${Date.now()}`,
      name: cleanName,
      kind: isVideo ? 'video' : 'image',
      mediaUrl: url,
      blendMode: isWebm || isAlphaImg ? 'normal' : fxBlend,
      accentColor: '#A855F7',
      isCustom: true,
    });
    setFxName('');
    setFxUrl('');
    onNotify(`Đã thêm kỹ xảo: ${cleanName}`);
  };

  const handleSaveCustomEffectUrl = () => {
    const trimmed = fxUrl.trim();
    if (!trimmed || !onAddCustomEffect) return;
    const cleanName = fxName.trim() || 'Kỹ xảo tùy chỉnh';
    onAddCustomEffect({
      id: `fx-custom-${Date.now()}`,
      name: cleanName,
      kind: fxKind,
      mediaUrl: trimmed,
      blendMode: fxBlend,
      accentColor: '#A855F7',
      isCustom: true,
    });
    setFxName('');
    setFxUrl('');
    onNotify(`Đã thêm kỹ xảo: ${cleanName}`);
  };

  const youtubeSongs = useMemo(
    () => songs.filter((s) => s.sourceType === 'YOUTUBE'),
    [songs]
  );

  const handleUpdateOembedCache = (next: OembedCacheMap) => {
    setOembedCache(next);
    saveOembedCache(next);
  };

  const handleClearOembedCache = () => {
    setOembedCache({});
    saveOembedCache({});
    setShowBlockedOnly(false);
    onNotify('Đã xóa cache oEmbed YouTube.');
  };

  const handleCheckSingleYoutube = async (youtubeId: string) => {
    const id = youtubeId.trim();
    if (!/^[A-Za-z0-9_-]{11}$/.test(id)) return;
    setCheckingSingleId(id);
    try {
      const res = await fetch(`/api/youtube/check-embed?ids=${encodeURIComponent(id)}`);
      if (!res.ok) throw new Error();
      const data = (await res.json()) as { results?: Record<string, boolean> };
      const ok = Boolean(data.results?.[id]);
      const nextCache: OembedCacheMap = {
        ...oembedCache,
        [id]: { embeddable: ok, checkedAt: Date.now() },
      };
      handleUpdateOembedCache(nextCache);
      onNotify(
        ok
          ? `${id}: Chủ kênh cho phép phát nhúng web.`
          : `${id}: Video bị chặn nhúng web hoặc không khả dụng.`
      );
    } catch {
      onNotify('Không kiểm tra được oEmbed lúc này.');
    } finally {
      setCheckingSingleId(null);
    }
  };

  const handleDeleteBlockedSongs = (ids: string[]) => {
    if (ids.length === 0) return;
    for (const id of ids) {
      onDeleteSong(id);
    }
    setShowBlockedOnly(false);
    onNotify(`Đã xóa ${ids.length} bài YouTube bị chặn phát web.`);
  };

  const filteredSongs = useMemo(() => {
    const q = normalizeVietnamese(query);
    return songs
      .filter((s) => {
        if (activeFilter === 'SERVER' && s.sourceType !== 'SERVER') return false;
        if (activeFilter === 'YOUTUBE' && s.sourceType !== 'YOUTUBE') return false;
        if (activeFilter === 'SOUNDCLOUD' && s.sourceType !== 'SOUNDCLOUD') return false;
        if (activeFilter === 'LATEST' && s.updatedAt <= lastSyncDate) return false;
        if (showBlockedOnly) {
          if (s.sourceType !== 'YOUTUBE') return false;
          if (oembedCache[s.youtubeId.trim()]?.embeddable !== false) return false;
        }
        if (!q) return true;
        return (
          normalizeVietnamese(s.title).includes(q) ||
          getInitialsSearch(s.title).includes(q) ||
          normalizeVietnamese(s.singer).includes(q) ||
          s.code.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [songs, activeFilter, lastSyncDate, query, showBlockedOnly, oembedCache]);

  const counts = useMemo(
    () => ({
      all: songs.length,
      server: songs.filter((s) => s.sourceType === 'SERVER').length,
      youtube: songs.filter((s) => s.sourceType === 'YOUTUBE').length,
      soundcloud: songs.filter((s) => s.sourceType === 'SOUNDCLOUD').length,
      latest: songs.filter((s) => s.updatedAt > lastSyncDate).length,
    }),
    [songs, lastSyncDate]
  );

  const openNewModal = () => {
    setEditingSong({
      ...EMPTY_FORM,
      id: `song-${Date.now()}`,
      code: String(50700 + songs.length),
      updatedAt: new Date().toISOString().slice(0, 10),
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSong) return;
    if (!editingSong.title.trim()) {
      onNotify('Vui lòng nhập tên bài hát.');
      return;
    }
    const cleaned: DemoSong = {
      ...editingSong,
      title: editingSong.title.trim(),
      singer: editingSong.singer.trim() || 'Đang cập nhật',
      code: editingSong.code.trim() || '00000',
      youtubeId:
        editingSong.sourceType === 'YOUTUBE'
          ? extractYoutubeId(editingSong.youtubeId)
          : '',
      mediaUrl:
        editingSong.sourceType === 'SERVER' || editingSong.sourceType === 'SOUNDCLOUD'
          ? editingSong.mediaUrl.trim()
          : '',
      fallbackMediaUrl:
        editingSong.sourceType === 'YOUTUBE'
          ? (editingSong.fallbackMediaUrl ?? '').trim()
          : undefined,
    };
    onSaveSong(cleaned);
    setEditingSong(null);
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-[#13161B] p-1 ring-1 ring-white/8">
          {(
            [
              { id: 'ALL', label: `Tất cả (${counts.all})` },
              { id: 'SERVER', label: `Kho Server (${counts.server})` },
              { id: 'YOUTUBE', label: `YouTube (${counts.youtube})` },
              { id: 'SOUNDCLOUD', label: `SoundCloud (${counts.soundcloud})` },
              { id: 'LATEST', label: `Mới cập nhật (${counts.latest})` },
              { id: 'DEMO', label: `Video/Ảnh Demo (${previewDemoMedia ? 1 : 0})` },
              { id: 'TV_BANNER', label: `Banner TV (${tvBanners.length})` },
              { id: 'TV_LOGO', label: 'Chèn Logo' },
              { id: 'ADD_EFFECT', label: `Thêm kỹ xảo (${customEffects.length})` },
            ] as { id: CatalogFilter; label: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChangeFilter(tab.id)}
              style={
                activeFilter === tab.id
                  ? { backgroundColor: accentColor, color: '#FFFFFF' }
                  : undefined
              }
              className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                activeFilter === tab.id ? '' : 'text-slate-400 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {activeFilter !== 'DEMO' && activeFilter !== 'TV_BANNER' && activeFilter !== 'TV_LOGO' && (
          <div className="flex items-center gap-2 flex-1 sm:flex-initial justify-end">
            <div className="relative flex-1 sm:w-64">
              <Search
                size={14}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Tìm tên, ca sĩ, mã hoặc viết tắt..."
                className="w-full rounded-lg bg-[#13161B] py-1.5 pl-8 pr-3 text-xs text-white placeholder:text-slate-500 ring-1 ring-white/10 focus:outline-none focus:ring-amber-500"
              />
            </div>

            {onBulkImportSongs && (
              <button
                type="button"
                onClick={() => setShowBulkImport(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#13161B] px-3 py-1.5 text-xs font-medium text-slate-200 ring-1 ring-white/12 hover:bg-white/10 hover:text-white whitespace-nowrap shrink-0 transition"
              >
                <FileUp size={14} style={{ color: accentColor }} />
                <span>Import kho video</span>
              </button>
            )}

            <button
              type="button"
              onClick={openNewModal}
              style={{ backgroundColor: accentColor }}
              className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium text-white whitespace-nowrap shrink-0"
            >
              <Plus size={14} />
              <span>Thêm bài hát</span>
            </button>
          </div>
        )}
      </div>

      {/* Dedicated YouTube Player Mode section (Default YouTube & ExoPlayer fallback) */}
      {activeFilter === 'YOUTUBE' && (
        <YoutubePlayerModeCard
          config={ytPlayerConfig}
          accentColor={accentColor}
          onChange={setYtPlayerConfig}
        />
      )}

      {/* Expandable YouTube oEmbed API & Cache Panel */}
      {(activeFilter === 'ALL' || activeFilter === 'YOUTUBE' || activeFilter === 'LATEST') && (
        <YoutubeOembedPanel
          youtubeSongs={youtubeSongs}
          cache={oembedCache}
          accentColor={accentColor}
          showBlockedOnly={showBlockedOnly}
          onToggleBlockedOnly={() => setShowBlockedOnly((v) => !v)}
          onUpdateCache={handleUpdateOembedCache}
          onClearCache={handleClearOembedCache}
          onDeleteBlockedSongs={handleDeleteBlockedSongs}
          onAddSongFromSearch={(song) => {
            onSaveSong(song);
            onNotify(`Đã thêm "${song.title}" vào Kho video.`);
          }}
          onNotify={onNotify}
        />
      )}

      {/* Dedicated DEMO slot: Video or Image played ONLY inside the small preview frame */}
      {activeFilter === 'DEMO' ? (
        <div className="grid grid-cols-1 lg:grid-cols-[1.1fr_0.9fr] gap-4 rounded-xl bg-[#13161B] p-4 sm:p-5 ring-1 ring-white/8">
          <div className="flex flex-col gap-3">
            <div>
              <h2 className="font-display text-sm sm:text-base font-bold text-white">
                Video / Ảnh Demo (chỉ phát trên khung preview nhỏ)
              </h2>
              <p className="mt-1 text-xs text-slate-400">
                Chọn 1 video (MP4/WebM) hoặc hình ảnh (JPG/PNG/WebP/GIF) để chạy lặp trong khung preview nhỏ khi chưa mở bài hát. Không xuất hiện trên màn hình TV.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => demoFileInputRef.current?.click()}
                style={{ backgroundColor: accentColor }}
                className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold text-white hover:opacity-95 whitespace-nowrap"
              >
                <Upload size={14} />
                <span>Chọn file Video / Ảnh</span>
              </button>
              <input
                ref={demoFileInputRef}
                type="file"
                accept="video/*,image/png,image/jpeg,image/webp,image/gif"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (!file || !onSetPreviewDemoMedia) return;
                  const isImage =
                    file.type.startsWith('image/') ||
                    /\.(png|jpe?g|webp|gif)$/i.test(file.name);
                  const url = URL.createObjectURL(file);
                  onSetPreviewDemoMedia(
                    {
                      kind: isImage ? 'image' : 'video',
                      mediaUrl: url,
                      name: file.name,
                      isStoredLocal: true,
                    },
                    file
                  );
                }}
              />
              {previewDemoMedia && onSetPreviewDemoMedia && (
                <button
                  type="button"
                  onClick={() => onSetPreviewDemoMedia(null)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-rose-500/15 px-3 py-2 text-xs font-medium text-rose-300 ring-1 ring-rose-500/30 hover:bg-rose-500/25 whitespace-nowrap"
                >
                  <Trash2 size={13} />
                  <span>Xóa Demo hiện tại</span>
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/8">
              <input
                type="url"
                value={demoUrlInput}
                onChange={(e) => setDemoUrlInput(e.target.value)}
                placeholder="Hoặc dán link trực tiếp video / ảnh Demo..."
                className="min-w-[200px] flex-1 rounded-lg bg-[#0B0D10] px-3 py-2 text-xs text-white placeholder:text-slate-500 ring-1 ring-white/10 focus:outline-none"
              />
              <select
                value={demoUrlKind}
                onChange={(e) => setDemoUrlKind(e.target.value as 'video' | 'image')}
                aria-label="Loại file Demo"
                className="rounded-lg bg-[#0B0D10] px-2.5 py-2 text-xs text-slate-200 ring-1 ring-white/10 focus:outline-none"
              >
                <option value="video">Video</option>
                <option value="image">Hình ảnh</option>
              </select>
              <button
                type="button"
                disabled={!demoUrlInput.trim()}
                onClick={() => {
                  const trimmed = demoUrlInput.trim();
                  if (!trimmed || !onSetPreviewDemoMedia) return;
                  const inferredImg =
                    demoUrlKind === 'image' ||
                    /\.(png|jpe?g|webp|gif)(\?|$)/i.test(trimmed);
                  onSetPreviewDemoMedia({
                    kind: inferredImg ? 'image' : 'video',
                    mediaUrl: trimmed,
                    name: trimmed.split('/').pop()?.slice(0, 36) || 'Demo URL',
                    isStoredLocal: false,
                  });
                  setDemoUrlInput('');
                }}
                className="rounded-lg bg-white/12 px-3.5 py-2 text-xs font-medium text-white hover:bg-white/20 disabled:opacity-40 whitespace-nowrap"
              >
                Lưu link
              </button>
            </div>
          </div>

          <div className="relative aspect-video overflow-hidden rounded-lg bg-[#07080B] ring-1 ring-white/10">
            {previewDemoMedia?.mediaUrl ? (
              previewDemoMedia.kind === 'image' ? (
                <img
                  src={previewDemoMedia.mediaUrl}
                  alt={previewDemoMedia.name}
                  className="h-full w-full object-cover"
                />
              ) : (
                <video
                  src={previewDemoMedia.mediaUrl}
                  autoPlay
                  loop
                  muted
                  playsInline
                  className="h-full w-full object-cover"
                />
              )
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-slate-500">
                <Film size={24} />
                <span className="text-xs">Chưa có Video / Ảnh Demo</span>
              </div>
            )}
            {previewDemoMedia && (
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent px-3 pb-2 pt-5">
                <div className="truncate text-[11px] font-medium text-white">
                  {previewDemoMedia.kind === 'image' ? 'Ảnh' : 'Video'}: {previewDemoMedia.name}
                </div>
              </div>
            )}
          </div>

          {/* Custom Video Loading Poster (replaces Android WebView pixelated gray Play icon) */}
          <div className="lg:col-span-2 grid grid-cols-1 lg:grid-cols-[1.1fr_0.9fr] gap-4 pt-4 border-t border-white/8">
            <div className="flex flex-col gap-3">
              <div>
                <h2 className="font-display text-sm sm:text-base font-bold text-white">
                  Ảnh chờ khi tải video (thay biểu tượng Play xám trên TV Box)
                </h2>
                <p className="mt-1 text-xs text-slate-400">
                  Hiển thị thay cho hình vòng tròn Play mặc định của trình duyệt khi video YouTube đang tải/chờ phát. Nếu để trống sẽ dùng nền đen sạch.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => posterFileInputRef.current?.click()}
                  style={{ backgroundColor: accentColor }}
                  className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold text-white hover:opacity-95 whitespace-nowrap"
                >
                  <ImageIcon size={14} />
                  <span>Chọn ảnh chờ mới</span>
                </button>
                <input
                  ref={posterFileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (!file) return;
                    try {
                      const dataUrl = await compressPosterFileToDataUrl(file);
                      setVideoPosterUrl(dataUrl);
                      saveVideoPosterUrl(dataUrl);
                      onNotify('Đã cập nhật ảnh chờ khi tải video.');
                    } catch {
                      onNotify('Không đọc được file ảnh chờ.');
                    }
                  }}
                />
                {videoPosterUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      setVideoPosterUrl('');
                      saveVideoPosterUrl('');
                      onNotify('Đã đặt lại nền đen sạch khi tải video.');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-rose-500/15 px-3 py-2 text-xs font-medium text-rose-300 ring-1 ring-rose-500/30 hover:bg-rose-500/25 whitespace-nowrap"
                  >
                    <Trash2 size={13} />
                    <span>Xóa (dùng nền đen)</span>
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/8">
                <input
                  type="url"
                  value={posterUrlInput}
                  onChange={(e) => setPosterUrlInput(e.target.value)}
                  placeholder="Hoặc dán link ảnh chờ (JPG / PNG / WebP)..."
                  className="min-w-[200px] flex-1 rounded-lg bg-[#0B0D10] px-3 py-2 text-xs text-white placeholder:text-slate-500 ring-1 ring-white/10 focus:outline-none"
                />
                <button
                  type="button"
                  disabled={!posterUrlInput.trim()}
                  onClick={() => {
                    const trimmed = posterUrlInput.trim();
                    if (!trimmed) return;
                    setVideoPosterUrl(trimmed);
                    saveVideoPosterUrl(trimmed);
                    setPosterUrlInput('');
                    onNotify('Đã lưu link ảnh chờ video.');
                  }}
                  className="rounded-lg bg-white/12 px-3.5 py-2 text-xs font-medium text-white hover:bg-white/20 disabled:opacity-40 whitespace-nowrap"
                >
                  Lưu link
                </button>
              </div>
            </div>

            <div className="relative aspect-video overflow-hidden rounded-lg bg-[#090C11] ring-1 ring-white/10">
              {videoPosterUrl ? (
                <img
                  src={videoPosterUrl}
                  alt="Ảnh chờ khi tải video"
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-slate-500">
                  <ImageIcon size={22} />
                  <span className="text-xs">Đang dùng nền tối sạch (không có icon Play)</span>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : activeFilter === 'TV_BANNER' ? (
        /* Dedicated TV NEW-SONG BANNER section: multiple images shown as slideshow on TV output */
        <div className="flex flex-col gap-4 rounded-xl bg-[#13161B] p-4 sm:p-5 ring-1 ring-white/8">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-sm sm:text-base font-bold text-white">
                Banner bài nhạc mới (xuất riêng ra màn hình TV)
              </h2>
              <p className="mt-1 text-xs text-slate-400">
                Thêm một hoặc nhiều hình ảnh banner giới thiệu bài hát mới. Màn hình TV sẽ tự động trình chiếu (mỗi 6 giây) khi chưa phát bài karaoke — không trùng với Video Demo khung nhỏ.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => bannerFileInputRef.current?.click()}
                style={{ backgroundColor: accentColor }}
                className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold text-white hover:opacity-95 whitespace-nowrap"
              >
                <Upload size={14} />
                <span>Tải ảnh Banner (chọn nhiều)</span>
              </button>
              <input
                ref={bannerFileInputRef}
                type="file"
                multiple
                accept="image/png,image/jpeg,image/webp,image/gif"
                className="hidden"
                onChange={(e) => {
                  const files = e.target.files;
                  if (!files || files.length === 0 || !onAddTvBanners) {
                    e.target.value = '';
                    return;
                  }
                  const today = new Date().toISOString().slice(0, 10);
                  const fileMap: Record<string, File> = {};
                  const newItems: TvBannerItem[] = Array.from(files).map((file, idx) => {
                    const id = `${TV_BANNER_PREFIX}${Date.now()}_${idx}`;
                    fileMap[id] = file;
                    return {
                      id,
                      title: file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim(),
                      mediaUrl: URL.createObjectURL(file),
                      isStoredLocal: true,
                      addedAt: today,
                    };
                  });
                  onAddTvBanners(newItems, fileMap);
                  e.target.value = '';
                }}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 rounded-lg bg-[#0B0D10]/80 p-3 ring-1 ring-white/8">
            <input
              type="text"
              value={bannerTitleInput}
              onChange={(e) => setBannerTitleInput(e.target.value)}
              placeholder="Tên bài hát / ghi chú banner (tùy chọn)..."
              className="min-w-[170px] flex-1 rounded-md bg-[#13161B] px-2.5 py-1.5 text-xs text-white placeholder:text-slate-500 ring-1 ring-white/10 focus:outline-none"
            />
            <input
              type="url"
              value={bannerUrlInput}
              onChange={(e) => setBannerUrlInput(e.target.value)}
              placeholder="Hoặc dán link ảnh banner (.jpg / .png / .webp)..."
              className="min-w-[200px] flex-[1.5] rounded-md bg-[#13161B] px-2.5 py-1.5 text-xs text-white placeholder:text-slate-500 ring-1 ring-white/10 focus:outline-none"
            />
            <button
              type="button"
              disabled={!bannerUrlInput.trim()}
              onClick={() => {
                const url = bannerUrlInput.trim();
                if (!url || !onAddTvBanners) return;
                onAddTvBanners([
                  {
                    id: `${TV_BANNER_PREFIX}${Date.now()}`,
                    title: bannerTitleInput.trim() || 'Banner bài hát mới',
                    mediaUrl: url,
                    isStoredLocal: false,
                    addedAt: new Date().toISOString().slice(0, 10),
                  },
                ]);
                setBannerTitleInput('');
                setBannerUrlInput('');
              }}
              className="rounded-md bg-white/12 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/20 disabled:opacity-40 whitespace-nowrap"
            >
              Thêm link ảnh
            </button>
          </div>

          {tvBanners.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-white/12 py-12 text-center text-slate-400">
              <ImageIcon size={26} className="text-slate-500" />
              <div className="text-xs font-medium text-slate-300">
                Chưa có hình ảnh banner nào cho màn hình TV
              </div>
              <div className="text-[11px] text-slate-500">
                Bấm “Tải ảnh Banner (chọn nhiều)” để thêm ảnh bài hát mới (tự lưu trong bộ nhớ trình duyệt).
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {tvBanners.map((banner, idx) => (
                <div
                  key={banner.id}
                  className="group relative aspect-video overflow-hidden rounded-lg bg-[#07080B] ring-1 ring-white/10"
                >
                  <img
                    src={banner.mediaUrl}
                    alt={banner.title}
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 bg-gradient-to-t from-black/90 via-black/50 to-transparent px-2.5 pb-2 pt-6">
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold text-white">
                        {banner.title}
                      </div>
                      <div className="text-[10px] text-slate-300">
                        Banner #{idx + 1} · {banner.addedAt}
                      </div>
                    </div>
                    {onDeleteTvBanner && (
                      <button
                        type="button"
                        onClick={() => onDeleteTvBanner(banner.id)}
                        aria-label={`Xóa banner ${banner.title}`}
                        className="rounded-md bg-black/65 p-1.5 text-slate-300 hover:bg-rose-500/85 hover:text-white transition shrink-0"
                      >
                        <Trash2 size={12} />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : activeFilter === 'TV_LOGO' ? (
        <TvLogoOverlayPanel accentColor={accentColor} onNotify={onNotify} />
      ) : activeFilter === 'ADD_EFFECT' ? (
        <div className="space-y-4 rounded-xl bg-[#13161B] p-4 ring-1 ring-white/8">
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-white">Thêm kỹ xảo video / GIF</h3>
            <p className="text-xs text-slate-400">
              Kỹ xảo được thêm tại đây sẽ hiển thị trong mục <strong className="text-white">HIỆU ỨNG</strong> và tự tắt sau 5 giây khi kích hoạt.
            </p>
          </div>

          <div className="grid gap-3 rounded-lg bg-[#0B0D10] p-3.5 ring-1 ring-white/10">
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={fxName}
                onChange={(e) => setFxName(e.target.value)}
                placeholder="Tên kỹ xảo (vd: Bướm bay, Pháo hoa vàng)"
                className="min-w-[180px] flex-1 rounded-lg bg-black/60 px-3 py-2 text-xs text-white placeholder:text-slate-500 ring-1 ring-white/15 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => effectFileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-purple-600/25 px-3 py-2 text-xs font-semibold text-purple-200 ring-1 ring-purple-400/35 hover:bg-purple-600/35 whitespace-nowrap"
              >
                <Upload size={13} />
                <span>Chọn file (.webm / .mp4 / .gif)</span>
              </button>
              <input
                ref={effectFileInputRef}
                type="file"
                accept="video/webm,video/mp4,image/gif,image/webp,image/png"
                className="hidden"
                onChange={(e) => {
                  handleUploadCustomEffectFile(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                type="url"
                value={fxUrl}
                onChange={(e) => setFxUrl(e.target.value)}
                placeholder="Hoặc dán link trực tiếp (.webm / .mp4 / .gif)..."
                className="min-w-[200px] flex-1 rounded-lg bg-black/60 px-3 py-2 text-xs text-white placeholder:text-slate-500 ring-1 ring-white/15 focus:outline-none"
              />
              <select
                value={fxKind}
                onChange={(e) => setFxKind(e.target.value as 'video' | 'image')}
                aria-label="Loại kỹ xảo"
                className="rounded-lg bg-black/60 px-2.5 py-2 text-xs text-slate-200 ring-1 ring-white/15 focus:outline-none"
              >
                <option value="video">Video ngắn</option>
                <option value="image">Ảnh động GIF</option>
              </select>
              <select
                value={fxBlend}
                onChange={(e) => setFxBlend(e.target.value as EffectBlendMode)}
                aria-label="Chế độ hòa trộn"
                className="rounded-lg bg-black/60 px-2.5 py-2 text-xs text-slate-200 ring-1 ring-white/15 focus:outline-none"
              >
                <option value="screen">Tách nền đen (Screen)</option>
                <option value="normal">Trong suốt sẵn (Alpha)</option>
              </select>
              <button
                type="button"
                disabled={!fxUrl.trim()}
                onClick={handleSaveCustomEffectUrl}
                style={{ backgroundColor: accentColor }}
                className="inline-flex items-center gap-1 rounded-lg px-4 py-2 text-xs font-bold text-white hover:opacity-90 disabled:opacity-40 whitespace-nowrap"
              >
                <Plus size={13} />
                <span>Lưu kỹ xảo</span>
              </button>
            </div>
          </div>

          {customEffects.length === 0 ? (
            <div className="rounded-lg border border-dashed border-white/15 py-8 text-center text-xs text-slate-400">
              Chưa có kỹ xảo tùy chỉnh nào. Tải file hoặc dán link phía trên để thêm vào mục HIỆU ỨNG.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {customEffects.map((fx) => (
                <div
                  key={fx.id}
                  className="flex items-center justify-between gap-2 rounded-lg bg-[#0B0D10] p-3 ring-1 ring-white/10"
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-semibold text-white">
                      {fx.name}
                    </div>
                    <div className="text-[10px] text-slate-400">
                      {fx.kind === 'video' ? 'Video' : 'GIF/Ảnh'} ·{' '}
                      {fx.blendMode === 'screen' ? 'Screen' : 'Alpha'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteCustomEffect?.(fx.id)}
                    className="rounded-md bg-rose-500/15 p-1.5 text-rose-300 hover:bg-rose-500/25"
                    aria-label="Xóa kỹ xảo"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
      /* Data table */
      <div className="overflow-x-auto rounded-xl bg-[#13161B] ring-1 ring-white/8">
        <table className="w-full min-w-[720px] border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-white/10 text-slate-400 font-medium">
              <th className="py-2.5 pl-4 pr-3 w-20">Mã số</th>
              <th className="py-2.5 px-3">Bài hát & Ca sĩ</th>
              <th className="py-2.5 px-3 w-28">Nguồn phát</th>
              <th className="py-2.5 px-3 w-28">Chế độ lời</th>
              <th className="py-2.5 px-3 w-20">Tone</th>
              <th className="py-2.5 px-3 w-24 text-right">Thời lượng</th>
              <th className="py-2.5 px-3 w-28 text-right">Cập nhật</th>
              <th className="py-2.5 pl-3 pr-4 w-36 text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/6">
            {filteredSongs.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-10 text-center text-slate-400">
                  Không tìm thấy bài hát phù hợp với bộ lọc hiện tại.
                </td>
              </tr>
            ) : (
              filteredSongs.map((song) => {
                const isNew = song.updatedAt > lastSyncDate;
                return (
                  <tr
                    key={song.id}
                    className="h-11 hover:bg-white/4 transition-colors"
                  >
                    <td className="py-2 pl-4 pr-3 font-mono tabular-nums text-slate-300">
                      {song.code}
                    </td>
                    <td className="py-2 px-3">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-white">{song.title}</span>
                        {isNew && (
                          <span
                            className="text-[10px] font-medium"
                            style={{ color: accentColor }}
                          >
                            Mới
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-400">{song.singer}</div>
                    </td>
                    <td className="py-2 px-3">
                      <div className="flex flex-col">
                        <span
                          className="font-medium"
                          style={{
                            color:
                              song.sourceType === 'SERVER'
                                ? accentColor
                                : song.sourceType === 'SOUNDCLOUD'
                                ? '#FB923C'
                                : '#F87171',
                          }}
                        >
                          {song.sourceType === 'SERVER'
                            ? 'Kho Server'
                            : song.sourceType === 'SOUNDCLOUD'
                            ? 'SoundCloud'
                            : 'YouTube'}
                        </span>
                        {song.sourceType === 'YOUTUBE' && (() => {
                          const ytId = song.youtubeId.trim();
                          const status = oembedCache[ytId];
                          const isChecking = checkingSingleId === ytId;
                          return (
                            <div className="flex flex-col gap-0.5">
                              <span className="text-[10px] text-slate-400">
                                {song.youtubeCategory === 'SINGER_MV'
                                  ? 'Nhạc ca sĩ'
                                  : 'Karaoke'}
                              </span>
                              <button
                                type="button"
                                onClick={() => void handleCheckSingleYoutube(ytId)}
                                title="Bấm để kiểm tra lại trạng thái nhúng oEmbed"
                                className={`w-fit text-[10px] font-medium hover:underline ${
                                  isChecking
                                    ? 'text-slate-300'
                                    : status?.embeddable === true
                                    ? 'text-emerald-400'
                                    : status?.embeddable === false
                                    ? 'text-rose-400'
                                    : 'text-slate-500'
                                }`}
                              >
                                {isChecking
                                  ? 'Đang ktra...'
                                  : status?.embeddable === true
                                  ? 'Cho phép web'
                                  : status?.embeddable === false
                                  ? 'Bị chặn web'
                                  : 'Kiểm tra oEmbed'}
                              </button>
                            </div>
                          );
                        })()}
                      </div>
                    </td>
                    <td className="py-2 px-3 text-slate-300">
                      {song.vocalMode === 'DUAL_TRACK'
                        ? '2 track nhạc/lời'
                        : song.vocalMode === 'LR_CHANNEL'
                        ? 'Kênh L/R'
                        : 'Chỉ Beat'}
                    </td>
                    <td className="py-2 px-3 text-slate-300">
                      {song.tone === 'NAM'
                        ? 'Nam'
                        : song.tone === 'NU'
                        ? 'Nữ'
                        : 'Song ca'}
                    </td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-400">
                      {formatDuration(song.durationSec)}
                    </td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-400">
                      {song.updatedAt}
                    </td>
                    <td className="py-2 pl-3 pr-4">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => onPlaySong(song)}
                          title="Phát thử ngay trên TV"
                          className="rounded p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"
                        >
                          <Play size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => onAddToQueue(song)}
                          title="Thêm vào hàng đợi"
                          className="rounded p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"
                        >
                          <ListPlus size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingSong(song)}
                          title="Chỉnh sửa bài hát"
                          className="rounded p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
                        >
                          <Pencil size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteSong(song.id)}
                          title="Xóa bài hát"
                          className="rounded p-1.5 text-slate-400 hover:bg-rose-500/15 hover:text-rose-400"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
      )}

      {/* Add/Edit Song Modal */}
      {editingSong && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleSubmit}
            className="flex w-full max-w-lg flex-col gap-4 rounded-2xl bg-[#13161B] p-5 ring-1 ring-white/15 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="font-display text-base font-semibold text-white">
                {songs.some((s) => s.id === editingSong.id)
                  ? 'Chỉnh sửa bài hát'
                  : 'Thêm bài hát vào kho demo'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingSong(null)}
                className="rounded-md p-1 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X size={16} />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex flex-col gap-1 sm:col-span-2">
                <span className="text-xs text-slate-300">Tên bài hát</span>
                <input
                  type="text"
                  required
                  value={editingSong.title}
                  onChange={(e) =>
                    setEditingSong({ ...editingSong, title: e.target.value })
                  }
                  className="rounded-lg bg-[#0B0D10] px-3 py-2 text-sm text-white ring-1 ring-white/10 focus:outline-none focus:ring-amber-500"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-xs text-slate-300">Ca sĩ</span>
                <input
                  type="text"
                  value={editingSong.singer}
                  onChange={(e) =>
                    setEditingSong({ ...editingSong, singer: e.target.value })
                  }
                  className="rounded-lg bg-[#0B0D10] px-3 py-2 text-sm text-white ring-1 ring-white/10 focus:outline-none focus:ring-amber-500"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-xs text-slate-300">Mã số bài</span>
                <input
                  type="text"
                  value={editingSong.code}
                  onChange={(e) =>
                    setEditingSong({ ...editingSong, code: e.target.value })
                  }
                  className="rounded-lg bg-[#0B0D10] px-3 py-2 font-mono text-sm text-white ring-1 ring-white/10 focus:outline-none focus:ring-amber-500"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-xs text-slate-300">Nguồn phát</span>
                <select
                  value={editingSong.sourceType}
                  onChange={(e) =>
                    setEditingSong({
                      ...editingSong,
                      sourceType: e.target.value as SourceType,
                    })
                  }
                  className="rounded-lg bg-[#0B0D10] px-3 py-2 text-sm text-white ring-1 ring-white/10 focus:outline-none focus:ring-amber-500"
                >
                  <option value="SERVER">Kho Server (MP4 / HLS)</option>
                  <option value="YOUTUBE">YouTube trực tiếp</option>
                  <option value="SOUNDCLOUD">SoundCloud (Audio / Stream)</option>
                </select>
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-xs text-slate-300">Ngày cập nhật video</span>
                <input
                  type="date"
                  value={editingSong.updatedAt}
                  onChange={(e) =>
                    setEditingSong({ ...editingSong, updatedAt: e.target.value })
                  }
                  className="rounded-lg bg-[#0B0D10] px-3 py-2 font-mono text-xs text-white ring-1 ring-white/10 focus:outline-none focus:ring-amber-500"
                />
              </label>

              {editingSong.sourceType === 'YOUTUBE' ? (
                <>
                  <label className="flex flex-col gap-1 sm:col-span-2">
                    <span className="text-xs text-slate-300">Link hoặc Video ID YouTube</span>
                    <input
                      type="text"
                      value={editingSong.youtubeId}
                      placeholder="VD: Zzn9-ATB9aU hoặc https://youtube.com/watch?v=..."
                      onChange={(e) =>
                        setEditingSong({ ...editingSong, youtubeId: e.target.value })
                      }
                      className="rounded-lg bg-[#0B0D10] px-3 py-2 font-mono text-xs text-white ring-1 ring-white/10 focus:outline-none focus:ring-amber-500"
                    />
                  </label>
                  <label className="flex flex-col gap-1 sm:col-span-2">
                    <span className="text-xs text-slate-300">
                      Loại video YouTube (chỉ gồm Karaoke hoặc Nhạc ca sĩ hát)
                    </span>
                    <select
                      value={editingSong.youtubeCategory ?? 'KARAOKE'}
                      onChange={(e) =>
                        setEditingSong({
                          ...editingSong,
                          youtubeCategory: e.target.value as YoutubeCategory,
                        })
                      }
                      className="rounded-lg bg-[#0B0D10] px-3 py-2 text-sm text-white ring-1 ring-white/10 focus:outline-none focus:ring-amber-500"
                    >
                      <option value="KARAOKE">Karaoke (Beat để hát)</option>
                      <option value="SINGER_MV">Nhạc ca sĩ hát (MV / Audio)</option>
                    </select>
                  </label>
                  <label className="flex flex-col gap-1 sm:col-span-2">
                    <span className="text-xs text-slate-300">
                      Link dự phòng ExoPlayer (MP4 / HLS — tùy chọn)
                    </span>
                    <input
                      type="url"
                      value={editingSong.fallbackMediaUrl ?? ''}
                      placeholder="VD: https://server-cua-ban/stream/backup.mp4 (dùng khi YouTube lỗi)"
                      onChange={(e) =>
                        setEditingSong({
                          ...editingSong,
                          fallbackMediaUrl: e.target.value,
                        })
                      }
                      className="rounded-lg bg-[#0B0D10] px-3 py-2 font-mono text-xs text-white ring-1 ring-white/10 focus:outline-none focus:ring-amber-500"
                    />
                  </label>
                </>
              ) : (
                <label className="flex flex-col gap-1 sm:col-span-2">
                  <span className="text-xs text-slate-300">
                    {editingSong.sourceType === 'SOUNDCLOUD'
                      ? 'Đường dẫn SoundCloud / Audio Stream'
                      : 'Đường dẫn file MP4 trên Server (bỏ trống để chạy sân khấu demo)'}
                  </span>
                  <input
                    type="text"
                    value={editingSong.mediaUrl}
                    placeholder={
                      editingSong.sourceType === 'SOUNDCLOUD'
                        ? 'VD: https://soundcloud.com/artist/track-name'
                        : 'VD: http://192.168.1.15:8080/stream/50124.mp4'
                    }
                    onChange={(e) =>
                      setEditingSong({ ...editingSong, mediaUrl: e.target.value })
                    }
                    className="rounded-lg bg-[#0B0D10] px-3 py-2 font-mono text-xs text-white ring-1 ring-white/10 focus:outline-none focus:ring-amber-500"
                  />
                </label>
              )}

              <label className="flex flex-col gap-1">
                <span className="text-xs text-slate-300">Chế độ tách lời</span>
                <select
                  value={editingSong.vocalMode}
                  onChange={(e) =>
                    setEditingSong({
                      ...editingSong,
                      vocalMode: e.target.value as VocalMode,
                    })
                  }
                  className="rounded-lg bg-[#0B0D10] px-3 py-2 text-sm text-white ring-1 ring-white/10 focus:outline-none focus:ring-amber-500"
                >
                  <option value="DUAL_TRACK">2 track nhạc/lời</option>
                  <option value="LR_CHANNEL">Kênh trái/phải (L/R)</option>
                  <option value="BEAT_ONLY">Chỉ Beat</option>
                </select>
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-xs text-slate-300">Tone giọng</span>
                <select
                  value={editingSong.tone}
                  onChange={(e) =>
                    setEditingSong({
                      ...editingSong,
                      tone: e.target.value as VoiceTone,
                    })
                  }
                  className="rounded-lg bg-[#0B0D10] px-3 py-2 text-sm text-white ring-1 ring-white/10 focus:outline-none focus:ring-amber-500"
                >
                  <option value="NAM">Nam</option>
                  <option value="NU">Nữ</option>
                  <option value="SONG_CA">Song ca</option>
                </select>
              </label>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-white/10 pt-3">
              <button
                type="button"
                onClick={() => setEditingSong(null)}
                className="rounded-lg bg-white/10 px-4 py-2 text-xs font-medium text-slate-200 hover:bg-white/15"
              >
                Hủy
              </button>
              <button
                type="submit"
                style={{ backgroundColor: accentColor }}
                className="rounded-lg px-4 py-2 text-xs font-semibold text-white hover:opacity-95"
              >
                Lưu bài hát
              </button>
            </div>
          </form>
        </div>
      )}

      {showBulkImport && onBulkImportSongs && (
        <BulkImportModal
          accentColor={accentColor}
          defaultServerBaseUrl={serverBaseUrl}
          currentCount={songs.length}
          onConfirmImport={onBulkImportSongs}
          onClose={() => setShowBulkImport(false)}
        />
      )}
    </div>
  );
}
