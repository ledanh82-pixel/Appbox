import {
  ListPlus,
  Pencil,
  Play,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  formatDuration,
  getInitialsSearch,
  normalizeVietnamese,
} from '../data/defaults';
import type {
  DemoSong,
  SourceType,
  VocalMode,
  VoiceTone,
  YoutubeCategory,
} from '../types';

export type CatalogFilter = 'ALL' | 'SERVER' | 'YOUTUBE' | 'SOUNDCLOUD' | 'LATEST';

interface SongCatalogPanelProps {
  songs: DemoSong[];
  lastSyncDate: string;
  accentColor: string;
  activeFilter: CatalogFilter;
  onChangeFilter: (f: CatalogFilter) => void;
  onPlaySong: (song: DemoSong) => void;
  onAddToQueue: (song: DemoSong) => void;
  onSaveSong: (song: DemoSong) => void;
  onDeleteSong: (id: string) => void;
  onNotify: (message: string) => void;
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
  accentColor,
  activeFilter,
  onChangeFilter,
  onPlaySong,
  onAddToQueue,
  onSaveSong,
  onDeleteSong,
  onNotify,
}: SongCatalogPanelProps) {
  const [query, setQuery] = useState('');
  const [editingSong, setEditingSong] = useState<DemoSong | null>(null);

  const filteredSongs = useMemo(() => {
    const q = normalizeVietnamese(query);
    return songs
      .filter((s) => {
        if (activeFilter === 'SERVER' && s.sourceType !== 'SERVER') return false;
        if (activeFilter === 'YOUTUBE' && s.sourceType !== 'YOUTUBE') return false;
        if (activeFilter === 'SOUNDCLOUD' && s.sourceType !== 'SOUNDCLOUD') return false;
        if (activeFilter === 'LATEST' && s.updatedAt <= lastSyncDate) return false;
        if (!q) return true;
        return (
          normalizeVietnamese(s.title).includes(q) ||
          getInitialsSearch(s.title).includes(q) ||
          normalizeVietnamese(s.singer).includes(q) ||
          s.code.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [songs, activeFilter, lastSyncDate, query]);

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
      </div>

      {/* Data table */}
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
                        {song.sourceType === 'YOUTUBE' && (
                          <span className="text-[10px] text-slate-400">
                            {song.youtubeCategory === 'SINGER_MV'
                              ? 'Nhạc ca sĩ'
                              : 'Karaoke'}
                          </span>
                        )}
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
    </div>
  );
}
