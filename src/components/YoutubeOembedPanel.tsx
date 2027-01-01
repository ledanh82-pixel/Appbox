import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';
import type { DemoSong } from '../types';

export const OEMBED_CACHE_KEY = 'karaoke_box_yt_oembed_cache_v1';
export const OEMBED_CACHE_TTL_MS = 30 * 60 * 1000;

export interface OembedCacheEntry {
  embeddable: boolean;
  checkedAt: number;
}

export type OembedCacheMap = Record<string, OembedCacheEntry>;

export function loadOembedCache(): OembedCacheMap {
  try {
    const raw = localStorage.getItem(OEMBED_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const now = Date.now();
    const out: OembedCacheMap = {};
    for (const [id, val] of Object.entries(parsed)) {
      if (
        /^[A-Za-z0-9_-]{11}$/.test(id) &&
        val &&
        typeof val === 'object' &&
        typeof (val as OembedCacheEntry).embeddable === 'boolean' &&
        typeof (val as OembedCacheEntry).checkedAt === 'number' &&
        now - (val as OembedCacheEntry).checkedAt < OEMBED_CACHE_TTL_MS
      ) {
        out[id] = val as OembedCacheEntry;
      }
    }
    return out;
  } catch {
    return {};
  }
}

export function saveOembedCache(cache: OembedCacheMap): void {
  try {
    localStorage.setItem(OEMBED_CACHE_KEY, JSON.stringify(cache));
  } catch {
    // Ignore storage quota errors
  }
}

function extractYtId(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const match = trimmed.match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([A-Za-z0-9_-]{11})/);
  return match ? match[1] : trimmed;
}

interface SearchTestResult {
  youtubeId: string;
  title: string;
  channel: string;
  durationSec: number;
  durationLabel: string;
}

interface YoutubeOembedPanelProps {
  youtubeSongs: DemoSong[];
  cache: OembedCacheMap;
  accentColor: string;
  showBlockedOnly: boolean;
  onToggleBlockedOnly: () => void;
  onUpdateCache: (next: OembedCacheMap) => void;
  onClearCache: () => void;
  onDeleteBlockedSongs: (ids: string[]) => void;
  onAddSongFromSearch: (song: DemoSong) => void;
  onNotify: (msg: string) => void;
}

