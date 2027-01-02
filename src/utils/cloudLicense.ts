import type { Timestamp } from 'firebase/firestore';

export type CloudLicenseStatus = 'pending' | 'approved' | 'revoked' | 'expired';

export const LICENSE_COLLECTION = 'licenses';
export const ADMIN_EMAIL = 'ledanh82@gmail.com';

export interface CloudLicenseDoc {
  deviceId: string;
  code: string;
  deviceName: string;
  appVersion: string;
  platform: string;
  lanIp: string;
  wanIp: string;
  note: string;
  status: CloudLicenseStatus;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
  approvedAt: number;
  revokedAt: number;
  expiresAt: number;
}

export interface LicenseViewModel extends CloudLicenseDoc {
  effectiveStatus: CloudLicenseStatus;
  allowed: boolean;
  displayCode: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export function normalizeDocId(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  if (cleaned.length >= 4) return cleaned;
  return `box-${cleaned || 'device'}`.slice(0, 80);
}

export function normalizeCode(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .replace(/^KBOX/, '')
    .slice(0, 12);
}

export function formatDisplayCode(code: string): string {
  if (/^\d{6}$/.test(code)) return `${code.slice(0, 3)} ${code.slice(3)}`;
  return code;
}

export function generateSixDigitCode(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    return String(100000 + (arr[0] % 900000));
  }
  return String(Math.floor(100000 + Math.random() * 900000));
}

export function toMillis(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'number') return ts;
  if (typeof (ts as Timestamp).toMillis === 'function') {
    return (ts as Timestamp).toMillis();
  }
  return 0;
}

export function toLicenseViewModel(raw: CloudLicenseDoc): LicenseViewModel {
  const now = Date.now();
  const expiresAt = typeof raw.expiresAt === 'number' ? raw.expiresAt : 0;
  const effectiveStatus: CloudLicenseStatus =
    raw.status === 'approved' && expiresAt > 0 && expiresAt <= now
      ? 'expired'
      : raw.status;
  return {
    ...raw,
    approvedAt: typeof raw.approvedAt === 'number' ? raw.approvedAt : 0,
    revokedAt: typeof raw.revokedAt === 'number' ? raw.revokedAt : 0,
    expiresAt,
    effectiveStatus,
    allowed: effectiveStatus === 'approved',
    displayCode: formatDisplayCode(raw.code || ''),
    createdAtMs: toMillis(raw.createdAt),
    updatedAtMs: toMillis(raw.updatedAt),
  };
}
