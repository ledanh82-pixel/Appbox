import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  KeyRound,
  RefreshCw,
  Search,
  ShieldBan,
  ShieldCheck,
  Trash2,
  Tv,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';

export type LicenseStatus = 'pending' | 'approved' | 'revoked' | 'expired';

export interface LicenseDeviceRecord {
  deviceId: string;
  code: string;
  displayCode: string;
  deviceName: string;
  appVersion: string;
  platform: string;
  lanIp: string;
  wanIp: string;
  note: string;
  status: LicenseStatus;
  allowed: boolean;
  createdAt: number;
  lastSeenAt: number;
  approvedAt: number | null;
  revokedAt: number | null;
  expiresAt: number | null;
}

const DURATION_OPTIONS = [
  { value: 0, label: 'Vĩnh viễn' },
  { value: 7, label: '7 ngày' },
  { value: 30, label: '30 ngày' },
  { value: 90, label: '90 ngày' },
  { value: 365, label: '1 năm' },
] as const;

type FilterKey = 'ALL' | 'pending' | 'approved' | 'blocked';

function formatDateTime(ts: number | null): string {
  if (!ts) return '—';
  try {
    return new Date(ts).toLocaleString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  } catch {
    return '—';
  }
}

function formatExpiry(rec: LicenseDeviceRecord): string {
  if (rec.status === 'pending') return 'Chưa kích hoạt';
  if (rec.status === 'revoked') return 'Đã thu hồi';
  if (!rec.expiresAt) return 'Vĩnh viễn';
  return `Hết hạn: ${formatDateTime(rec.expiresAt)}`;
}

function statusMeta(status: LicenseStatus): {
  label: string;
  className: string;
} {
  switch (status) {
    case 'approved':
      return {
        label: 'Đã cấp quyền',
        className: 'bg-emerald-500/20 text-emerald-300 ring-emerald-400/40',
      };
    case 'pending':
      return {
        label: 'Chờ cấp quyền',
        className: 'bg-amber-500/20 text-amber-200 ring-amber-400/40',
      };
    case 'expired':
      return {
        label: 'Hết hạn',
        className: 'bg-orange-500/20 text-orange-200 ring-orange-400/40',
      };
    case 'revoked':
      return {
        label: 'Đã thu hồi',
        className: 'bg-rose-500/20 text-rose-200 ring-rose-400/40',
      };
  }
}

