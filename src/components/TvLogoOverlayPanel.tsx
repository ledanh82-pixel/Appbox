import { Mic2, Play, RotateCcw, Trash2, Upload } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  compressLogoFileToDataUrl,
  DEFAULT_TV_LOGO_CONFIG,
  loadTvLogoConfig,
  saveTvLogoConfig,
  TV_LOGO_EVENT_NAME,
  type TvLogoCorner,
  type TvLogoOverlayConfig,
} from '../utils/tvLogoStore';

interface TvLogoOverlayPanelProps {
  accentColor: string;
  onNotify: (message: string) => void;
}

const CORNER_OPTIONS: { id: TvLogoCorner; label: string }[] = [
  { id: 'top-left', label: 'Trên trái' },
  { id: 'top-right', label: 'Trên phải' },
  { id: 'bottom-left', label: 'Dưới trái' },
  { id: 'bottom-right', label: 'Dưới phải' },
];

export function TvLogoOverlayPanel({ accentColor, onNotify }: TvLogoOverlayPanelProps) {
  const [config, setConfig] = useState<TvLogoOverlayConfig>(() => loadTvLogoConfig());
  const [urlDraft, setUrlDraft] = useState('');
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const sync = (ev: Event) => {
      const detail = (ev as CustomEvent<TvLogoOverlayConfig>).detail;
      if (detail) setConfig(detail);
    };
    window.addEventListener(TV_LOGO_EVENT_NAME, sync);
    return () => window.removeEventListener(TV_LOGO_EVENT_NAME, sync);
  }, []);

  const update = (patch: Partial<TvLogoOverlayConfig>) => {
    setConfig((prev) => saveTvLogoConfig({ ...prev, ...patch }));
  };

  const handleUploadFile = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onNotify('Vui lòng chọn file ảnh logo (PNG, SVG, JPG, WebP).');
      return;
    }
    setUploading(true);
    try {
      const dataUrl = await compressLogoFileToDataUrl(file);
      update({
        customLogoDataUrl: dataUrl,
        customLogoName: file.name,
        showSoftwareBadge: true,
        enabled: true,
      });
      onNotify(`Đã chèn logo "${file.name}" lên màn hình TV.`);
    } catch {
      onNotify('Không tải được file logo, vui lòng thử ảnh khác.');
    } finally {
      setUploading(false);
    }
  };

  const handleApplyUrl = () => {
    const trimmed = urlDraft.trim();
    if (!trimmed) return;
    if (!/^https?:\/\//i.test(trimmed) && !trimmed.startsWith('data:image/')) {
      onNotify('Đường dẫn logo phải bắt đầu bằng https:// hoặc http://.');
      return;
    }
    update({
      customLogoDataUrl: trimmed,
      customLogoName: trimmed.split('/').pop()?.slice(0, 32) || 'Logo URL',
      showSoftwareBadge: true,
      enabled: true,
    });
    setUrlDraft('');
    onNotify('Đã cập nhật logo từ đường dẫn URL.');
  };

  const handleReset = () => {
    setConfig(saveTvLogoConfig({ ...DEFAULT_TV_LOGO_CONFIG }));
    onNotify('Đã khôi phục cấu hình Chèn Logo mặc định.');
  };

  const renderPreviewLogoRow = () => {
    if (!config.enabled || (!config.showSoftwareBadge && !config.showSourceBadge)) {
      return null;
    }
    const originClass =
      config.corner === 'top-right'
        ? 'origin-top-right'
        : config.corner === 'bottom-left'
        ? 'origin-bottom-left'
        : config.corner === 'bottom-right'
        ? 'origin-bottom-right'
        : 'origin-top-left';

    return (
      <div
        className={`flex items-center gap-1.5 ${originClass}`}
        style={{
          transform: `scale(${config.scale})`,
          marginBottom:
            config.corner === 'top-left' && config.scale > 1
              ? `${Math.round((config.scale - 1) * 22)}px`
              : undefined,
        }}
      >
        {config.showSoftwareBadge && (
          config.customLogoDataUrl ? (
            <div className="flex items-center gap-1.5 rounded-md bg-black/75 px-1.5 py-1 ring-1 ring-white/20 backdrop-blur-sm">
              <img
                src={config.customLogoDataUrl}
                alt="Logo phần mềm"
                className="h-4 w-auto max-w-[72px] object-contain"
              />
            </div>
          ) : (
            <div className="flex items-center gap-1 rounded-md bg-black/82 px-2 py-0.5 ring-1 ring-white/20 backdrop-blur-sm">
              <Mic2 size={10} className="shrink-0 text-amber-400" strokeWidth={2.4} />
              <span className="font-display text-[9px] font-extrabold tracking-wider text-white leading-none">
                {config.softwareLabel || 'KBOX'}
              </span>
            </div>
          )
        )}
        {config.showSourceBadge && (
          <div className="flex items-center gap-1 rounded-md bg-[#DC2626] px-1.5 py-0.5 ring-1 ring-white/20">
            <Play size={8} className="shrink-0 fill-white text-white" />
            <span className="font-display text-[9px] font-extrabold tracking-tight text-white leading-none">
              YouTube
            </span>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4 rounded-xl bg-[#13161B] p-4 ring-1 ring-white/8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h3 className="text-sm font-bold text-white">Chèn Logo trên màn hình TV</h3>
          <p className="text-xs text-slate-400">
            Tùy chỉnh logo phần mềm, logo nguồn phát (YouTube / SoundCloud / Karaoke), vị trí 4 góc màn hình và kích thước hiển thị ở lớp trên cùng.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => update({ enabled: !config.enabled })}
            style={config.enabled ? { backgroundColor: accentColor } : undefined}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              config.enabled
                ? 'text-white'
                : 'bg-white/8 text-slate-300 ring-1 ring-white/12 hover:bg-white/15'
            }`}
          >
            {config.enabled ? 'Đang bật' : 'Đang tắt'}
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1 rounded-lg bg-white/8 px-2.5 py-1.5 text-xs font-medium text-slate-300 ring-1 ring-white/10 hover:bg-white/15 hover:text-white transition"
          >
            <RotateCcw size={12} />
            <span>Mặc định</span>
          </button>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        {/* Left: Interactive 16:9 TV Corner Preview */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between text-[11px] font-medium text-slate-300">
            <span>Xem trước &amp; bấm chọn góc màn hình TV (16:9)</span>
            <span className="text-slate-400">
              {CORNER_OPTIONS.find((c) => c.id === config.corner)?.label} · {Math.round(config.scale * 100)}%
            </span>
          </div>

          <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-gradient-to-br from-[#111827] via-[#0B0F17] to-[#07090E] ring-1 ring-white/15">
            {/* Simulated karaoke stage line */}
            <div className="pointer-events-none absolute inset-x-6 bottom-5 flex flex-col items-center gap-1 text-center opacity-45">
              <div className="h-2.5 w-3/4 rounded-full bg-white/25" />
              <div className="h-2.5 w-1/2 rounded-full bg-amber-400/45" />
            </div>

            {/* Simulated top-left 10%-smaller QR card */}
            {config.corner === 'top-left' ? (
              <div className="pointer-events-none absolute top-2.5 left-2.5 z-20 flex flex-col items-start gap-1.5">
                {renderPreviewLogoRow()}
                <div className="flex h-10 w-10 items-center justify-center rounded-md bg-white text-[8px] font-extrabold text-slate-900 shadow-lg ring-1 ring-black/15">
                  QR
                </div>
              </div>
            ) : (
              <>
                <div className="pointer-events-none absolute top-2.5 left-2.5 z-10 flex h-10 w-10 items-center justify-center rounded-md bg-white text-[8px] font-extrabold text-slate-900 shadow-lg ring-1 ring-black/15">
                  QR
                </div>
                <div
                  className={`pointer-events-none absolute z-20 ${
                    config.corner === 'top-right'
                      ? 'top-2.5 right-2.5'
                      : config.corner === 'bottom-left'
                      ? 'bottom-2.5 left-2.5'
                      : 'bottom-2.5 right-2.5'
                  }`}
                >
                  {renderPreviewLogoRow()}
                </div>
              </>
            )}

            {/* 4 clickable corner target buttons */}
            {CORNER_OPTIONS.map((c) => {
              const active = config.corner === c.id;
              const posClass =
                c.id === 'top-left'
                  ? 'top-1.5 left-1.5'
                  : c.id === 'top-right'
                  ? 'top-1.5 right-1.5'
                  : c.id === 'bottom-left'
                  ? 'bottom-1.5 left-1.5'
                  : 'bottom-1.5 right-1.5';
              return (
                <button
                  key={c.id}
                  type="button"
                  data-theme-ignore="true"
                  onClick={() => update({ corner: c.id })}
                  title={`Chuyển logo sang góc ${c.label}`}
                  className={`absolute ${posClass} z-30 h-14 w-24 rounded-lg transition focus:outline-none ${
                    active
                      ? 'ring-2 ring-amber-400/80 bg-amber-400/5'
                      : 'ring-1 ring-white/10 hover:bg-white/5 hover:ring-white/30'
                  }`}
                />
              );
            })}
          </div>

          {/* 4-corner explicit buttons */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {CORNER_OPTIONS.map((c) => {
              const active = config.corner === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => update({ corner: c.id })}
                  style={active ? { backgroundColor: accentColor } : undefined}
                  className={`rounded-lg px-2.5 py-2 text-xs font-semibold transition ${
                    active
                      ? 'text-white'
                      : 'bg-[#0B0D10] text-slate-300 ring-1 ring-white/10 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {c.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Controls (Size, Brand logo, Source logo) */}
        <div className="flex flex-col gap-3.5 rounded-xl bg-[#0B0D10] p-3.5 ring-1 ring-white/10">
          {/* Logo size slider */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label
                htmlFor="tv-logo-scale-slider"
                className="text-xs font-semibold text-white"
              >
                Kích thước logo
              </label>
              <span className="rounded bg-white/10 px-2 py-0.5 font-mono text-[11px] font-bold text-amber-300">
                {Math.round(config.scale * 100)}%
              </span>
            </div>
            <input
              id="tv-logo-scale-slider"
              type="range"
              min={60}
              max={200}
              step={5}
              value={Math.round(config.scale * 100)}
              onChange={(e) => update({ scale: Number(e.target.value) / 100 })}
              className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-white/15 accent-amber-400"
            />
            <div className="flex justify-between text-[10px] text-slate-500">
              <span>Nhỏ (60%)</span>
              <span>Chuẩn (100%)</span>
              <span>Lớn (200%)</span>
            </div>
          </div>

          <div className="h-px bg-white/10" />

          {/* Software logo settings */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-white">Logo phần mềm</span>
              <button
                type="button"
                onClick={() => update({ showSoftwareBadge: !config.showSoftwareBadge })}
                style={config.showSoftwareBadge ? { backgroundColor: accentColor } : undefined}
                className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                  config.showSoftwareBadge
                    ? 'text-white'
                    : 'bg-white/10 text-slate-400 hover:text-white'
                }`}
              >
                {config.showSoftwareBadge ? 'Hiện' : 'Ẩn'}
              </button>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                value={config.softwareLabel}
                maxLength={18}
                onChange={(e) => update({ softwareLabel: e.target.value })}
                placeholder="Tên logo ngắn (vd: KBOX)"
                className="flex-1 rounded-lg bg-black/60 px-3 py-1.5 text-xs text-white placeholder:text-slate-500 ring-1 ring-white/12 focus:outline-none focus:ring-amber-500"
              />
              <button
                type="button"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/18 whitespace-nowrap shrink-0 transition"
              >
                <Upload size={13} />
                <span>{uploading ? 'Đang tải...' : 'Tải ảnh logo'}</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                className="hidden"
                onChange={(e) => {
                  void handleUploadFile(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </div>

            <div className="flex items-center gap-2">
              <input
                type="url"
                value={urlDraft}
                onChange={(e) => setUrlDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleApplyUrl();
                }}
                placeholder="Hoặc dán link ảnh logo (PNG / SVG / JPG)..."
                className="flex-1 rounded-lg bg-black/60 px-3 py-1.5 text-xs text-white placeholder:text-slate-500 ring-1 ring-white/12 focus:outline-none focus:ring-amber-500"
              />
              <button
                type="button"
                onClick={handleApplyUrl}
                className="rounded-lg bg-white/10 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/18 whitespace-nowrap transition"
              >
                Áp dụng
              </button>
            </div>

            {config.customLogoDataUrl && (
              <div className="flex items-center justify-between gap-2 rounded-lg bg-white/5 px-2.5 py-2 ring-1 ring-white/10">
                <div className="flex items-center gap-2 min-w-0">
                  <img
                    src={config.customLogoDataUrl}
                    alt="Logo tùy chỉnh"
                    className="h-7 w-12 rounded bg-black/60 object-contain p-0.5 shrink-0"
                  />
                  <span className="truncate text-[11px] text-slate-300">
                    {config.customLogoName || 'Logo tùy chỉnh'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => update({ customLogoDataUrl: '', customLogoName: '' })}
                  aria-label="Xóa ảnh logo tùy chỉnh"
                  className="rounded p-1 text-slate-400 hover:bg-rose-500/20 hover:text-rose-300 transition"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            )}
          </div>

          <div className="h-px bg-white/10" />

          {/* Source logo toggle */}
          <div className="flex items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="text-xs font-semibold text-white">
                Tự chèn logo nguồn phát
              </div>
              <div className="text-[11px] text-slate-400">
                Tự động hiện nhãn YouTube / SoundCloud / Karaoke khi phát bài.
              </div>
            </div>
            <button
              type="button"
              onClick={() => update({ showSourceBadge: !config.showSourceBadge })}
              style={config.showSourceBadge ? { backgroundColor: accentColor } : undefined}
              className={`rounded-md px-2.5 py-1 text-[11px] font-semibold shrink-0 transition ${
                config.showSourceBadge
                  ? 'text-white'
                  : 'bg-white/10 text-slate-400 hover:text-white'
              }`}
            >
              {config.showSourceBadge ? 'Hiện' : 'Ẩn'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
