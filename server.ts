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
}

const CACHE_TTL_MS = 3 * 60 * 1000;
const MAX_CACHE_ENTRIES = 80;
const searchCache = new Map<string, CacheEntry>();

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

      if (results.length >= 18) return results;
    }
  }

  return results;
}

async function fetchYoutubeSearch(query: string): Promise<YoutubeSearchItem[]> {
  const key = query.toLowerCase();
  const cached = searchCache.get(key);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.results;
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
    const results = extractVideosFromYtInitialData(html);

    if (searchCache.size >= MAX_CACHE_ENTRIES) {
      const oldestKey = searchCache.keys().next().value;
      if (oldestKey) searchCache.delete(oldestKey);
    }
    searchCache.set(key, {
      expiresAt: Date.now() + CACHE_TTL_MS,
      results,
    });

    return results;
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

    try {
      const results = await fetchYoutubeSearch(safeQuery);
      res.json({ query: safeQuery, results });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Không thể tìm kiếm YouTube lúc này.';
      res.status(502).json({ error: message, results: [] });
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
