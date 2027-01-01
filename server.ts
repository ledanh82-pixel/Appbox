import express from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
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

function getFreshKaraokeQuery(seed = 0): string {
  const year = new Date().getFullYear();
  const pool = [
    `karaoke nhạc trẻ mới nhất ${year}`,
    `karaoke hit mới nhất ${year}`,
    `karaoke tuyển chọn mới nhất ${year}`,
    `karaoke ballad mới nhất ${year}`,
    `karaoke bolero mới nhất ${year}`,
    `karaoke remix mới nhất ${year}`,
  ];
  return pool[Math.abs(seed) % pool.length];
}

function isStaleDefaultSong(title: string): boolean {
  const norm = title
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
  return norm.includes('mot vong viet nam');
}

async function fetchYoutubeSearchRaw(
  query: string,
  sp?: string
): Promise<YoutubeSearchItem[]> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7500);
  try {
    const spParam = sp ? `&sp=${encodeURIComponent(sp)}` : '';
    const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(
      query
    )}${spParam}`;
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
    return extractVideosFromYtInitialData(html);
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchYoutubeSearch(
  query: string,
  embedOnly = true,
  sortNew = false,
  bypassCache = false
): Promise<{ results: YoutubeSearchItem[]; filteredOutCount: number }> {
  const key = `${query.toLowerCase()}::embed=${embedOnly ? 1 : 0}::new=${sortNew ? 1 : 0}`;
  const cached = searchCache.get(key);
  if (!bypassCache && cached && cached.expiresAt > Date.now()) {
    return {
      results: cached.results,
      filteredOutCount: cached.filteredOutCount,
    };
  }

  // When loading default fresh feed, prefer uploads from this week (EgIIAw==) then this month (EgIIBA==)
  let candidates = sortNew
    ? await fetchYoutubeSearchRaw(query, 'EgIIAw==')
    : await fetchYoutubeSearchRaw(query);

  if (sortNew) {
    candidates = candidates.filter((item) => !isStaleDefaultSong(item.title));
    if (candidates.length < 10) {
      const monthItems = (await fetchYoutubeSearchRaw(query, 'EgIIBA==')).filter(
        (item) => !isStaleDefaultSong(item.title)
      );
      const seen = new Set(candidates.map((c) => c.youtubeId));
      for (const item of monthItems) {
        if (!seen.has(item.youtubeId)) {
          seen.add(item.youtubeId);
          candidates.push(item);
        }
      }
    }
    if (candidates.length < 8) {
      const fallback = (await fetchYoutubeSearchRaw(query)).filter(
        (item) => !isStaleDefaultSong(item.title)
      );
      const seen = new Set(candidates.map((c) => c.youtubeId));
      for (const item of fallback) {
        if (!seen.has(item.youtubeId)) {
          seen.add(item.youtubeId);
          candidates.push(item);
        }
      }
    }
  }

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
}

interface SoundCloudSearchItem {
  id: string;
  title: string;
  artist: string;
  permalinkUrl: string;
  artworkUrl: string;
  durationSec: number;
  playCount: number;
}

const SC_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';
let cachedScClientId: string | null = null;
let cachedScClientIdExpiresAt = 0;
const scSearchCache = new Map<
  string,
  { expiresAt: number; results: SoundCloudSearchItem[] }
>();

async function getSoundCloudClientId(forceRefresh = false): Promise<string> {
  if (!forceRefresh && cachedScClientId && cachedScClientIdExpiresAt > Date.now()) {
    return cachedScClientId;
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 9000);
  try {
    const res = await fetch('https://soundcloud.com/search/sounds?q=viet+nam', {
      headers: { 'User-Agent': SC_UA, 'Accept-Language': 'vi-VN,vi;q=0.9,en;q=0.7' },
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`SoundCloud HTTP ${res.status}`);
    const html = await res.text();
    const bundles = Array.from(
      new Set(
        html.match(/https:\/\/a-v2\.sndcdn\.com\/assets\/[a-zA-Z0-9-]+\.js/g) ?? []
      )
    ).reverse();
    for (const bundleUrl of bundles.slice(0, 6)) {
      const jsRes = await fetch(bundleUrl, {
        headers: { 'User-Agent': SC_UA },
        signal: controller.signal,
      });
      if (!jsRes.ok) continue;
      const jsText = await jsRes.text();
      const match = jsText.match(/client_id:"([a-zA-Z0-9]{20,40})"/);
      if (match?.[1]) {
        cachedScClientId = match[1];
        cachedScClientIdExpiresAt = Date.now() + 6 * 60 * 60 * 1000;
        return match[1];
      }
    }
    throw new Error('Không lấy được client_id công khai từ SoundCloud.');
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchSoundCloudSearch(
  query: string
): Promise<SoundCloudSearchItem[]> {
  const key = query.toLowerCase();
  const cached = scSearchCache.get(key);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.results;
  }

  const runApiSearch = async (clientId: string) => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 9000);
    try {
      const apiUrl = `https://api-v2.soundcloud.com/search/tracks?q=${encodeURIComponent(
        query
      )}&client_id=${encodeURIComponent(clientId)}&limit=20&offset=0`;
      const res = await fetch(apiUrl, {
        headers: { 'User-Agent': SC_UA },
        signal: controller.signal,
      });
      return res;
    } finally {
      clearTimeout(timeout);
    }
  };

  let clientId = await getSoundCloudClientId(false);
  let res = await runApiSearch(clientId);
  if (res.status === 401 || res.status === 403) {
    clientId = await getSoundCloudClientId(true);
    res = await runApiSearch(clientId);
  }
  if (!res.ok) {
    throw new Error(`SoundCloud API HTTP ${res.status}`);
  }
  const data = (await res.json()) as {
    collection?: Array<{
      id?: number;
      title?: string;
      permalink_url?: string;
      artwork_url?: string | null;
      duration?: number;
      playback_count?: number;
      user?: { username?: string; avatar_url?: string | null };
    }>;
  };
  const results: SoundCloudSearchItem[] = [];
  for (const item of data.collection ?? []) {
    const permalinkUrl = (item.permalink_url ?? '').trim();
    const title = (item.title ?? '').trim();
    if (!permalinkUrl.startsWith('https://soundcloud.com/') || !title) continue;
    const rawArt = item.artwork_url || item.user?.avatar_url || '';
    const artworkUrl = rawArt ? rawArt.replace('-large.', '-t500x500.') : '';
    results.push({
      id: `sc-live-${item.id ?? results.length}`,
      title,
      artist: item.user?.username?.trim() || 'SoundCloud',
      permalinkUrl,
      artworkUrl,
      durationSec: Math.max(1, Math.round((item.duration ?? 240000) / 1000)),
      playCount: typeof item.playback_count === 'number' ? item.playback_count : 0,
    });
  }

  if (scSearchCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = scSearchCache.keys().next().value;
    if (oldestKey) scSearchCache.delete(oldestKey);
  }
  scSearchCache.set(key, {
    expiresAt: Date.now() + CACHE_TTL_MS,
    results,
  });
  return results;
}

type LicenseStatus = 'pending' | 'approved' | 'revoked' | 'expired';

interface LicenseRecord {
  deviceId: string;
  code: string;
  deviceName: string;
  appVersion: string;
  platform: string;
  lanIp: string;
  wanIp: string;
  note: string;
  status: LicenseStatus;
  createdAt: number;
  lastSeenAt: number;
  approvedAt: number | null;
  revokedAt: number | null;
  expiresAt: number | null;
}

const LICENSE_FILE = path.resolve(__dirname, 'data', 'licenses.json');

function loadLicenses(): LicenseRecord[] {
  try {
    if (!fs.existsSync(LICENSE_FILE)) return [];
    const raw = fs.readFileSync(LICENSE_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLicenses(records: LicenseRecord[]): void {
  try {
    const dir = path.dirname(LICENSE_FILE);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const tmp = `${LICENSE_FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(records, null, 2), 'utf-8');
    fs.renameSync(tmp, LICENSE_FILE);
  } catch (err) {
    console.error('Failed to persist licenses:', err);
  }
}

