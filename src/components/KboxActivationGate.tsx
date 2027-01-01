import {
  CheckCircle2,
  ExternalLink,
  Loader2,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useCallback, useEffect, useState } from 'react';
import { loadInAppGeneralSettings } from './InAppSettingsOverlay';

interface LicenseResponse {
  deviceId: string;
  code: string;
  displayCode: string;
  status: 'pending' | 'approved' | 'revoked' | 'expired';
  allowed: boolean;
  expiresAt: number | null;
}

const SIM_LICENSE_DEVICE_KEY = 'kbox_license_device_id_v1';

function getOrCreateDeviceId(): string {
  try {
    const existing = localStorage.getItem(SIM_LICENSE_DEVICE_KEY);
    if (existing && existing.length >= 6) return existing;
    const fromSettings = loadInAppGeneralSettings().deviceId;
    const id = fromSettings
      ? `web-${fromSettings}`
      : `web-${Math.random().toString(36).slice(2, 10)}-${Date.now().toString(36)}`;
    localStorage.setItem(SIM_LICENSE_DEVICE_KEY, id);
    return id;
  } catch {
    return 'web-kbox-sim';
  }
}

interface KboxActivationGateProps {
  active: boolean;
  accentColor?: string;
}

export function KboxActivationGate({
  active,
  accentColor = '#F59E0B',
}: KboxActivationGateProps) {
  const [info, setInfo] = useState<LicenseResponse | null>(null);
  const [checking, setChecking] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const registerOrCheck = useCallback(async (isManual = false) => {
    if (isManual) setChecking(true);
    try {
      const deviceId = getOrCreateDeviceId();
      const gen = loadInAppGeneralSettings();
      const res = await fetch('/api/license/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          deviceId,
          deviceName: gen.deviceName || 'KBOX Karaoke TV (Web)',
          appVersion: '3.68.9',
          platform: 'Web TV Box',
        }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as LicenseResponse;
      setInfo(data);
      setErr(null);
    } catch {
      if (isManual) setErr('Chưa kết nối được máy chủ cấp quyền.');
    } finally {
      if (isManual) setChecking(false);
    }
  }, []);

  useEffect(() => {
    if (!active) return;
    void registerOrCheck(false);
    const id = setInterval(() => void registerOrCheck(false), 3500);
    return () => clearInterval(id);
  }, [active, registerOrCheck]);

  if (!active || info?.allowed) return null;

  const accessUrl =
    typeof window !== 'undefined' && info?.code
      ? `${window.location.origin}/access?code=${encodeURIComponent(info.code)}`
      : '/access';

  const statusText =
    info?.status === 'revoked'
      ? 'Thiết bị đã bị thu hồi quyền truy cập'
      : info?.status === 'expired'
      ? 'Thời hạn sử dụng đã hết hạn'
      : 'Thiết bị chưa được cấp quyền truy cập';

  return (
    <div className="absolute inset-0 z-[55] flex items-center justify-center bg-[#06090F]/97 p-4 sm:p-6 backdrop-blur-md">
      <div className="flex w-full max-w-2xl flex-col gap-4 rounded-2xl bg-[#0E131D] p-5 sm:p-6 ring-1 ring-amber-400/30 shadow-2xl md:flex-row md:items-center">
        <div className="flex-1 min-w-0 space-y-3">
          <div className="inline-flex items-center gap-2 rounded-lg bg-amber-500/15 px-2.5 py-1 text-[11px] font-bold text-amber-300 ring-1 ring-amber-400/35">
            {info?.status === 'revoked' || info?.status === 'expired' ? (
              <ShieldAlert size={14} />
            ) : (
              <ShieldCheck size={14} />
            )}
            <span>{statusText}</span>
          </div>

          <h2 className="font-display text-lg sm:text-xl font-bold text-white leading-snug">
            Kích hoạt KBOX để bắt đầu sử dụng
          </h2>

          <p className="text-xs text-slate-300 leading-relaxed">
            Vui lòng mở ứng dụng <strong className="text-white">Quản lý cấp quyền truy cập ứng dụng</strong> và nhập mã kích hoạt bên dưới (hoặc quét mã QR) để cấp quyền cho Box này.
          </p>

          <div className="rounded-xl bg-black/75 px-4 py-3 ring-1 ring-white/15">
            <div className="text-[10px] font-semibold uppercase tracking-widest text-slate-400">
              Mã kích hoạt thiết bị
            </div>
            <div
              className="mt-1 font-mono text-2xl sm:text-3xl font-extrabold tracking-[0.22em]"
              style={{ color: accentColor }}
            >
              {info?.displayCode || '• • • • • •'}
            </div>
          </div>

          {err && <p className="text-[11px] font-medium text-rose-300">{err}</p>}

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => void registerOrCheck(true)}
              disabled={checking}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3.5 py-2 text-xs font-bold text-white ring-1 ring-white/15 hover:bg-white/15 disabled:opacity-60 transition"
            >
              {checking ? (
                <Loader2 size={13} className="animate-spin" />
              ) : (
                <RefreshCw size={13} />
              )}
              <span>Kiểm tra lại</span>
            </button>

            <a
              href={accessUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400 transition"
            >
              <ExternalLink size={13} />
              <span>Mở Quản lý cấp quyền</span>
            </a>

            <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-400">
              <CheckCircle2 size={13} className="text-amber-400" />
              <span>Tự mở khóa ngay khi được duyệt</span>
            </span>
          </div>
        </div>

        <div className="flex shrink-0 flex-col items-center gap-2 self-center rounded-2xl bg-white p-3 shadow-xl">
          {info?.code ? (
            <QRCodeSVG value={accessUrl} size={132} level="M" />
          ) : (
            <div className="flex h-[132px] w-[132px] items-center justify-center bg-slate-100 text-slate-500">
              <Loader2 size={24} className="animate-spin" />
            </div>
          )}
          <span className="text-[10px] font-bold text-slate-800">
            Quét để cấp quyền
          </span>
        </div>
      </div>
    </div>
  );
}
