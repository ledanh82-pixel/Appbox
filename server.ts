import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface YoutubeSearchItem {
  youtubeId: string;
  title: string;
  channel: string;
  durationSec: number;
  durationLabel: string;
}

interface CacheEntry {
  expiresAt: number;
  results: YoutubeSearchItem[];
  filteredOutCount: number;
}

interface EmbedCacheEntry {
  expiresAt: number;
  embeddable: boolean;
}

const CACHE_TTL_MS = 3 * 60 * 1000;
const EMBED_CACHE_TTL_MS = 30 * 60 * 1000;
const MAX_CACHE_ENTRIES = 80;
const MAX_EMBED_CACHE_ENTRIES = 500;
const searchCache = new Map<string, CacheEntry>();
const embedCache = new Map<string, EmbedCacheEntry>();
const YOUTUBE_ID_RE = /^[A-Za-z0-9_-]{11}$/;

function parseDurationToSec(label: string): number {
  const parts = label
    .trim()
    .split(':')
    .map((n) => Number.parseInt(n, 10));
  if (parts.length === 0 || parts.some((n) => Number.isNaN(n) || n < 0)) {
    return 240;
  }
  if (parts.length === 3) {
    return parts[0] * 3600 + parts[1] * 60 + parts[2];
  }
  if (parts.length === 2) {
    return parts[0] * 60 + parts[1];
  }
  return parts[0] || 240;
}

function extractVideosFromYtInitialData(html: string): YoutubeSearchItem[] {
  const match = html.match(/var ytInitialData = (\{.+?\});<\/script>/);
  if (!match) return [];

  let data: Record<string, any>;
  try {
    data = JSON.parse(match[1]);
  } catch {
    return [];
  }

  const sections =
    data?.contents?.twoColumnSearchResultsRenderer?.primaryContents
      ?.sectionListRenderer?.contents;
  if (!Array.isArray(sections)) return [];

  const results: YoutubeSearchItem[] = [];
  const seen = new Set<string>();

  for (const section of sections) {
    const items = section?.itemSectionRenderer?.contents;
    if (!Array.isArray(items)) continue;

    for (const item of items) {
      const v = item?.videoRenderer;
      const videoId = typeof v?.videoId === 'string' ? v.videoId.trim() : '';
      if (!/^[A-Za-z0-9_-]{11}$/.test(videoId) || seen.has(videoId)) continue;

      const titleRuns = Array.isArray(v?.title?.runs) ? v.title.runs : [];
      const title = titleRuns
        .map((r: any) => (typeof r?.text === 'string' ? r.text : ''))
        .join('')
        .trim();
      if (!title) continue;

      const channel =
        (typeof v?.ownerText?.runs?.[0]?.text === 'string' &&
          v.ownerText.runs[0].text.trim()) ||
        (typeof v?.longBylineText?.runs?.[0]?.text === 'string' &&
          v.longBylineText.runs[0].text.trim()) ||
        'YouTube';

      const durationLabel =
        typeof v?.lengthText?.simpleText === 'string'
          ? v.lengthText.simpleText.trim()
          : '';
      // Skip live streams / entries without duration
      if (!durationLabel) continue;

      seen.add(videoId);
      results.push({
        youtubeId: videoId,
        title,
        channel,
        durationLabel,
        durationSec: parseDurationToSec(durationLabel),
      });

      if (results.length >= 28) return results;
    }
  }

  return results;
}

