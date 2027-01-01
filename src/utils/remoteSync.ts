import type { DemoSong, KaraokeEffectItem } from '../types';

export type RemoteConnectionMode = 'box' | 'simulator' | 'disconnected';

export type RemoteCommandType =
  | 'PLAY_SONG'
  | 'QUEUE_ADD'
  | 'QUEUE_PRIORITIZE'
  | 'QUEUE_REMOVE'
  | 'QUEUE_CLEAR'
  | 'TOGGLE_PLAY'
  | 'PLAY'
  | 'PAUSE'
  | 'NEXT'
  | 'REPLAY'
  | 'STOP'
  | 'VOLUME_UP'
  | 'VOLUME_DOWN'
  | 'VOLUME_SET'
  | 'TOGGLE_VOCAL'
  | 'SET_EFFECT'
  | 'SET_TAB';

export interface RemoteCommandPayload {
  type: RemoteCommandType;
  song?: DemoSong;
  songId?: string;
  queueIndex?: number;
  volume?: number;
  effectId?: string;
  tab?: 'KARAOKE' | 'YOUTUBE' | 'SOUNDCLOUD' | 'EFFECTS';
}

export interface RemotePairingTarget {
  mode: 'box' | 'simulator';
  roomId: string;
  host?: string; // e.g. 192.168.1.15
  port?: number; // e.g. 8765
  pin?: string;
  deviceName?: string;
}

export interface RemoteSharedState {
  deviceId: string;
  deviceName: string;
  requirePasscode: boolean;
  isPlaying: boolean;
  currentSong: DemoSong | null;
  queue: DemoSong[];
  volume: number;
  vocalOn: boolean;
  activeEffectId: string;
  elapsedSec?: number;
  durationSec?: number;
  catalog?: DemoSong[];
  effects?: KaraokeEffectItem[];
  updatedAt: number;
}

export const REMOTE_TARGET_STORAGE_KEY = 'kbox_remote_target_v1';
export const REMOTE_SIM_STATE_KEY = 'kbox_remote_sim_state_v1';
export const REMOTE_CHANNEL_NAME = 'kbox-remote-sync-v1';
export const DEFAULT_BOX_PORT = 8765;

export function saveRemoteTarget(target: RemotePairingTarget | null): void {
  try {
    if (!target) {
      localStorage.removeItem(REMOTE_TARGET_STORAGE_KEY);
    } else {
      localStorage.setItem(REMOTE_TARGET_STORAGE_KEY, JSON.stringify(target));
    }
  } catch {
    // Ignore storage quota issues
  }
}

export function loadRemoteTarget(): RemotePairingTarget | null {
  try {
    const raw = localStorage.getItem(REMOTE_TARGET_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<RemotePairingTarget>;
    if (!parsed || (parsed.mode !== 'box' && parsed.mode !== 'simulator')) return null;
    return {
      mode: parsed.mode,
      roomId: typeof parsed.roomId === 'string' ? parsed.roomId : '',
      host: typeof parsed.host === 'string' ? parsed.host : undefined,
      port: typeof parsed.port === 'number' ? parsed.port : DEFAULT_BOX_PORT,
      pin: typeof parsed.pin === 'string' ? parsed.pin : undefined,
      deviceName: typeof parsed.deviceName === 'string' ? parsed.deviceName : undefined,
    };
  } catch {
    return null;
  }
}

/**
 * Parse ANY QR code produced by either the TV Box app or the Web Simulator:
 * 1) URL: http://192.168.1.15:8765/remote?room=AA:BB:...&lan=192.168.1.15&port=8765&code=1234
 * 2) Web Simulator URL: https://.../remote?room=AA:BB:...&code=1234  (or /?room=...)
 * 3) JSON (Settings Tab 6): {"app":"KBoxKaraoke","id":"...","lan":"192.168.1.15","port":8765,"pin":"1234"}
 * 4) Plain IP:Port: 192.168.1.15:8765
 */
export function parseQrPairingPayload(raw: string): RemotePairingTarget | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Case 1: JSON payload from Settings Tab 6
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const obj = JSON.parse(trimmed) as Record<string, unknown>;
      const lan = typeof obj.lan === 'string' ? obj.lan.trim() : '';
      const id = typeof obj.id === 'string' ? obj.id.trim() : '';
      const pin = typeof obj.pin === 'string' ? obj.pin.trim() : undefined;
      const portRaw = Number(obj.port);
      const port = Number.isFinite(portRaw) && portRaw > 0 && portRaw < 65536 ? portRaw : DEFAULT_BOX_PORT;
      const deviceName = typeof obj.name === 'string' ? obj.name.trim() : undefined;
      if (lan && lan !== '0.0.0.0' && lan !== '127.0.0.1') {
        return { mode: 'box', roomId: id || lan, host: lan, port, pin, deviceName };
      }
      if (id) {
        return { mode: 'simulator', roomId: id, pin, deviceName };
      }
    } catch {
      return null;
    }
  }

  // Case 2: Full URL
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const u = new URL(trimmed);
      const room = u.searchParams.get('room') ?? u.searchParams.get('id') ?? '';
      const lan = u.searchParams.get('lan') ?? '';
      const code = u.searchParams.get('code') ?? u.searchParams.get('pin') ?? undefined;
      const portParam = Number(u.searchParams.get('port'));
      const urlPort = Number(u.port);
      const port =
        Number.isFinite(portParam) && portParam > 0
          ? portParam
          : Number.isFinite(urlPort) && urlPort > 0
            ? urlPort
            : DEFAULT_BOX_PORT;

      const isCurrentOrigin =
        typeof window !== 'undefined' && u.origin === window.location.origin;

      if (lan && lan !== '0.0.0.0') {
        return {
          mode: 'box',
          roomId: room || lan,
          host: lan,
          port,
          pin: code || undefined,
        };
      }
      if (!isCurrentOrigin && /^\d{1,3}(\.\d{1,3}){3}$/.test(u.hostname)) {
        return {
          mode: 'box',
          roomId: room || u.hostname,
          host: u.hostname,
          port,
          pin: code || undefined,
        };
      }
      if (room) {
        return {
          mode: 'simulator',
          roomId: room,
          pin: code || undefined,
        };
      }
    } catch {
      return null;
    }
  }

  // Case 3: Plain IP[:port]
  const ipMatch = trimmed.match(/^(\d{1,3}(?:\.\d{1,3}){3})(?::(\d{1,5}))?$/);
  if (ipMatch) {
    const host = ipMatch[1];
    const port = ipMatch[2] ? Number(ipMatch[2]) : DEFAULT_BOX_PORT;
    if (port > 0 && port < 65536) {
      return { mode: 'box', roomId: host, host, port };
    }
  }

  return null;
}