export function YoutubeOembedPanel({
  youtubeSongs,
  cache,
  accentColor,
  showBlockedOnly,
  onToggleBlockedOnly,
  onUpdateCache,
  onClearCache,
  onDeleteBlockedSongs,
  onAddSongFromSearch,
  onNotify,
}: YoutubeOembedPanelProps) {
  const [expanded, setExpanded] = useState(false);
  const [checkingAll, setCheckingAll] = useState(false);
  const [quickInput, setQuickInput] = useState('');
  const [quickResult, setQuickResult] = useState<{ id: string; ok: boolean } | null>(null);
  const [quickLoading, setQuickLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchFilteredOut, setSearchFilteredOut] = useState<number | null>(null);
  const [searchResults, setSearchResults] = useState<SearchTestResult[]>([]);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const uniqueYtIds = Array.from(
    new Set(
      youtubeSongs
        .map((s) => s.youtubeId.trim())
        .filter((id) => /^[A-Za-z0-9_-]{11}$/.test(id))
    )
  );

  const allowedIds = uniqueYtIds.filter((id) => cache[id]?.embeddable === true);
  const blockedIds = uniqueYtIds.filter((id) => cache[id]?.embeddable === false);
  const uncheckedIds = uniqueYtIds.filter((id) => cache[id] === undefined);

  const blockedSongIds = youtubeSongs
    .filter((s) => cache[s.youtubeId.trim()]?.embeddable === false)
    .map((s) => s.id);

  const handleCheckAll = async () => {
    if (uniqueYtIds.length === 0) {
      onNotify('Chưa có bài YouTube nào hợp lệ trong Kho video.');
      return;
    }
    setCheckingAll(true);
    try {
      const nextCache: OembedCacheMap = { ...cache };
      const now = Date.now();
      for (let i = 0; i < uniqueYtIds.length; i += 30) {
        const batch = uniqueYtIds.slice(i, i + 30);
        const res = await fetch(
          `/api/youtube/check-embed?ids=${encodeURIComponent(batch.join(','))}`
        );
        if (!res.ok) throw new Error('API kiểm tra oEmbed tạm thời lỗi.');
        const data = (await res.json()) as { results?: Record<string, boolean> };
        for (const [id, ok] of Object.entries(data.results ?? {})) {
          nextCache[id] = { embeddable: Boolean(ok), checkedAt: now };
        }
      }
      onUpdateCache(nextCache);
      const blockedCount = uniqueYtIds.filter(
        (id) => nextCache[id]?.embeddable === false
      ).length;
      onNotify(
        `Đã kiểm tra ${uniqueYtIds.length} bài YouTube: ${
          uniqueYtIds.length - blockedCount
        } cho phép web, ${blockedCount} bị chặn.`
      );
    } catch {
      onNotify('Không kết nối được API kiểm tra oEmbed.');
    } finally {
      setCheckingAll(false);
    }
  };

  const handleQuickCheck = async () => {
    const id = extractYtId(quickInput);
    if (!/^[A-Za-z0-9_-]{11}$/.test(id)) {
      onNotify('Vui lòng nhập đúng ID hoặc link YouTube (11 ký tự).');
      return;
    }
    setQuickLoading(true);
    try {
      const res = await fetch(`/api/youtube/check-embed?ids=${encodeURIComponent(id)}`);
      if (!res.ok) throw new Error();
      const data = (await res.json()) as { results?: Record<string, boolean> };
      const ok = Boolean(data.results?.[id]);
      const nextCache: OembedCacheMap = {
        ...cache,
        [id]: { embeddable: ok, checkedAt: Date.now() },
      };
      onUpdateCache(nextCache);
      setQuickResult({ id, ok });
    } catch {
      onNotify('Không kiểm tra được video này.');
    } finally {
      setQuickLoading(false);
    }
  };

  const handleApiSearchTest = async () => {
    const trimmed = searchQuery.trim();
    const q = trimmed || `karaoke nhạc trẻ mới nhất ${new Date().getFullYear()}`;
    setSearchLoading(true);
    try {
      const res = await fetch(
        `/api/youtube/search?q=${encodeURIComponent(q)}&embedOnly=1${trimmed ? '' : '&sort=new'}`
      );
      if (!res.ok) throw new Error();
      const data = (await res.json()) as {
        results?: SearchTestResult[];
        filteredOutCount?: number;
      };
      const items = data.results ?? [];
      setSearchResults(items);
      setSearchFilteredOut(
        typeof data.filteredOutCount === 'number' ? data.filteredOutCount : 0
      );
      const nextCache: OembedCacheMap = { ...cache };
      const now = Date.now();
      for (const item of items) {
        nextCache[item.youtubeId] = { embeddable: true, checkedAt: now };
      }
      onUpdateCache(nextCache);
    } catch {
      onNotify('Không gọi được API tìm kiếm YouTube.');
    } finally {
      setSearchLoading(false);
    }
  };

  const handleCopy = (key: string, text: string) => {
    void navigator.clipboard?.writeText(text).then(() => {
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1500);
    });
  };

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const searchEndpoint = `${origin}/api/youtube/search?q=karaoke&embedOnly=1`;
  const embedEndpoint = `${origin}/api/youtube/check-embed?ids=<YT_ID_1>,<YT_ID_2>`;

  return (
    <div className="rounded-xl bg-[#13161B] ring-1 ring-white/10 overflow-hidden">
      {/* Compact Header Summary Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-2.5">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-display font-semibold text-white">
            API oEmbed YouTube
          </span>
          <span className="rounded bg-white/6 px-2 py-0.5 text-[11px] font-mono tabular-nums text-slate-300">
            YT: {uniqueYtIds.length}
          </span>
          <span className="inline-flex items-center gap-1 rounded bg-emerald-500/12 px-2 py-0.5 text-[11px] font-mono tabular-nums text-emerald-300 ring-1 ring-emerald-500/25">
            <ShieldCheck size={12} />
            <span>{allowedIds.length} hợp lệ</span>
          </span>
          <button
            type="button"
            onClick={onToggleBlockedOnly}
            className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-mono tabular-nums ring-1 transition ${
              showBlockedOnly
                ? 'bg-rose-500 text-white ring-rose-400'
                : blockedIds.length > 0
                ? 'bg-rose-500/15 text-rose-300 ring-rose-500/30 hover:bg-rose-500/25'
                : 'bg-white/5 text-slate-400 ring-white/10'
            }`}
          >
            <ShieldAlert size={12} />
            <span>{blockedIds.length} bị chặn</span>
          </button>
          <span className="rounded bg-white/5 px-2 py-0.5 text-[11px] font-mono tabular-nums text-slate-400">
            Chưa ktra: {uncheckedIds.length} · Cache: {Object.keys(cache).length}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            disabled={checkingAll}
            onClick={() => void handleCheckAll()}
            style={{ backgroundColor: accentColor }}
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-white hover:opacity-90 disabled:opacity-60 transition whitespace-nowrap"
          >
            {checkingAll ? (
              <Loader2 size={12} className="animate-spin" />
            ) : (
              <RefreshCw size={12} />
            )}
            <span>{checkingAll ? 'Đang kiểm tra...' : 'Kiểm tra oEmbed'}</span>
          </button>

          <button
            type="button"
            onClick={() => setExpanded((e) => !e)}
            className="inline-flex items-center gap-1 rounded-lg bg-white/8 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:bg-white/15 transition whitespace-nowrap"
          >
            <span>{expanded ? 'Thu gọn' : 'Mở rộng API'}</span>
            {expanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </button>
        </div>
      </div>

      {/* Expanded API Testing & Cache Panel */}
      {expanded && (
        <div className="border-t border-white/8 bg-[#0E1116] p-3.5 flex flex-col gap-3.5 text-xs">
          {/* Row 1: Quick single-video oEmbed check + Cache/Blocked actions */}
          <div className="grid grid-cols-1 lg:grid-cols-[1.2fr_0.8fr] gap-3">
            <div className="flex flex-col gap-1.5 rounded-lg bg-[#13161B] p-3 ring-1 ring-white/8">
              <div className="font-medium text-slate-200">
                Kiểm tra nhanh 1 video YouTube (oEmbed)
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={quickInput}
                  onChange={(e) => setQuickInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void handleQuickCheck();
                  }}
                  placeholder="Dán link hoặc mã YouTube 11 ký tự..."
                  className="min-w-0 flex-1 rounded-md bg-black/50 px-2.5 py-1.5 text-xs text-white placeholder:text-slate-500 ring-1 ring-white/10 focus:outline-none focus:ring-white/30"
                />
                <button
                  type="button"
                  disabled={quickLoading}
                  onClick={() => void handleQuickCheck()}
                  className="inline-flex items-center gap-1 rounded-md bg-white/12 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-white/20 disabled:opacity-50 whitespace-nowrap"
                >
                  {quickLoading && <Loader2 size={12} className="animate-spin" />}
                  <span>Kiểm tra</span>
                </button>
              </div>
              {quickResult && (
                <div
                  className={`text-[11px] font-medium ${
                    quickResult.ok ? 'text-emerald-300' : 'text-rose-300'
                  }`}
                >
                  {quickResult.id}:{' '}
                  {quickResult.ok
                    ? 'Chủ kênh CHO PHÉP nhúng phát web.'
                    : 'BỊ CHẶN nhúng web hoặc video không khả dụng.'}
                </div>
              )}
            </div>

            <div className="flex flex-col justify-between gap-2 rounded-lg bg-[#13161B] p-3 ring-1 ring-white/8">
              <div className="font-medium text-slate-200">
                Quản lý cache & bài bị chặn
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onClearCache();
                    setQuickResult(null);
                  }}
                  className="inline-flex items-center gap-1 rounded-md bg-white/8 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:bg-white/15 transition"
                >
                  <RefreshCw size={12} />
                  <span>Xóa cache (30 phút)</span>
                </button>

                <button
                  type="button"
                  disabled={blockedSongIds.length === 0}
                  onClick={() => onDeleteBlockedSongs(blockedSongIds)}
                  className="inline-flex items-center gap-1 rounded-md bg-rose-500/15 px-2.5 py-1.5 text-[11px] font-medium text-rose-300 ring-1 ring-rose-500/30 hover:bg-rose-500/25 disabled:opacity-40 transition"
                >
                  <Trash2 size={12} />
                  <span>Xóa {blockedSongIds.length} bài bị chặn</span>
                </button>
              </div>
              <div className="text-[10px] text-slate-400">
                Cache lưu trên trình duyệt & máy chủ 30 phút để kiểm tra nhanh không bị giới hạn request.
              </div>
            </div>
          </div>

          {/* Row 2: Live filtered API search tester */}
          <div className="flex flex-col gap-2 rounded-lg bg-[#13161B] p-3 ring-1 ring-white/8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium text-slate-200">
                Tìm thử qua API (tự lọc bỏ video bị chặn oEmbed)
              </span>
              {searchFilteredOut !== null && (
                <span className="text-[11px] text-emerald-300 font-mono tabular-nums">
                  {searchResults.length} hợp lệ · đã loại {searchFilteredOut} bài bị chặn
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <div className="relative flex-1 min-w-0">
                <Search
                  size={13}
                  className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void handleApiSearchTest();
                  }}
                  placeholder="Nhập từ khóa karaoke để test API lọc..."
                  className="w-full rounded-md bg-black/50 py-1.5 pl-8 pr-3 text-xs text-white placeholder:text-slate-500 ring-1 ring-white/10 focus:outline-none focus:ring-white/30"
                />
              </div>
              <button
                type="button"
                disabled={searchLoading}
                onClick={() => void handleApiSearchTest()}
                style={{ backgroundColor: accentColor }}
                className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[11px] font-semibold text-white hover:opacity-90 disabled:opacity-60 whitespace-nowrap"
              >
                {searchLoading && <Loader2 size={12} className="animate-spin" />}
                <span>Gọi API tìm</span>
              </button>
            </div>

            {searchResults.length > 0 && (
              <div className="mt-1 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-52 overflow-y-auto pr-1">
                {searchResults.map((item) => {
                  const alreadyIn = youtubeSongs.some(
                    (s) => s.youtubeId.trim() === item.youtubeId
                  );
                  return (
                    <div
                      key={item.youtubeId}
                      className="flex items-center justify-between gap-2 rounded-md bg-black/45 p-2 ring-1 ring-white/8"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-[11px] font-medium text-white">
                          {item.title}
                        </div>
                        <div className="truncate text-[10px] text-slate-400">
                          {item.channel} · {item.durationLabel}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={alreadyIn}
                        onClick={() =>
                          onAddSongFromSearch({
                            id: `yt-${item.youtubeId}`,
                            code: `YT-${item.youtubeId.slice(0, 4).toUpperCase()}`,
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
                          })
                        }
                        className="inline-flex items-center gap-0.5 rounded bg-white/10 px-2 py-1 text-[10px] font-semibold text-white hover:bg-white/20 disabled:opacity-40 whitespace-nowrap shrink-0"
                      >
                        {alreadyIn ? (
                          <span>Đã có</span>
                        ) : (
                          <>
                            <Plus size={11} />
                            <span>Thêm</span>
                          </>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Row 3: Endpoint URLs reference */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {[
              { key: 'search', label: 'GET Tìm kiếm đã lọc oEmbed', url: searchEndpoint },
              { key: 'check', label: 'GET Kiểm tra hàng loạt (tối đa 30 ID)', url: embedEndpoint },
            ].map((ep) => (
              <div
                key={ep.key}
                className="flex items-center justify-between gap-2 rounded-lg bg-black/45 px-3 py-2 ring-1 ring-white/8"
              >
                <div className="min-w-0">
                  <div className="text-[10px] text-slate-400">{ep.label}</div>
                  <div className="truncate font-mono text-[10px] text-slate-200">
                    {ep.url}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy(ep.key, ep.url)}
                  aria-label="Sao chép endpoint"
                  className="rounded p-1.5 text-slate-400 hover:bg-white/10 hover:text-white shrink-0"
                >
                  {copiedKey === ep.key ? (
                    <Check size={13} className="text-emerald-400" />
                  ) : (
                    <Copy size={13} />
                  )}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