async function checkYoutubeEmbeddable(videoId: string): Promise<boolean> {
  if (!YOUTUBE_ID_RE.test(videoId)) return false;
  const cached = embedCache.get(videoId);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.embeddable;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 2500);
  try {
    const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(
      `https://www.youtube.com/watch?v=${videoId}`
    )}&format=json`;
    const res = await fetch(oembedUrl, {
      signal: controller.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
      },
    });
    // 200 = owner allows web embedding; 401/403/404 = embedding disabled, private, or removed
    const isEmbeddable = res.ok
      ? true
      : res.status === 401 || res.status === 403 || res.status === 404
      ? false
      : true;

    if (res.ok || res.status === 401 || res.status === 403 || res.status === 404) {
      if (embedCache.size >= MAX_EMBED_CACHE_ENTRIES) {
        const oldestKey = embedCache.keys().next().value;
        if (oldestKey) embedCache.delete(oldestKey);
      }
      embedCache.set(videoId, {
        expiresAt: Date.now() + EMBED_CACHE_TTL_MS,
        embeddable: isEmbeddable,
      });
    }
    return isEmbeddable;
  } catch {
    // Fail open on transient network timeout so searches don't return blank
    return true;
  } finally {
    clearTimeout(timeout);
  }
}

async function filterEmbeddableVideos(
  candidates: YoutubeSearchItem[],
  limit = 18
): Promise<{ results: YoutubeSearchItem[]; filteredOutCount: number }> {
  const BATCH_SIZE = 7;
  const accepted: YoutubeSearchItem[] = [];
  let filteredOutCount = 0;

  for (let i = 0; i < candidates.length; i += BATCH_SIZE) {
    const batch = candidates.slice(i, i + BATCH_SIZE);
    const flags = await Promise.all(
      batch.map((item) => checkYoutubeEmbeddable(item.youtubeId))
    );
    for (let j = 0; j < batch.length; j++) {
      if (flags[j]) {
        accepted.push(batch[j]);
        if (accepted.length >= limit) {
          return { results: accepted, filteredOutCount };
        }
      } else {
        filteredOutCount++;
      }
    }
  }

  return { results: accepted, filteredOutCount };
}

async function fetchYoutubeSearch(
  query: string,
  embedOnly = true
): Promise<{ results: YoutubeSearchItem[]; filteredOutCount: number }> {
  const key = `${query.toLowerCase()}::embed=${embedOnly ? 1 : 0}`;
  const cached = searchCache.get(key);
  if (cached && cached.expiresAt > Date.now()) {
    return {
      results: cached.results,
      filteredOutCount: cached.filteredOutCount,
    };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7500);

  try {
    const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(
      query
    )}`;
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        'Accept-Language': 'vi-VN,vi;q=0.9,en-US;q=0.7,en;q=0.5',
      },
    });
    if (!response.ok) {
      throw new Error(`YouTube HTTP ${response.status}`);
    }
    const html = await response.text();
    const candidates = extractVideosFromYtInitialData(html);

    const { results, filteredOutCount } = embedOnly
      ? await filterEmbeddableVideos(candidates, 18)
      : { results: candidates.slice(0, 18), filteredOutCount: 0 };

    if (searchCache.size >= MAX_CACHE_ENTRIES) {
      const oldestKey = searchCache.keys().next().value;
      if (oldestKey) searchCache.delete(oldestKey);
    }
    searchCache.set(key, {
      expiresAt: Date.now() + CACHE_TTL_MS,
      results,
      filteredOutCount,
    });

    return { results, filteredOutCount };
  } finally {
    clearTimeout(timeout);
  }
}

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';

  app.get('/api/youtube/search', async (req, res) => {
    const raw = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const safeQuery = (raw || 'karaoke viet nam hay nhat').slice(0, 120);
    const embedOnly = req.query.embedOnly !== '0';

    try {
      const { results, filteredOutCount } = await fetchYoutubeSearch(
        safeQuery,
        embedOnly
      );
      res.json({ query: safeQuery, results, filteredOutCount, embedOnly });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Không thể tìm kiếm YouTube lúc này.';
      res.status(502).json({ error: message, results: [], filteredOutCount: 0 });
    }
  });

  app.get('/api/youtube/check-embed', async (req, res) => {
    const raw = typeof req.query.ids === 'string' ? req.query.ids : '';
    const ids = Array.from(
      new Set(
        raw
          .split(',')
          .map((s) => s.trim())
          .filter((id) => YOUTUBE_ID_RE.test(id))
      )
    ).slice(0, 30);

    if (ids.length === 0) {
      return res.json({ results: {} });
    }

    const entries = await Promise.all(
      ids.map(async (id) => [id, await checkYoutubeEmbeddable(id)] as const)
    );
    res.json({ results: Object.fromEntries(entries) });
  });

  app.get('/api/app-update/check', async (req, res) => {
    const defaultUrl =
      'https://github.com/ledanh82-pixel/Appbox/releases/download/latest-apk/version.json';
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    const targetUrl = rawUrl || defaultUrl;

    try {
      const parsed = new URL(targetUrl);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        return res.status(400).json({ error: 'URL không hợp lệ.' });
      }
    } catch {
      return res.status(400).json({ error: 'URL kiểm tra không đúng định dạng.' });
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 7000);
    try {
      const sep = targetUrl.includes('?') ? '&' : '?';
      const response = await fetch(`${targetUrl}${sep}t=${Date.now()}`, {
        signal: controller.signal,
        headers: {
          'Cache-Control': 'no-cache',
          'User-Agent': 'KaraokeBox-Studio-Updater',
        },
      });
      if (!response.ok) {
        return res.status(response.status).json({
          error: `Chưa có bản phát hành online tại URL này (HTTP ${response.status}).`,
        });
      }
      const data = await response.json();
      res.json({
        versionCode: Number(data?.versionCode) || 0,
        versionName:
          typeof data?.versionName === 'string' ? data.versionName : '',
        apkUrl: typeof data?.apkUrl === 'string' ? data.apkUrl : '',
        releaseNotes:
          typeof data?.releaseNotes === 'string' ? data.releaseNotes : '',
        updatedAt: typeof data?.updatedAt === 'string' ? data.updatedAt : '',
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Không kết nối được máy chủ cập nhật.';
      res.status(502).json({ error: message });
    } finally {
      clearTimeout(timeout);
    }
  });

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.use((_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