export function KboxAccessManagerApp() {
  const initialCode = useMemo(() => {
    if (typeof window === 'undefined') return '';
    return (new URLSearchParams(window.location.search).get('code') ?? '')
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .replace(/^KBOX/, '')
      .slice(0, 12);
  }, []);

  const [devices, setDevices] = useState<LicenseDeviceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [manualCode, setManualCode] = useState(initialCode);
  const [manualNote, setManualNote] = useState('');
  const [manualDuration, setManualDuration] = useState<number>(0);
  const [defaultRowDuration, setDefaultRowDuration] = useState<number>(0);

  const [filter, setFilter] = useState<FilterKey>('ALL');
  const [search, setSearch] = useState('');
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const notify = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3000);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    const prev = document.title;
    document.title = 'Quản lý cấp quyền truy cập ứng dụng — KBOX';
    return () => {
      document.title = prev;
    };
  }, []);

  const fetchDevices = useCallback(async (silent = false) => {
    if (!silent) setRefreshing(true);
    try {
      const res = await fetch(`/api/license/devices?t=${Date.now()}`, {
        cache: 'no-store',
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as { devices?: LicenseDeviceRecord[] };
      setDevices(Array.isArray(data.devices) ? data.devices : []);
      setErrorMsg(null);
    } catch {
      if (!silent) setErrorMsg('Không kết nối được máy chủ cấp quyền.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void fetchDevices(false);
    const id = setInterval(() => void fetchDevices(true), 4000);
    return () => clearInterval(id);
  }, [fetchDevices]);

  const handleGrant = useCallback(
    async (opts: {
      code?: string;
      deviceId?: string;
      durationDays: number;
      note?: string;
      deviceName?: string;
    }) => {
      const cleanCode = (opts.code ?? '')
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '')
        .replace(/^KBOX/, '')
        .trim();
      if (!opts.deviceId && cleanCode.length < 4) {
        notify('Vui lòng nhập mã kích hoạt từ màn hình TV Box.');
        return false;
      }
      const key = opts.deviceId || cleanCode;
      setBusyKey(key);
      try {
        const res = await fetch('/api/license/grant', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            deviceId: opts.deviceId,
            code: cleanCode,
            durationDays: opts.durationDays,
            note: opts.note,
            deviceName: opts.deviceName,
          }),
        });
        const data = (await res.json()) as LicenseDeviceRecord & { error?: string };
        if (!res.ok) {
          notify(data.error || 'Không cấp quyền được.');
          return false;
        }
        notify(`Đã cấp quyền cho mã ${data.displayCode || cleanCode}.`);
        await fetchDevices(true);
        return true;
      } catch {
        notify('Lỗi kết nối khi cấp quyền.');
        return false;
      } finally {
        setBusyKey(null);
      }
    },
    [fetchDevices, notify]
  );

  const handleRevoke = useCallback(
    async (rec: LicenseDeviceRecord) => {
      setBusyKey(rec.deviceId);
      try {
        const res = await fetch('/api/license/revoke', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ deviceId: rec.deviceId, code: rec.code }),
        });
        if (!res.ok) {
          notify('Không thu hồi được quyền truy cập.');
          return;
        }
        notify(`Đã thu hồi quyền của "${rec.deviceName}".`);
        await fetchDevices(true);
      } catch {
        notify('Lỗi kết nối khi thu hồi quyền.');
      } finally {
        setBusyKey(null);
      }
    },
    [fetchDevices, notify]
  );

  const handleDelete = useCallback(
    async (rec: LicenseDeviceRecord) => {
      setBusyKey(rec.deviceId);
      try {
        const res = await fetch('/api/license/delete', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ deviceId: rec.deviceId, code: rec.code }),
        });
        if (!res.ok) {
          notify('Không xóa được thiết bị.');
          return;
        }
        notify(`Đã xóa "${rec.deviceName}" khỏi danh sách.`);
        await fetchDevices(true);
      } catch {
        notify('Lỗi kết nối khi xóa thiết bị.');
      } finally {
        setBusyKey(null);
      }
    },
    [fetchDevices, notify]
  );

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await handleGrant({
      code: manualCode,
      durationDays: manualDuration,
      note: manualNote.trim() || undefined,
    });
    if (ok) {
      setManualCode('');
      setManualNote('');
    }
  };

  const handleCopyCode = (code: string) => {
    try {
      void navigator.clipboard?.writeText(code);
      setCopiedCode(code);
      setTimeout(() => setCopiedCode((cur) => (cur === code ? null : cur)), 1800);
    } catch {
      // ignore
    }
  };

  const counts = useMemo(() => {
    let pending = 0;
    let approved = 0;
    let blocked = 0;
    for (const d of devices) {
      if (d.status === 'pending') pending++;
      else if (d.status === 'approved') approved++;
      else blocked++;
    }
    return { total: devices.length, pending, approved, blocked };
  }, [devices]);

  const filteredDevices = useMemo(() => {
    const q = search.trim().toLowerCase().replace(/\s+/g, '');
    return devices.filter((d) => {
      if (filter === 'pending' && d.status !== 'pending') return false;
      if (filter === 'approved' && d.status !== 'approved') return false;
      if (filter === 'blocked' && d.status !== 'revoked' && d.status !== 'expired')
        return false;
      if (!q) return true;
      const hay = `${d.code} ${d.deviceName} ${d.note} ${d.deviceId} ${d.lanIp} ${d.wanIp} ${d.platform}`
        .toLowerCase()
        .replace(/\s+/g, '');
      return hay.includes(q);
    });
  }, [devices, filter, search]);

  return (
    <div className="min-h-screen bg-[#07090D] text-slate-100 flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#0A0D14]/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/20 text-amber-300 ring-1 ring-amber-400/40">
              <ShieldCheck size={20} />
            </div>
            <div className="min-w-0">
              <h1 className="truncate font-display text-base sm:text-lg font-bold text-white">
                Quản lý cấp quyền truy cập ứng dụng
              </h1>
              <p className="truncate text-[11px] text-slate-400">
                Xác thực và cấp phép cho TV Box KBOX từ xa bằng mã kích hoạt
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void fetchDevices(false)}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white/8 px-3 py-2 text-xs font-semibold text-slate-200 ring-1 ring-white/15 hover:bg-white/15 transition"
            >
              <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} />
              <span className="hidden sm:inline">Làm mới</span>
            </button>
            <a
              href="/"
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 transition"
            >
              <ArrowLeft size={14} />
              <span className="hidden sm:inline">KBOX Studio</span>
            </a>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-5 px-4 py-5 sm:px-6">
        {/* KPI Strip */}
        <section className="grid grid-cols-3 gap-3">
          <button
            type="button"
            onClick={() => setFilter(filter === 'pending' ? 'ALL' : 'pending')}
            className={`rounded-2xl bg-[#10141D] p-3.5 text-left ring-1 transition ${
              filter === 'pending'
                ? 'ring-amber-400/70 bg-amber-500/10'
                : 'ring-white/10 hover:bg-[#141A26]'
            }`}
          >
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Chờ cấp quyền</span>
              <Clock size={15} className="text-amber-400" />
            </div>
            <div className="mt-1.5 font-mono text-2xl font-extrabold text-amber-300 tabular-nums">
              {counts.pending}
            </div>
          </button>

          <button
            type="button"
            onClick={() => setFilter(filter === 'approved' ? 'ALL' : 'approved')}
            className={`rounded-2xl bg-[#10141D] p-3.5 text-left ring-1 transition ${
              filter === 'approved'
                ? 'ring-emerald-400/70 bg-emerald-500/10'
                : 'ring-white/10 hover:bg-[#141A26]'
            }`}
          >
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Đã cấp quyền</span>
              <CheckCircle2 size={15} className="text-emerald-400" />
            </div>
            <div className="mt-1.5 font-mono text-2xl font-extrabold text-emerald-300 tabular-nums">
              {counts.approved}
            </div>
          </button>

          <button
            type="button"
            onClick={() => setFilter(filter === 'blocked' ? 'ALL' : 'blocked')}
            className={`rounded-2xl bg-[#10141D] p-3.5 text-left ring-1 transition ${
              filter === 'blocked'
                ? 'ring-rose-400/70 bg-rose-500/10'
                : 'ring-white/10 hover:bg-[#141A26]'
            }`}
          >
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Thu hồi / Hết hạn</span>
              <ShieldBan size={15} className="text-rose-400" />
            </div>
            <div className="mt-1.5 font-mono text-2xl font-extrabold text-rose-300 tabular-nums">
              {counts.blocked}
            </div>
          </button>
        </section>

        {/* Quick Grant by Activation Code */}
        <section className="rounded-2xl bg-[#0F141E] p-4 sm:p-5 ring-1 ring-amber-400/25 shadow-xl">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <KeyRound size={17} className="text-amber-400" />
            <span>Cấp quyền nhanh bằng mã kích hoạt</span>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Nhập mã 6 số hiện trên TV Box khi mở ứng dụng KBOX để cấp quyền vào app từ xa.
          </p>

          <form
            onSubmit={handleManualSubmit}
            className="mt-3.5 grid grid-cols-1 gap-2.5 sm:grid-cols-[180px_1fr_150px_auto]"
          >
            <input
              type="text"
              value={manualCode}
              onChange={(e) =>
                setManualCode(e.target.value.toUpperCase().replace(/[^A-Z0-9\s-]/g, ''))
              }
              placeholder="VD: 482 910"
              className="rounded-xl bg-black/60 px-3.5 py-2.5 font-mono text-base font-bold tracking-widest text-amber-300 placeholder:text-slate-600 placeholder:tracking-normal placeholder:font-sans placeholder:font-normal ring-1 ring-white/15 focus:outline-none focus:ring-amber-400"
            />
            <input
              type="text"
              value={manualNote}
              onChange={(e) => setManualNote(e.target.value)}
              placeholder="Tên khách / Phòng hát / Ghi chú (tùy chọn)"
              className="rounded-xl bg-black/60 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 ring-1 ring-white/15 focus:outline-none focus:ring-amber-400"
            />
            <select
              value={manualDuration}
              onChange={(e) => setManualDuration(Number(e.target.value))}
              className="rounded-xl bg-black/60 px-3 py-2.5 text-sm font-medium text-white ring-1 ring-white/15 focus:outline-none focus:ring-amber-400"
            >
              {DURATION_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <button
              type="submit"
              disabled={busyKey !== null}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-60 transition whitespace-nowrap"
            >
              <ShieldCheck size={16} />
              <span>Cấp quyền</span>
            </button>
          </form>
        </section>

        {/* Toolbar */}
        <section className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-1.5 overflow-x-auto">
            {(
              [
                { id: 'ALL', label: `Tất cả (${counts.total})` },
                { id: 'pending', label: `Chờ duyệt (${counts.pending})` },
                { id: 'approved', label: `Đã cấp (${counts.approved})` },
                { id: 'blocked', label: `Khóa (${counts.blocked})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`rounded-xl px-3.5 py-2 text-xs font-bold whitespace-nowrap transition ${
                  filter === tab.id
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-[#121722] text-slate-300 ring-1 ring-white/10 hover:bg-[#192030]'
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
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm mã, tên Box, IP..."
                className="w-full rounded-xl bg-[#121722] py-2 pl-9 pr-8 text-xs text-white placeholder:text-slate-500 ring-1 ring-white/10 focus:outline-none focus:ring-amber-400/70"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                  aria-label="Xóa tìm kiếm"
                >
                  <X size={13} />
                </button>
              )}
            </div>
            <select
              value={defaultRowDuration}
              onChange={(e) => setDefaultRowDuration(Number(e.target.value))}
              title="Thời hạn khi bấm Cấp quyền trong danh sách"
              className="rounded-xl bg-[#121722] px-2.5 py-2 text-xs text-slate-200 ring-1 ring-white/10 focus:outline-none focus:ring-amber-400/70"
            >
              {DURATION_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  Hạn: {opt.label}
                </option>
              ))}
            </select>
          </div>
        </section>

        {errorMsg && (
          <div className="rounded-xl bg-rose-500/15 px-4 py-3 text-xs font-medium text-rose-200 ring-1 ring-rose-500/30">
            {errorMsg}
          </div>
        )}

        {/* Device List */}
        <section className="space-y-2.5 pb-10">
          {loading ? (
            <div className="rounded-2xl bg-[#0F141E] py-16 text-center text-sm text-slate-400 ring-1 ring-white/10">
              Đang tải danh sách thiết bị...
            </div>
          ) : filteredDevices.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 rounded-2xl bg-[#0F141E] py-16 text-center ring-1 ring-white/10">
              <Tv size={32} className="text-slate-600" />
              <p className="text-sm font-semibold text-slate-300">
                Chưa có TV Box nào trong danh sách
              </p>
              <p className="max-w-md text-xs text-slate-500">
                Khi mở ứng dụng KBOX trên một TV Box từ xa, Box sẽ tự động tạo mã kích hoạt và xuất hiện ngay tại đây để bạn cấp quyền.
              </p>
            </div>
          ) : (
            filteredDevices.map((rec) => {
              const badge = statusMeta(rec.status);
              const isHighlighted =
                initialCode && rec.code.toUpperCase() === initialCode;
              const isBusy = busyKey === rec.deviceId || busyKey === rec.code;

              return (
                <article
                  key={rec.deviceId}
                  className={`flex flex-col gap-3 rounded-2xl bg-[#0F141E] p-4 ring-1 transition sm:flex-row sm:items-center sm:justify-between ${
                    isHighlighted
                      ? 'ring-amber-400 bg-amber-500/10'
                      : rec.status === 'pending'
                      ? 'ring-amber-400/35'
                      : 'ring-white/10'
                  }`}
                >
                  <div className="flex items-start gap-3.5 min-w-0 flex-1">
                    <div className="shrink-0 rounded-xl bg-black/70 px-3 py-2 text-center ring-1 ring-white/15">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Mã kích hoạt
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopyCode(rec.code)}
                        className="mt-0.5 inline-flex items-center gap-1.5 font-mono text-lg font-extrabold tracking-widest text-amber-300 hover:text-amber-200"
                        title="Sao chép mã"
                      >
                        <span>{rec.displayCode}</span>
                        {copiedCode === rec.code ? (
                          <Check size={13} className="text-emerald-400" />
                        ) : (
                          <Copy size={13} className="text-slate-500" />
                        )}
                      </button>
                    </div>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="truncate font-display text-sm font-bold text-white">
                          {rec.deviceName}
                        </h3>
                        <span
                          className={`rounded-md px-2 py-0.5 text-[10px] font-bold ring-1 ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                      </div>

                      {rec.note && (
                        <p className="text-xs font-medium text-amber-200/90">
                          Ghi chú: {rec.note}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-400">
                        <span>
                          {rec.platform} · v{rec.appVersion}
                        </span>
                        {(rec.lanIp || rec.wanIp) && (
                          <span className="font-mono">
                            IP: {rec.lanIp || rec.wanIp}
                          </span>
                        )}
                        <span>{formatExpiry(rec)}</span>
                        <span>Hoạt động: {formatDateTime(rec.lastSeenAt)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2 sm:justify-end">
                    {rec.status !== 'approved' ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          void handleGrant({
                            deviceId: rec.deviceId,
                            code: rec.code,
                            durationDays: defaultRowDuration,
                          })
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-50 transition"
                      >
                        <ShieldCheck size={14} />
                        <span>Cấp quyền</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleRevoke(rec)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-rose-500/20 px-3.5 py-2 text-xs font-bold text-rose-200 ring-1 ring-rose-500/40 hover:bg-rose-500/30 disabled:opacity-50 transition"
                      >
                        <ShieldBan size={14} />
                        <span>Thu hồi</span>
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleDelete(rec)}
                      title="Xóa thiết bị"
                      className="inline-flex items-center justify-center rounded-xl bg-white/6 p-2 text-slate-400 ring-1 ring-white/10 hover:bg-rose-500/20 hover:text-rose-200 disabled:opacity-50 transition"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </article>
              );
            })
          )}
        </section>
      </main>

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 rounded-xl bg-[#1A202D] px-4 py-2.5 text-xs font-semibold text-white ring-1 ring-white/20 shadow-2xl"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