export function buildBoxBaseUrl(target: RemotePairingTarget): string | null {
  if (target.mode !== 'box' || !target.host) return null;
  const host = target.host.replace(/^https?:\/\//i, '').replace(/\/+$/, '');
  const port = target.port && target.port > 0 ? target.port : DEFAULT_BOX_PORT;
  return host.includes(':') ? `http://${host}` : `http://${host}:${port}`;
}

export async function fetchBoxState(
  target: RemotePairingTarget,
  timeoutMs = 3500
): Promise<RemoteSharedState> {
  const baseUrl = buildBoxBaseUrl(target);
  if (!baseUrl) {
    throw new Error('Thiếu địa chỉ IP của TV Box.');
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const headers: Record<string, string> = {};
    if (target.pin) headers['X-Kbox-Pin'] = target.pin;
    const res = await fetch(`${baseUrl}/api/state`, { headers, signal: controller.signal });
    if (!res.ok) {
      throw new Error(`TV Box phản hồi HTTP ${res.status}`);
    }
    const data = (await res.json()) as Partial<RemoteSharedState>;
    return {
      deviceId: data.deviceId || target.roomId || 'KBOX',
      deviceName: data.deviceName || 'KBOX Karaoke TV',
      requirePasscode: Boolean(data.requirePasscode),
      isPlaying: Boolean(data.isPlaying),
      currentSong: data.currentSong ?? null,
      queue: Array.isArray(data.queue) ? data.queue : [],
      volume: typeof data.volume === 'number' ? data.volume : 80,
      vocalOn: Boolean(data.vocalOn),
      activeEffectId: data.activeEffectId || 'fx-none',
      elapsedSec: typeof data.elapsedSec === 'number' ? data.elapsedSec : 0,
      durationSec: typeof data.durationSec === 'number' ? data.durationSec : 0,
      updatedAt: Date.now(),
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function sendBoxCommand(
  target: RemotePairingTarget,
  cmd: RemoteCommandPayload,
  timeoutMs = 4000
): Promise<{ ok: boolean; error?: string }> {
  const baseUrl = buildBoxBaseUrl(target);
  if (!baseUrl) {
    return { ok: false, error: 'Thiếu địa chỉ IP của TV Box.' };
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (target.pin) headers['X-Kbox-Pin'] = target.pin;
    const res = await fetch(`${baseUrl}/api/command`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ ...cmd, pin: target.pin ?? '' }),
      signal: controller.signal,
    });
    if (!res.ok) {
      let msg = `Lỗi HTTP ${res.status}`;
      try {
        const body = (await res.json()) as { error?: string };
        if (body.error) msg = body.error;
      } catch {
        // ignore parse failure
      }
      return { ok: false, error: msg };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Không kết nối được TV Box.',
    };
  }
}

export async function searchBoxSongs(
  target: RemotePairingTarget,
  source: 'YOUTUBE' | 'SOUNDCLOUD',
  query: string,
  timeoutMs = 8000
): Promise<DemoSong[]> {
  const baseUrl = buildBoxBaseUrl(target);
  if (!baseUrl) return [];
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(
      `${baseUrl}/api/search?source=${encodeURIComponent(source)}&q=${encodeURIComponent(query)}`,
      { signal: controller.signal }
    );
    if (!res.ok) return [];
    const data = (await res.json()) as { results?: DemoSong[] };
    return Array.isArray(data.results) ? data.results : [];
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

export function publishSimulatorState(state: RemoteSharedState): void {
  try {
    localStorage.setItem(REMOTE_SIM_STATE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(REMOTE_CHANNEL_NAME);
      ch.postMessage({ kind: 'state', payload: state });
      ch.close();
    }
  } catch {
    // ignore
  }
}

export function loadSimulatorState(): RemoteSharedState | null {
  try {
    const raw = localStorage.getItem(REMOTE_SIM_STATE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as RemoteSharedState;
  } catch {
    return null;
  }
}

export function sendSimulatorCommand(cmd: RemoteCommandPayload): void {
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(REMOTE_CHANNEL_NAME);
      ch.postMessage({ kind: 'command', payload: cmd });
      ch.close();
    }
  } catch {
    // ignore
  }
  // Fallback via localStorage event for browsers without BroadcastChannel
  try {
    localStorage.setItem(
      'kbox_remote_last_cmd_v1',
      JSON.stringify({ ...cmd, nonce: `${Date.now()}-${Math.random()}` })
    );
  } catch {
    // ignore
  }
}
