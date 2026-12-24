import { extractYoutubeId } from '../components/SongCatalogPanel';
import type { DemoSong, SourceType } from '../types';

export interface ParsedSongName {
  code?: string;
  title: string;
  singer: string;
  sourceType: SourceType;
  youtubeId: string;
  mediaUrl: string;
}

const MEDIA_EXT_RE = /\.(mp4|mkv|webm|avi|mov|m4v|flv|wmv|ts|m3u8|mp3|wav|flac|m4a|aac|ogg)$/i;
const TECH_TAG_RE = /\b(1080p|720p|4k|uhd|hd|fullhd|full\s*hd|dual\s*track|dual|beat|karaoke|official|mv|hq|flac|320kbps|stereo)\b/gi;

function safeDecode(input: string): string {
  try {
    return decodeURIComponent(input.replace(/\+/g, ' '));
  } catch {
    return input;
  }
}

function toTitleCaseIfFlat(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return trimmed;
  // Keep mixed-case Vietnamese titles intact; only normalize all-lowercase or all-uppercase filenames
  const hasLower = /[a-zàáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/.test(trimmed);
  const hasUpper = /[A-ZÀÁẠẢÃÂẦẤẬẨẪĂẰẮẶẲẴÈÉẸẺẼÊỀẾỆỂỄÌÍỊỈĨÒÓỌỎÕÔỒỐỘỔỖƠỜỚỢỞỠÙÚỤỦŨƯỪỨỰỬỮỲÝỴỶỸĐ]/.test(trimmed);
  if (hasLower && hasUpper) return trimmed;
  return trimmed
    .toLowerCase()
    .replace(/(^|\s|[-/·(])(\S)/g, (_, prefix: string, ch: string) => prefix + ch.toUpperCase());
}

/**
 * Tự động phân tích tên bài hát, ca sĩ, mã số và nguồn phát từ tên file hoặc URL.
 * Ví dụ:
 *  - "50124 - Noi Nho Day Voi - Noo Phuoc Thinh_1080p.mp4"
 *  - "http://192.168.1.10/videos/Cat%20Doi%20Noi%20Sau%20-%20Tang%20Duy%20Tan.mp4"
 *  - "https://youtu.be/Zzn9-ATB9aU"
 */
export function parseSongNameFromFilename(
  rawInput: string,
  serverBaseUrl = ''
): ParsedSongName {
  const raw = rawInput.trim();
  const isUrl = /^https?:\/\//i.test(raw);
  const isYoutube = isUrl && /(?:youtube\.com|youtu\.be)/i.test(raw);
  const isSoundCloud = isUrl && /soundcloud\.com/i.test(raw);

  if (isYoutube) {
    const id = extractYoutubeId(raw);
    return {
      title: id ? `Video YouTube (${id})` : 'Video YouTube',
      singer: 'YouTube',
      sourceType: 'YOUTUBE',
      youtubeId: /^[A-Za-z0-9_-]{11}$/.test(id) ? id : '',
      mediaUrl: '',
    };
  }

  // Strip query string and directory path
  const withoutQuery = raw.split(/[?#]/)[0];
  const filePart = withoutQuery.split(/[\\/]/).pop() || withoutQuery;
  const decoded = safeDecode(filePart);
  const withoutExt = decoded.replace(MEDIA_EXT_RE, '').trim();

  // Extract optional leading numeric/alphanumeric code: e.g. "50124 - ...", "001_..."
  let code: string | undefined;
  let body = withoutExt;
  const codeMatch = body.match(/^([A-Za-z]{0,3}\d{3,6})\s*[-_.\s]+\s*(.+)$/);
  if (codeMatch) {
    code = codeMatch[1].toUpperCase();
    body = codeMatch[2].trim();
  }

  // Clean underscores, bracketed tech tags, and extra spaces
  body = body
    .replace(/_/g, ' ')
    .replace(/\[(?:hd|4k|1080p|720p|full\s*hd|dual\s*track|mv|beat|hq|320kbps)\]/gi, ' ')
    .replace(/\((?:hd|4k|1080p|720p|full\s*hd|dual\s*track|mv|beat|hq|320kbps)\)/gi, ' ')
    .replace(TECH_TAG_RE, (m) => (m.length <= 2 ? '' : ''))
    .replace(/\s+/g, ' ')
    .replace(/^[-·\s]+|[-·\s]+$/g, '')
    .trim();

  // Split "Title - Singer" when a spaced dash exists
  let title = body || withoutExt || 'Bài hát chưa đặt tên';
  let singer = isSoundCloud ? 'SoundCloud' : 'Đang cập nhật';
  const dashParts = body.split(/\s+[-–—]\s+/).map((p) => p.trim()).filter(Boolean);
  if (dashParts.length >= 2) {
    title = dashParts[0];
    singer = dashParts.slice(1).join(' · ');
  }

  title = toTitleCaseIfFlat(title);
  if (singer !== 'Đang cập nhật' && singer !== 'SoundCloud') {
    singer = toTitleCaseIfFlat(singer);
  }

  const normalizedBase = serverBaseUrl.trim().replace(/\/+$/, '');
  const mediaUrl = isUrl
    ? raw
    : normalizedBase
    ? `${normalizedBase}/${encodeURIComponent(filePart)}`
    : '';

  return {
    code,
    title,
    singer,
    sourceType: isSoundCloud ? 'SOUNDCLOUD' : 'SERVER',
    youtubeId: '',
    mediaUrl,
  };
}

function splitCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if ((ch === ',' || ch === ';') && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function makeSongId(prefix: string, idx: number): string {
  return `${prefix}-${Date.now()}-${idx}`;
}

export function parseBulkImportText(
  text: string,
  serverBaseUrl = '',
  startCodeIndex = 50700
): DemoSong[] {
  const cleaned = text.replace(/^\uFEFF/, '').trim();
  if (!cleaned) return [];
  const today = new Date().toISOString().slice(0, 10);

  // 1) JSON format (either full exported config { songs: [...] } or plain DemoSong[])
  if (cleaned.startsWith('{') || cleaned.startsWith('[')) {
    try {
      const parsed = JSON.parse(cleaned);
      const list: unknown[] = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.songs)
        ? parsed.songs
        : [];
      if (list.length > 0) {
        return list
          .map((item, idx): DemoSong | null => {
            if (!item || typeof item !== 'object') return null;
            const obj = item as Partial<DemoSong>;
            const fallbackSource = obj.mediaUrl || obj.youtubeId || obj.title || '';
            const inferred = parseSongNameFromFilename(String(fallbackSource), serverBaseUrl);
            const sourceType: SourceType =
              obj.sourceType === 'YOUTUBE' ||
              obj.sourceType === 'SOUNDCLOUD' ||
              obj.sourceType === 'SERVER'
                ? obj.sourceType
                : inferred.sourceType;

            return {
              id: typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : makeSongId('imp', idx),
              code:
                (typeof obj.code === 'string' && obj.code.trim()) ||
                inferred.code ||
                String(startCodeIndex + idx),
              title: (typeof obj.title === 'string' && obj.title.trim()) || inferred.title,
              singer: (typeof obj.singer === 'string' && obj.singer.trim()) || inferred.singer,
              author: typeof obj.author === 'string' ? obj.author.trim() : '',
              tone: obj.tone === 'NU' || obj.tone === 'SONG_CA' ? obj.tone : 'NAM',
              sourceType,
              mediaUrl: typeof obj.mediaUrl === 'string' ? obj.mediaUrl.trim() : inferred.mediaUrl,
              youtubeId:
                sourceType === 'YOUTUBE'
                  ? extractYoutubeId(String(obj.youtubeId || inferred.youtubeId))
                  : '',
              youtubeCategory:
                sourceType === 'YOUTUBE'
                  ? obj.youtubeCategory === 'SINGER_MV'
                    ? 'SINGER_MV'
                    : 'KARAOKE'
                  : undefined,
              vocalMode:
                obj.vocalMode === 'LR_CHANNEL' || obj.vocalMode === 'BEAT_ONLY'
                  ? obj.vocalMode
                  : 'DUAL_TRACK',
              durationSec:
                typeof obj.durationSec === 'number' && obj.durationSec > 0
                  ? Math.round(obj.durationSec)
                  : 240,
              updatedAt:
                typeof obj.updatedAt === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(obj.updatedAt)
                  ? obj.updatedAt
                  : today,
              playCount: typeof obj.playCount === 'number' ? obj.playCount : 0,
              lyricsSample: Array.isArray(obj.lyricsSample) ? obj.lyricsSample : undefined,
            };
          })
          .filter((s): s is DemoSong => Boolean(s));
      }
    } catch {
      // Fall through to CSV / line-by-line parsing
    }
  }

  const lines = cleaned
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith('#'));

  if (lines.length === 0) return [];

  // 2) CSV format with header row
  const firstCols = splitCsvLine(lines[0]).map((c) => c.toLowerCase());
  const looksLikeCsvHeader =
    firstCols.length >= 2 &&
    firstCols.some((c) => ['title', 'ten bai', 'ten_bai', 'mediaurl', 'youtubeid', 'url'].includes(c));

  if (looksLikeCsvHeader) {
    const idxOf = (...keys: string[]) => firstCols.findIndex((c) => keys.includes(c));
    const iCode = idxOf('code', 'ma', 'ma_so', 'ma so');
    const iTitle = idxOf('title', 'ten', 'ten bai', 'ten_bai', 'name');
    const iSinger = idxOf('singer', 'ca si', 'ca_si', 'artist');
    const iSource = idxOf('sourcetype', 'source', 'nguon');
    const iMedia = idxOf('mediaurl', 'url', 'link', 'file');
    const iYt = idxOf('youtubeid', 'youtube', 'yt');
    const iDur = idxOf('durationsec', 'duration', 'thoi_luong');

    return lines
      .slice(1)
      .map((line, idx): DemoSong | null => {
        const cols = splitCsvLine(line);
        const rawMedia = iMedia >= 0 ? cols[iMedia] || '' : '';
        const rawYt = iYt >= 0 ? cols[iYt] || '' : '';
        const rawTitle = iTitle >= 0 ? cols[iTitle] || '' : '';
        const inferred = parseSongNameFromFilename(rawMedia || rawYt || rawTitle, serverBaseUrl);

        const rawSource = (iSource >= 0 ? cols[iSource] || '' : '').toUpperCase();
        const sourceType: SourceType =
          rawSource === 'YOUTUBE' || rawSource === 'SOUNDCLOUD' || rawSource === 'SERVER'
            ? rawSource
            : rawYt
            ? 'YOUTUBE'
            : inferred.sourceType;

        const title = rawTitle || inferred.title;
        if (!title) return null;
        const dur = iDur >= 0 ? Number.parseInt(cols[iDur] || '240', 10) : 240;

        return {
          id: makeSongId('csv', idx),
          code: (iCode >= 0 && cols[iCode]) || inferred.code || String(startCodeIndex + idx),
          title,
          singer: (iSinger >= 0 && cols[iSinger]) || inferred.singer,
          author: '',
          tone: 'NAM',
          sourceType,
          mediaUrl: sourceType === 'YOUTUBE' ? '' : rawMedia || inferred.mediaUrl,
          youtubeId: sourceType === 'YOUTUBE' ? extractYoutubeId(rawYt || inferred.youtubeId) : '',
          youtubeCategory: sourceType === 'YOUTUBE' ? 'KARAOKE' : undefined,
          vocalMode: sourceType === 'SERVER' ? 'DUAL_TRACK' : 'BEAT_ONLY',
          durationSec: Number.isFinite(dur) && dur > 0 ? dur : 240,
          updatedAt: today,
          playCount: 0,
        };
      })
      .filter((s): s is DemoSong => Boolean(s));
  }

  // 3) Plain newline list of filenames, Server URLs, or YouTube/SoundCloud links (auto-named!)
  return lines.map((line, idx): DemoSong => {
    const inferred = parseSongNameFromFilename(line, serverBaseUrl);
    return {
      id: makeSongId('auto', idx),
      code: inferred.code || String(startCodeIndex + idx),
      title: inferred.title,
      singer: inferred.singer,
      author: '',
      tone: 'NAM',
      sourceType: inferred.sourceType,
      mediaUrl: inferred.mediaUrl,
      youtubeId: inferred.youtubeId,
      youtubeCategory: inferred.sourceType === 'YOUTUBE' ? 'KARAOKE' : undefined,
      vocalMode: inferred.sourceType === 'SERVER' ? 'DUAL_TRACK' : 'BEAT_ONLY',
      durationSec: 240,
      updatedAt: today,
      playCount: 0,
    };
  });
}

export function parseLocalVideoFilesWithBlobs(
  files: FileList,
  serverBaseUrl = '',
  startCodeIndex = 50700
): { songs: DemoSong[]; fileMap: Record<string, File> } {
  const today = new Date().toISOString().slice(0, 10);
  const mediaFiles = Array.from(files).filter(
    (f) => f.type.startsWith('video/') || f.type.startsWith('audio/') || MEDIA_EXT_RE.test(f.name)
  );
  const hasServerBase = serverBaseUrl.trim().length > 0;
  const fileMap: Record<string, File> = {};
  const songs: DemoSong[] = mediaFiles.map((file, idx) => {
    const inferred = parseSongNameFromFilename(file.name, serverBaseUrl);
    const id = makeSongId('file', idx);
    if (!hasServerBase) {
      fileMap[id] = file;
    }
    return {
      id,
      code: inferred.code || String(startCodeIndex + idx),
      title: inferred.title,
      singer: inferred.singer,
      author: '',
      tone: 'NAM',
      sourceType: 'SERVER',
      // Use Server URL when configured so export JSON points straight to NAS/server; otherwise local blob preview
      mediaUrl: hasServerBase ? inferred.mediaUrl : URL.createObjectURL(file),
      youtubeId: '',
      vocalMode: 'DUAL_TRACK',
      durationSec: 240,
      updatedAt: today,
      playCount: 0,
    };
  });
  return { songs, fileMap };
}

export function parseLocalVideoFiles(
  files: FileList,
  serverBaseUrl = '',
  startCodeIndex = 50700
): DemoSong[] {
  return parseLocalVideoFilesWithBlobs(files, serverBaseUrl, startCodeIndex).songs;
}

export function downloadSampleImportCsv() {
  const csv = [
    '\uFEFFcode,title,singer,sourceType,mediaUrl,youtubeId,durationSec',
    '50901,Nơi Này Có Anh,Sơn Tùng M-TP,SERVER,http://192.168.1.10/videos/50901.mp4,,260',
    '50902,Nàng Thơ (Karaoke),Hoàng Dũng,YOUTUBE,,Zzn9-ATB9aU,255',
    'SC-99,Lofi Chill Đêm Khuya,Khu Rừng Nhỏ,SOUNDCLOUD,https://soundcloud.com/...,,600',
  ].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'mau_kho_video_karaoke.csv';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