function normalizeCode(raw: unknown): string {
  return String(raw ?? '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .replace(/^KBOX/, '')
    .slice(0, 12);
}

function formatDisplayCode(code: string): string {
  if (/^\d{6}$/.test(code)) return `${code.slice(0, 3)} ${code.slice(3)}`;
  return code;
}

function generateUniqueCode(existing: LicenseRecord[]): string {
  const used = new Set(existing.map((r) => r.code));
  for (let i = 0; i < 100; i++) {
    const num = crypto.randomInt(100000, 1000000);
    const code = String(num);
    if (!used.has(code)) return code;
  }
  return String(Date.now()).slice(-6);
}

function effectiveStatus(rec: LicenseRecord): LicenseStatus {
  if (rec.status === 'approved' && rec.expiresAt && rec.expiresAt <= Date.now()) {
    return 'expired';
  }
  return rec.status;
}

function sanitizeText(raw: unknown, maxLen: number): string {
  return String(raw ?? '').trim().slice(0, maxLen);
}

function toPublicLicense(rec: LicenseRecord) {
  const status = effectiveStatus(rec);
  return {
    ...rec,
    status,
    allowed: status === 'approved',
    displayCode: formatDisplayCode(rec.code),
  };
}

let licenseStore: LicenseRecord[] = loadLicenses();

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';

  app.use('/api/license', (req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Kbox-Admin');
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    if (req.method === 'OPTIONS') {
      return res.sendStatus(204);
    }
    next();
  });
  app.use('/api/license', express.json({ limit: '256kb' }));

  app.post('/api/license/register', async (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const deviceId = sanitizeText(body.deviceId, 80);
    if (!deviceId) {
      return res.status(400).json({ error: 'Thiếu mã định danh thiết bị (deviceId).' });
    }
    const deviceName = sanitizeText(body.deviceName, 80) || 'KBOX TV Box';
    const appVersion = sanitizeText(body.appVersion, 32) || '3.68.9';
    const platform = sanitizeText(body.platform, 40) || 'Android';
    const lanIp = sanitizeText(body.lanIp, 48) || '';
    const clientIpHeader = String(req.headers['x-forwarded-for'] ?? req.socket.remoteAddress ?? '')
      .split(',')[0]
      .trim()
      .replace(/^::ffff:/, '');
    const wanIp = sanitizeText(body.wanIp, 64) || clientIpHeader;
    const now = Date.now();

    let rec = licenseStore.find((r) => r.deviceId === deviceId);
    if (!rec) {
      const requestedCode = normalizeCode(body.code);
      const code =
        requestedCode && !licenseStore.some((r) => r.code === requestedCode)
          ? requestedCode
          : generateUniqueCode(licenseStore);
      rec = {
        deviceId,
        code,
        deviceName,
        appVersion,
        platform,
        lanIp,
        wanIp,
        note: '',
        status: 'pending',
        createdAt: now,
        lastSeenAt: now,
        approvedAt: null,
        revokedAt: null,
        expiresAt: null,
      };
      licenseStore.push(rec);
    } else {
      rec.lastSeenAt = now;
      if (body.deviceName) rec.deviceName = deviceName;
      if (body.appVersion) rec.appVersion = appVersion;
      if (body.platform) rec.platform = platform;
      if (lanIp) rec.lanIp = lanIp;
      if (wanIp) rec.wanIp = wanIp;
      rec.status = effectiveStatus(rec);
    }
    saveLicenses(licenseStore);
    res.json(toPublicLicense(rec));
  });

  app.get('/api/license/check', (req, res) => {
    const deviceId = sanitizeText(req.query.deviceId, 80);
    const code = normalizeCode(req.query.code);
    if (!deviceId && !code) {
      return res.status(400).json({ error: 'Thiếu deviceId hoặc code.' });
    }
    const rec =
      (deviceId ? licenseStore.find((r) => r.deviceId === deviceId) : undefined) ||
      (code ? licenseStore.find((r) => r.code === code) : undefined);
    if (!rec) {
      return res.json({ found: false, allowed: false, status: 'pending' });
    }
    rec.lastSeenAt = Date.now();
    rec.status = effectiveStatus(rec);
    saveLicenses(licenseStore);
    res.json({ found: true, ...toPublicLicense(rec) });
  });

  app.get('/api/license/devices', (_req, res) => {
    const rank: Record<LicenseStatus, number> = {
      pending: 0,
      approved: 1,
      expired: 2,
      revoked: 3,
    };
    const list = licenseStore
      .map(toPublicLicense)
      .sort((a, b) => {
        const diff = rank[a.status] - rank[b.status];
        return diff !== 0 ? diff : b.lastSeenAt - a.lastSeenAt;
      });
    res.json({ devices: list, serverTime: Date.now() });
  });

  app.post('/api/license/grant', (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const deviceId = sanitizeText(body.deviceId, 80);
    const code = normalizeCode(body.code);
    const rawDuration = Number(body.durationDays ?? 0);
    const durationDays =
      Number.isFinite(rawDuration) && rawDuration > 0
        ? Math.min(3650, Math.floor(rawDuration))
        : 0;
    const note = body.note !== undefined ? sanitizeText(body.note, 160) : undefined;
    const deviceName =
      body.deviceName !== undefined ? sanitizeText(body.deviceName, 80) : undefined;

    if (!deviceId && !code) {
      return res.status(400).json({ error: 'Vui lòng nhập mã kích hoạt cần cấp quyền.' });
    }

    const now = Date.now();
    let rec =
      (deviceId ? licenseStore.find((r) => r.deviceId === deviceId) : undefined) ||
      (code ? licenseStore.find((r) => r.code === code) : undefined);

    if (!rec) {
      if (!code || code.length < 4) {
        return res.status(404).json({ error: 'Không tìm thấy thiết bị với mã kích hoạt này.' });
      }
      rec = {
        deviceId: `pre-${code}-${now}`,
        code,
        deviceName: deviceName || `KBOX Box (${formatDisplayCode(code)})`,
        appVersion: '-',
        platform: 'Pre-approved',
        lanIp: '',
        wanIp: '',
        note: note ?? '',
        status: 'approved',
        createdAt: now,
        lastSeenAt: now,
        approvedAt: now,
        revokedAt: null,
        expiresAt: durationDays > 0 ? now + durationDays * 86400_000 : null,
      };
      licenseStore.push(rec);
    } else {
      rec.status = 'approved';
      rec.approvedAt = now;
      rec.revokedAt = null;
      rec.expiresAt = durationDays > 0 ? now + durationDays * 86400_000 : null;
      if (note !== undefined) rec.note = note;
      if (deviceName) rec.deviceName = deviceName;
    }
    saveLicenses(licenseStore);
    res.json(toPublicLicense(rec));
  });

  app.post('/api/license/revoke', (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const deviceId = sanitizeText(body.deviceId, 80);
    const code = normalizeCode(body.code);
    const rec =
      (deviceId ? licenseStore.find((r) => r.deviceId === deviceId) : undefined) ||
      (code ? licenseStore.find((r) => r.code === code) : undefined);
    if (!rec) {
      return res.status(404).json({ error: 'Không tìm thấy thiết bị.' });
    }
    rec.status = 'revoked';
    rec.revokedAt = Date.now();
    saveLicenses(licenseStore);
    res.json(toPublicLicense(rec));
  });

  app.post('/api/license/delete', (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const deviceId = sanitizeText(body.deviceId, 80);
    const code = normalizeCode(body.code);
    const before = licenseStore.length;
    licenseStore = licenseStore.filter(
      (r) => !(deviceId && r.deviceId === deviceId) && !(code && r.code === code)
    );
    if (licenseStore.length === before) {
      return res.status(404).json({ error: 'Không tìm thấy thiết bị.' });
    }
    saveLicenses(licenseStore);
    res.json({ ok: true });
  });

  app.get('/api/youtube/search', async (req, res) => {
    const raw = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const normRaw = raw
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd');
    const isGeneric =
      !raw ||
      normRaw === 'karaoke' ||
      normRaw === 'karaoke viet nam hay nhat';
    const sortNew = req.query.sort === 'new' || isGeneric;
    const bypassCache = req.query.fresh === '1';
    const seedParam = Number(req.query.seed);
    const freshIdx = Number.isFinite(seedParam)
      ? Math.abs(Math.floor(seedParam))
      : Math.floor(Date.now() / (60 * 1000));
    const safeQuery = (isGeneric ? getFreshKaraokeQuery(freshIdx) : raw).slice(
      0,
      120
    );
    const embedOnly = req.query.embedOnly !== '0';

    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    try {
      const { results, filteredOutCount } = await fetchYoutubeSearch(
        safeQuery,
        embedOnly,
        sortNew,
        bypassCache
      );
      res.json({
        query: safeQuery,
        results,
        filteredOutCount,
        embedOnly,
        sortNew,
        fresh: bypassCache,
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Không thể tìm kiếm YouTube lúc này.';
      res.status(502).json({ error: message, results: [], filteredOutCount: 0 });
    }
  });

  app.get('/api/soundcloud/search', async (req, res) => {
    const raw = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const cleaned = raw.replace(/\bkaraoke\b/gi, '').replace(/\s+/g, ' ').trim();
    const safeQuery = (cleaned || 'nhac viet lofi remix').slice(0, 120);

    try {
      const results = await fetchSoundCloudSearch(safeQuery);
      res.json({ query: safeQuery, results });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Không thể tìm kiếm SoundCloud lúc này.';
      res.status(502).json({ error: message, results: [] });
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

  function getLocalLanIp(): string {
    const nets = os.networkInterfaces();
    for (const name of Object.keys(nets)) {
      const entries = nets[name];
      if (!entries) continue;
      for (const info of entries) {
        if (info.family === 'IPv4' && !info.internal) {
          return info.address;
        }
      }
    }
    return '127.0.0.1';
  }

  async function fetchPublicWanIp(timeoutMs = 3500): Promise<string> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch('https://api.ipify.org?format=json', {
        signal: controller.signal,
      });
      if (!res.ok) return '';
      const data = (await res.json()) as { ip?: unknown };
      return typeof data?.ip === 'string' ? data.ip.trim() : '';
    } catch {
      return '';
    } finally {
      clearTimeout(timer);
    }
  }

  app.get('/api/network/info', async (_req, res) => {
    const lanIp = getLocalLanIp();
    const wanIp = await fetchPublicWanIp(3500);
    res.json({
      lanIp,
      wanIp: wanIp || 'Không xác định',
    });
  });

  app.get('/api/network/diagnose', async (_req, res) => {
    const lanIp = getLocalLanIp();
    const started = Date.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    try {
      const probe = await fetch('https://api.ipify.org?format=json', {
        signal: controller.signal,
        headers: { 'Cache-Control': 'no-cache' },
      });
      const latencyMs = Date.now() - started;
      if (!probe.ok) {
        return res.json({
          ok: false,
          message: 'Đang có sự cố về mạng',
          lanIp,
          wanIp: 'Không xác định',
          latencyMs,
        });
      }
      const data = (await probe.json()) as { ip?: unknown };
      const wanIp = typeof data?.ip === 'string' ? data.ip.trim() : '';
      res.json({
        ok: Boolean(wanIp),
        message: wanIp ? 'Không có sự cố' : 'Đang có sự cố về mạng',
        lanIp,
        wanIp: wanIp || 'Không xác định',
        latencyMs,
      });
    } catch {
      res.json({
        ok: false,
        message: 'Đang có sự cố về mạng',
        lanIp,
        wanIp: 'Không xác định',
        latencyMs: Date.now() - started,
      });
    } finally {
      clearTimeout(timer);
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
