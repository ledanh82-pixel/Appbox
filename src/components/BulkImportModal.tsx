import { Download, FileUp, FolderOpen, X } from 'lucide-react';
import { useRef, useState } from 'react';
import type { DemoSong } from '../types';
import {
  downloadSampleImportCsv,
  parseBulkImportText,
  parseLocalVideoFilesWithBlobs,
} from '../utils/bulkImport';

interface BulkImportModalProps {
  accentColor: string;
  defaultServerBaseUrl: string;
  currentCount: number;
  onConfirmImport: (
    songs: DemoSong[],
    mode: 'merge' | 'replace',
    localFiles?: Record<string, File>
  ) => void;
  onClose: () => void;
}

export function BulkImportModal({
  accentColor,
  defaultServerBaseUrl,
  currentCount,
  onConfirmImport,
  onClose,
}: BulkImportModalProps) {
  const [serverPrefix, setServerPrefix] = useState('');
  const [rawText, setRawText] = useState('');
  const [parsedSongs, setParsedSongs] = useState<DemoSong[]>([]);
  const [mode, setMode] = useState<'merge' | 'replace'>('merge');
  const [statusNote, setStatusNote] = useState<string | null>(null);

  const fileListInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);
  const dataFileInputRef = useRef<HTMLInputElement>(null);
  const selectedFilesRef = useRef<FileList | null>(null);
  const localFileMapRef = useRef<Record<string, File>>({});

  const startCode = 50700 + currentCount;

  const handleTextChange = (next: string) => {
    selectedFilesRef.current = null;
    localFileMapRef.current = {};
    setRawText(next);
    const parsed = parseBulkImportText(next, serverPrefix, startCode);
    setParsedSongs(parsed);
    setStatusNote(parsed.length > 0 ? `Đã tự động nhận diện & đặt tên ${parsed.length} bài hát.` : null);
  };

  const handleLocalFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    selectedFilesRef.current = files;
    const { songs: parsed, fileMap } = parseLocalVideoFilesWithBlobs(
      files,
      serverPrefix,
      startCode
    );
    localFileMapRef.current = fileMap;
    setParsedSongs(parsed);
    setRawText('');
    setStatusNote(
      parsed.length > 0
        ? serverPrefix.trim()
          ? `Đã quét ${parsed.length} file và gắn đường dẫn Server ${serverPrefix.trim()}.`
          : `Đã quét ${parsed.length} file — sẽ tự lưu vào bộ nhớ trình duyệt khi bấm Nhập.`
        : 'Không tìm thấy file video/âm thanh hợp lệ trong lựa chọn.'
    );
  };

  const handleDataFile = async (file: File | undefined) => {
    if (!file) return;
    selectedFilesRef.current = null;
    localFileMapRef.current = {};
    const content = await file.text();
    const parsed = parseBulkImportText(content, serverPrefix, startCode);
    setParsedSongs(parsed);
    setRawText(content.slice(0, 6000));
    setStatusNote(
      parsed.length > 0
        ? `Đã đọc file "${file.name}" (${parsed.length} bài hát).`
        : `Không đọc được bài hát nào từ "${file.name}".`
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90vh] w-full max-w-2xl flex-col gap-4 overflow-hidden rounded-xl bg-[#13161B] p-5 ring-1 ring-white/15 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div>
            <h2 className="font-display text-base font-bold text-white">
              Import toàn bộ kho video & Tự động đặt tên
            </h2>
            <p className="mt-0.5 text-[11px] text-slate-400">
              Tự tách Mã số, Tên bài hát và Ca sĩ từ tên file video, URL Server, file CSV hoặc JSON.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="rounded-md p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X size={16} />
          </button>
        </div>

        <div className="flex flex-col gap-3 overflow-y-auto pr-1">
          {/* Optional Server Base URL prefix */}
          <label className="flex flex-col gap-1 text-xs">
            <span className="font-medium text-slate-300">
              Đường dẫn gốc Server / NAS (tùy chọn, dùng khi import thư mục file video)
            </span>
            <input
              type="text"
              value={serverPrefix}
              onChange={(e) => {
                const next = e.target.value;
                setServerPrefix(next);
                if (rawText.trim()) {
                  setParsedSongs(parseBulkImportText(rawText, next, startCode));
                } else if (selectedFilesRef.current && selectedFilesRef.current.length > 0) {
                  const { songs: parsed, fileMap } = parseLocalVideoFilesWithBlobs(
                    selectedFilesRef.current,
                    next,
                    startCode
                  );
                  localFileMapRef.current = fileMap;
                  setParsedSongs(parsed);
                }
              }}
              placeholder={
                defaultServerBaseUrl
                  ? `Để trống để lưu vào trình duyệt (hoặc nhập vd: ${defaultServerBaseUrl})`
                  : 'Ví dụ: http://192.168.1.10:8080/videos'
              }
              className="rounded-lg bg-[#0B0D10] px-3 py-2 text-xs text-white placeholder:text-slate-500 ring-1 ring-white/10 focus:outline-none focus:ring-amber-500"
            />
            <span className="text-[10px] text-slate-500">
              Để trống ô này để tự lưu video vào bộ nhớ trình duyệt (tải lại trang vẫn phát được). Kho rất lớn nên dùng Server/NAS nội bộ.
            </span>
          </label>

          {/* 3 quick import buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => folderInputRef.current?.click()}
              className="flex items-center justify-center gap-2 rounded-lg bg-white/8 px-3 py-2.5 text-xs font-medium text-white ring-1 ring-white/10 hover:bg-white/14 transition"
            >
              <FolderOpen size={15} style={{ color: accentColor }} />
              <span>Chọn cả thư mục</span>
            </button>
            <input
              ref={folderInputRef}
              type="file"
              multiple
              webkitdirectory=""
              accept="video/*,audio/*"
              className="hidden"
              onChange={(e) => {
                handleLocalFiles(e.target.files);
                e.target.value = '';
              }}
            />

            <button
              type="button"
              onClick={() => fileListInputRef.current?.click()}
              className="flex items-center justify-center gap-2 rounded-lg bg-white/8 px-3 py-2.5 text-xs font-medium text-white ring-1 ring-white/10 hover:bg-white/14 transition"
            >
              <FileUp size={15} style={{ color: accentColor }} />
              <span>Chọn nhiều file video</span>
            </button>
            <input
              ref={fileListInputRef}
              type="file"
              multiple
              accept="video/*,audio/*,.mkv,.avi,.ts,.m3u8"
              className="hidden"
              onChange={(e) => {
                handleLocalFiles(e.target.files);
                e.target.value = '';
              }}
            />

            <button
              type="button"
              onClick={() => dataFileInputRef.current?.click()}
              className="flex items-center justify-center gap-2 rounded-lg bg-white/8 px-3 py-2.5 text-xs font-medium text-white ring-1 ring-white/10 hover:bg-white/14 transition"
            >
              <FileUp size={15} className="text-sky-400" />
              <span>Nhập file CSV / JSON</span>
            </button>
            <input
              ref={dataFileInputRef}
              type="file"
              accept=".json,.csv,.txt,application/json,text/csv,text/plain"
              className="hidden"
              onChange={(e) => {
                void handleDataFile(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </div>

          {/* Paste filenames / URLs / CSV / JSON */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-300">
                Hoặc dán danh sách tên file / link (mỗi dòng 1 bài)
              </span>
              <button
                type="button"
                onClick={downloadSampleImportCsv}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-400 hover:text-white transition"
              >
                <Download size={12} />
                <span>Tải mẫu CSV</span>
              </button>
            </div>
            <textarea
              rows={5}
              value={rawText}
              onChange={(e) => handleTextChange(e.target.value)}
              placeholder={`50124 - Nơi Này Có Anh - Sơn Tùng M-TP_1080p.mp4\nhttp://192.168.1.10/videos/Cat%20Doi%20Noi%20Sau%20-%20Tang%20Duy%20Tan.mp4\nhttps://youtu.be/Zzn9-ATB9aU`}
              className="rounded-lg bg-[#0B0D10] p-3 font-mono text-[11px] text-white placeholder:text-slate-500 ring-1 ring-white/10 focus:outline-none focus:ring-amber-500"
            />
          </div>

          {statusNote && (
            <div className="text-[11px] font-medium text-emerald-300">{statusNote}</div>
          )}

          {/* Live preview of auto-named songs */}
          {parsedSongs.length > 0 && (
            <div className="max-h-48 overflow-y-auto rounded-lg bg-[#0B0D10] ring-1 ring-white/10">
              <table className="w-full border-collapse text-left text-[11px]">
                <thead className="sticky top-0 bg-[#181C24] text-slate-400">
                  <tr>
                    <th className="py-1.5 pl-3 pr-2 w-16">Mã</th>
                    <th className="py-1.5 px-2">Tên bài (tự đặt)</th>
                    <th className="py-1.5 px-2">Ca sĩ</th>
                    <th className="py-1.5 pl-2 pr-3 w-20 text-right">Nguồn</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/6">
                  {parsedSongs.slice(0, 30).map((s) => (
                    <tr key={s.id}>
                      <td className="py-1.5 pl-3 pr-2 font-mono tabular-nums text-slate-400">
                        {s.code}
                      </td>
                      <td className="py-1.5 px-2 font-medium text-white truncate max-w-[200px]">
                        {s.title}
                      </td>
                      <td className="py-1.5 px-2 text-slate-400 truncate max-w-[140px]">
                        {s.singer}
                      </td>
                      <td className="py-1.5 pl-2 pr-3 text-right text-[10px] text-slate-300">
                        {s.sourceType}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {parsedSongs.length > 30 && (
                <div className="border-t border-white/8 py-1.5 text-center text-[10px] text-slate-400">
                  ...và còn {parsedSongs.length - 30} bài hát khác sẽ được nhập.
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-3">
          <div className="inline-flex items-center gap-3 text-xs text-slate-300">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="radio"
                name="importMode"
                checked={mode === 'merge'}
                onChange={() => setMode('merge')}
              />
              <span>Gộp thêm (bỏ trùng)</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="radio"
                name="importMode"
                checked={mode === 'replace'}
                onChange={() => setMode('replace')}
              />
              <span>Thay thế toàn bộ</span>
            </label>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg bg-white/10 px-4 py-2 text-xs font-medium text-slate-200 hover:bg-white/15"
            >
              Hủy
            </button>
            <button
              type="button"
              disabled={parsedSongs.length === 0}
              onClick={() => {
                const hasFiles = Object.keys(localFileMapRef.current).length > 0;
                onConfirmImport(
                  parsedSongs,
                  mode,
                  hasFiles ? localFileMapRef.current : undefined
                );
                onClose();
              }}
              style={{ backgroundColor: accentColor }}
              className="rounded-lg px-4 py-2 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-40"
            >
              Nhập {parsedSongs.length > 0 ? `${parsedSongs.length} bài hát` : 'kho video'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
