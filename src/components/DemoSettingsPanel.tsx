import {
  Check,
  Copy,
  RefreshCw,
  RotateCcw,
  Upload,
} from 'lucide-react';
import { useRef, useState, type ChangeEvent } from 'react';
import { ACCENT_PRESETS, WALLPAPER_PRESETS } from '../data/defaults';
import { UiThemeCustomizerCard } from './UiThemeCustomizerCard';
import type {
  AppIconConfig,
  AppStudioState,
  DemoSettings,
  DemoSong,
  SourcePriority,
} from '../types';
import {
  buildAndroidManifestSnippet,
  buildExoPlayerGradleSnippet,
  buildExoPlayerKotlinSnippet,
  buildYoutubeResolverSnippet,
} from '../utils/exportAssets';

interface DemoSettingsPanelProps {
  settings: DemoSettings;
  appIcon: AppIconConfig;
  songs: DemoSong[];
  onChangeSettings: (next: DemoSettings) => void;
  onImportState: (next: AppStudioState) => void;
  onResetAll: () => void;
  onNotify: (message: string) => void;
}

export function DemoSettingsPanel({
  settings,
  appIcon,
  songs,
  onChangeSettings,
  onImportState,
  onResetAll,
  onNotify,
}: DemoSettingsPanelProps) {
  const [copiedManifest, setCopiedManifest] = useState(false);
  const [copiedExo, setCopiedExo] = useState(false);
  const [exoTab, setExoTab] = useState<'kotlin' | 'gradle' | 'resolver'>('kotlin');
  const [confirmReset, setConfirmReset] = useState(false);
  const wallpaperFileRef = useRef<HTMLInputElement>(null);
  const importJsonRef = useRef<HTMLInputElement>(null);

  const newerSongsCount = songs.filter((s) => s.updatedAt > settings.lastSyncDate).length;

  const manifestSnippet = buildAndroidManifestSnippet(appIcon, settings.keepScreenOn);
  const exoSnippets = {
    kotlin: buildExoPlayerKotlinSnippet(),
    gradle: buildExoPlayerGradleSnippet(),
    resolver: buildYoutubeResolverSnippet(settings.serverBaseUrl),
  };
  const activeExoSnippet = exoSnippets[exoTab];

  const handleUploadWallpaper = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 3 * 1024 * 1024) {
      onNotify('Ảnh nền quá lớn (tối đa 3MB).');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onChangeSettings({
          ...settings,
          customWallpaperUrl: reader.result,
        });
        onNotify('Đã cập nhật hình nền TV tùy chỉnh.');
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleImportJson = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!parsed.appIcon || !parsed.settings || !Array.isArray(parsed.tiles)) {
          onNotify('File JSON không đúng định dạng KaraokeBox Studio.');
          return;
        }
        onImportState({
          appIcon: parsed.appIcon,
          tiles: parsed.tiles,
          settings: parsed.settings,
          songs: Array.isArray(parsed.songs) ? parsed.songs : songs,
        });
        onNotify('Đã nhập cấu hình JSON thành công.');
      } catch {
        onNotify('Không đọc được file JSON. Vui lòng kiểm tra lại.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleCopyManifest = async () => {
    try {
      await navigator.clipboard.writeText(manifestSnippet);
      setCopiedManifest(true);
      onNotify('Đã sao chép đoạn cấu hình AndroidManifest.xml.');
      setTimeout(() => setCopiedManifest(false), 1800);
    } catch {
      onNotify('Không thể tự động sao chép. Hãy chọn văn bản thủ công.');
    }
  };

  const handleCopyExo = async () => {
    try {
      await navigator.clipboard.writeText(activeExoSnippet);
      setCopiedExo(true);
      onNotify('Đã sao chép mã nguồn ExoPlayer.');
      setTimeout(() => setCopiedExo(false), 1800);
    } catch {
      onNotify('Không thể tự động sao chép. Hãy chọn văn bản thủ công.');
    }
  };

  const handleSyncDemo = () => {
    const today = new Date().toISOString().slice(0, 10);
    onChangeSettings({ ...settings, lastSyncDate: today });
    onNotify(
      newerSongsCount > 0
        ? `Đã đồng bộ ${newerSongsCount} bài hát mới đến ngày ${today}.`
        : `Kho bài hát đã cập nhật mới nhất (${today}).`
    );
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Section 1: Theme & TV Layout */}
      <section className="flex flex-col gap-4 rounded-xl bg-[#13161B] p-4 ring-1 ring-white/8">
        <div>
          <h3 className="font-display text-sm font-semibold text-white">
            01. Giao diện màn hình TV Box
          </h3>
          <p className="text-xs text-slate-400">
            Tùy biến hình nền, màu nhấn và mật độ ô điều khiển cho TV 16:9.
          </p>
        </div>

        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-slate-300">Hình nền phòng hát</span>
            <input
              ref={wallpaperFileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={handleUploadWallpaper}
            />
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => wallpaperFileRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-md bg-white/10 px-2.5 py-1.5 text-xs text-white hover:bg-white/15 whitespace-nowrap shrink-0"
              >
                <Upload size={12} />
                <span>Tải ảnh nền</span>
              </button>
              {settings.customWallpaperUrl && (
                <button
                  type="button"
                  onClick={() =>
                    onChangeSettings({ ...settings, customWallpaperUrl: null })
                  }
                  className="text-xs text-rose-400 hover:underline"
                >
                  Xóa ảnh riêng
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {WALLPAPER_PRESETS.map((wp) => {
              const active =
                !settings.customWallpaperUrl && settings.wallpaperId === wp.id;
              return (
                <button
                  key={wp.id}
                  type="button"
                  onClick={() =>
                    onChangeSettings({
                      ...settings,
                      wallpaperId: wp.id,
                      customWallpaperUrl: null,
                    })
                  }
                  style={
                    active
                      ? { boxShadow: `0 0 0 2px ${settings.accentColor}` }
                      : undefined
                  }
                  className="flex flex-col overflow-hidden rounded-lg bg-[#0B0D10] text-left ring-1 ring-white/10"
                >
                  <div className="aspect-video w-full overflow-hidden">
                    {wp.url ? (
                      <img
                        src={wp.url}
                        alt={wp.name}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div
                        className="h-full w-full"
                        style={{ backgroundColor: wp.previewBg }}
                      />
                    )}
                  </div>
                  <span className="truncate px-2 py-1 text-[10px] text-slate-300">
                    {wp.name}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="flex flex-col gap-2">
            <span className="text-xs text-slate-300">Màu nhấn (viền focus D-pad)</span>
            <div className="flex flex-wrap items-center gap-2">
              {ACCENT_PRESETS.map((preset) => (
                <button
                  key={preset.hex}
                  type="button"
                  data-theme-swatch="true"
                  onClick={() =>
                    onChangeSettings({ ...settings, accentColor: preset.hex })
                  }
                  style={{ backgroundColor: preset.hex }}
                  title={preset.name}
                  className={`h-7 w-7 rounded-md ring-1 ${
                    settings.accentColor.toLowerCase() === preset.hex.toLowerCase()
                      ? 'ring-2 ring-white'
                      : 'ring-white/20'
                  }`}
                />
              ))}
              <input
                type="color"
                value={settings.accentColor}
                onChange={(e) =>
                  onChangeSettings({ ...settings, accentColor: e.target.value })
                }
                aria-label="Chọn màu nhấn tùy chỉnh"
                className="h-7 w-9 cursor-pointer rounded border-0 bg-transparent"
              />
            </div>
          </div>

          <label className="flex flex-col gap-1.5">
            <div className="flex justify-between text-xs text-slate-300">
              <span>Độ phủ tối hình nền</span>
              <span className="font-mono tabular-nums">{settings.scrimOpacity}%</span>
            </div>
            <input
              type="range"
              min={30}
              max={90}
              value={settings.scrimOpacity}
              onChange={(e) =>
                onChangeSettings({
                  ...settings,
                  scrimOpacity: Number(e.target.value),
                })
              }
              style={{ accentColor: settings.accentColor }}
            />
          </label>
        </div>

        <UiThemeCustomizerCard accentColor={settings.accentColor} />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <div className="flex items-center justify-between rounded-lg bg-[#0B0D10] px-3 py-2 ring-1 ring-white/8">
            <span className="text-xs text-slate-300">Số cột lối tắt</span>
            <div className="inline-flex rounded-md bg-white/5 p-0.5">
              {([3, 4] as const).map((col) => (
                <button
                  key={col}
                  type="button"
                  onClick={() => onChangeSettings({ ...settings, tileColumns: col })}
                  style={
                    settings.tileColumns === col
                      ? { backgroundColor: settings.accentColor, color: '#FFFFFF' }
                      : undefined
                  }
                  className="rounded px-2.5 py-1 text-xs font-medium text-slate-300"
                >
                  {col} cột
                </button>
              ))}
            </div>
          </div>

          <label className="flex items-center justify-between rounded-lg bg-[#0B0D10] px-3 py-2 ring-1 ring-white/8 cursor-pointer">
            <span className="text-xs text-slate-300">Phóng nhẹ ô đang chọn</span>
            <input
              type="checkbox"
              checked={settings.dpadFocusScale}
              onChange={(e) =>
                onChangeSettings({ ...settings, dpadFocusScale: e.target.checked })
              }
              style={{ accentColor: settings.accentColor }}
            />
          </label>
          <label className="flex items-center justify-between rounded-lg bg-[#0B0D10] px-3 py-2 ring-1 ring-white/8 cursor-pointer">
            <span className="text-xs text-slate-300">Hiện đồng hồ trên TV</span>
            <input
              type="checkbox"
              checked={settings.showClock}
              onChange={(e) =>
                onChangeSettings({ ...settings, showClock: e.target.checked })
              }
              style={{ accentColor: settings.accentColor }}
            />
          </label>
          <label className="flex items-center justify-between rounded-lg bg-[#0B0D10] px-3 py-2 ring-1 ring-white/8 cursor-pointer">
            <span className="text-xs text-slate-300">Hiện khung quét QR ở trang chủ</span>
            <input
              type="checkbox"
              checked={settings.showQrOnHome}
              onChange={(e) =>
                onChangeSettings({ ...settings, showQrOnHome: e.target.checked })
              }
              style={{ accentColor: settings.accentColor }}
            />
          </label>
        </div>
      </section>

      {/* Section 2: Dual-Source Configuration (Server + YouTube) */}
      <section className="flex flex-col gap-4 rounded-xl bg-[#13161B] p-4 ring-1 ring-white/8">
        <div>
          <h3 className="font-display text-sm font-semibold text-white">
            02. Thiết lập phát 2 nguồn (YouTube & Server)
          </h3>
          <p className="text-xs text-slate-400">
            Cấu hình ưu tiên nguồn video, đường dẫn API Server, mã QR LAN và ngày đồng bộ dữ liệu.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="flex flex-col gap-1 sm:col-span-2">
            <span className="text-xs text-slate-300">Thứ tự ưu tiên khi tìm kiếm</span>
            <select
              value={settings.sourcePriority}
              onChange={(e) =>
                onChangeSettings({
                  ...settings,
                  sourcePriority: e.target.value as SourcePriority,
                })
              }
              className="rounded-lg bg-[#0B0D10] px-3 py-2 text-sm text-white ring-1 ring-white/10 focus:outline-none focus:ring-amber-500"
            >
              <option value="SERVER_FIRST">Ưu tiên Kho Server trước (tiết kiệm quota YouTube)</option>
              <option value="YOUTUBE_FIRST">Ưu tiên YouTube trực tiếp</option>
              <option value="HYBRID">Hiển thị song song 2 nguồn</option>
            </select>
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-xs text-slate-300">URL API Server (LAN / VPS)</span>
            <input
              type="text"
              value={settings.serverBaseUrl}
              onChange={(e) =>
                onChangeSettings({ ...settings, serverBaseUrl: e.target.value })
              }
              className="rounded-lg bg-[#0B0D10] px-3 py-2 font-mono text-xs text-white ring-1 ring-white/10 focus:outline-none focus:ring-amber-500"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-xs text-slate-300">Địa chỉ chọn bài qua QR</span>
            <input
              type="text"
              value={settings.qrServerUrl}
              onChange={(e) =>
                onChangeSettings({ ...settings, qrServerUrl: e.target.value })
              }
              className="rounded-lg bg-[#0B0D10] px-3 py-2 font-mono text-xs text-white ring-1 ring-white/10 focus:outline-none focus:ring-amber-500"
            />
          </label>

          <div className="flex items-end gap-2 sm:col-span-2">
            <label className="flex flex-1 flex-col gap-1">
              <span className="text-xs text-slate-300">
                Mốc ngày đồng bộ bài mới ({newerSongsCount} bài mới hơn mốc này)
              </span>
              <input
                type="date"
                value={settings.lastSyncDate}
                onChange={(e) =>
                  onChangeSettings({ ...settings, lastSyncDate: e.target.value })
                }
                className="rounded-lg bg-[#0B0D10] px-3 py-2 font-mono text-xs text-white ring-1 ring-white/10 focus:outline-none focus:ring-amber-500"
              />
            </label>
            <button
              type="button"
              onClick={handleSyncDemo}
              style={{ backgroundColor: settings.accentColor }}
              className="inline-flex h-[34px] items-center gap-1.5 rounded-lg px-3.5 text-xs font-medium text-white whitespace-nowrap shrink-0"
            >
              <RefreshCw size={13} />
              <span>Đồng bộ ngay</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <label className="flex items-center justify-between rounded-lg bg-[#0B0D10] px-3 py-2 ring-1 ring-white/8 cursor-pointer">
            <span className="text-xs text-slate-300">Tự qua bài khi video lỗi</span>
            <input
              type="checkbox"
              checked={settings.autoSkipOnError}
              onChange={(e) =>
                onChangeSettings({
                  ...settings,
                  autoSkipOnError: e.target.checked,
                })
              }
              style={{ accentColor: settings.accentColor }}
            />
          </label>
          <label className="flex items-center justify-between rounded-lg bg-[#0B0D10] px-3 py-2 ring-1 ring-white/8 cursor-pointer">
            <span className="text-xs text-slate-300">Giữ màn hình TV luôn sáng</span>
            <input
              type="checkbox"
              checked={settings.keepScreenOn}
              onChange={(e) =>
                onChangeSettings({ ...settings, keepScreenOn: e.target.checked })
              }
              style={{ accentColor: settings.accentColor }}
            />
          </label>
          <label className="flex items-center justify-between rounded-lg bg-[#0B0D10] px-3 py-2 ring-1 ring-white/8 cursor-pointer">
            <span className="text-xs text-slate-300">Mặc định bật giọng ca sĩ</span>
            <input
              type="checkbox"
              checked={settings.defaultVocalOn}
              onChange={(e) =>
                onChangeSettings({ ...settings, defaultVocalOn: e.target.checked })
              }
              style={{ accentColor: settings.accentColor }}
            />
          </label>
          <label className="flex items-center justify-between rounded-lg bg-[#0B0D10] px-3 py-2 ring-1 ring-white/8 cursor-pointer">
            <span className="text-xs text-slate-300">Hiện nguồn Server/YouTube</span>
            <input
              type="checkbox"
              checked={settings.showSourceBadgeOnSongs}
              onChange={(e) =>
                onChangeSettings({
                  ...settings,
                  showSourceBadgeOnSongs: e.target.checked,
                })
              }
              style={{ accentColor: settings.accentColor }}
            />
          </label>
        </div>
      </section>

      {/* Section 3: AndroidManifest Snippet & Backup */}
      <section className="flex flex-col gap-3 rounded-xl bg-[#13161B] p-4 ring-1 ring-white/8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-sm font-semibold text-white">
              03. Đoạn cấu hình Android TV & Sao lưu
            </h3>
            <p className="text-xs text-slate-400">
              Dán vào <span className="font-mono text-slate-300">AndroidManifest.xml</span> hoặc nhập lại file JSON đã xuất.
            </p>
          </div>
          <button
            type="button"
            onClick={handleCopyManifest}
            className="inline-flex items-center gap-1.5 rounded-md bg-white/10 px-3 py-1.5 text-xs text-white hover:bg-white/15 whitespace-nowrap shrink-0"
          >
            {copiedManifest ? <Check size={13} /> : <Copy size={13} />}
            <span>{copiedManifest ? 'Đã sao chép' : 'Sao chép XML'}</span>
          </button>
        </div>

        <pre className="overflow-x-auto rounded-lg bg-[#0B0D10] p-3 font-mono text-[11px] leading-relaxed text-slate-300 ring-1 ring-white/8">
          {manifestSnippet}
        </pre>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/8 pt-3">
          <div>
            <input
              ref={importJsonRef}
              type="file"
              accept="application/json"
              className="hidden"
              onChange={handleImportJson}
            />
            <button
              type="button"
              onClick={() => importJsonRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-md bg-white/10 px-3 py-1.5 text-xs text-white hover:bg-white/15 whitespace-nowrap shrink-0"
            >
              <Upload size={13} />
              <span>Nhập file JSON cấu hình</span>
            </button>
          </div>

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs text-rose-400 hover:bg-rose-500/10 whitespace-nowrap shrink-0"
            >
              <RotateCcw size={13} />
              <span>Đặt lại toàn bộ mặc định</span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-300">Chắc chắn đặt lại?</span>
              <button
                type="button"
                onClick={() => {
                  onResetAll();
                  setConfirmReset(false);
                }}
                className="rounded-md bg-rose-600 px-3 py-1 text-xs font-medium text-white hover:bg-rose-500"
              >
                Đồng ý
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="rounded-md bg-white/10 px-2.5 py-1 text-xs text-slate-200 hover:bg-white/15"
              >
                Hủy
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Section 4: Media3 ExoPlayer Packaging Blueprint */}
      <section className="flex flex-col gap-3 rounded-xl bg-[#13161B] p-4 ring-1 ring-white/8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-sm font-semibold text-white">
              04. Phương án trình phát sạch khi đóng gói (Media3 ExoPlayer)
            </h3>
            <p className="text-xs text-slate-400">
              Phát chính từ Server (MP4/HLS tách kênh Beat T1 / Lời T2), không logo, không phụ đề tự động; dùng yt-dlp trên Server làm nguồn phụ tách luồng YouTube.
            </p>
          </div>
          <button
            type="button"
            onClick={handleCopyExo}
            className="inline-flex items-center gap-1.5 rounded-md bg-white/10 px-3 py-1.5 text-xs text-white hover:bg-white/15 whitespace-nowrap shrink-0"
          >
            {copiedExo ? <Check size={13} /> : <Copy size={13} />}
            <span>{copiedExo ? 'Đã sao chép' : 'Sao chép mã'}</span>
          </button>
        </div>

        <div className="inline-flex w-fit items-center gap-1 rounded-lg bg-[#0B0D10] p-1 ring-1 ring-white/8">
          {(
            [
              { id: 'kotlin', label: 'KaraokePlayerManager.kt' },
              { id: 'gradle', label: 'build.gradle.kts' },
              { id: 'resolver', label: 'Server tách link YouTube' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setExoTab(t.id)}
              style={
                exoTab === t.id
                  ? { backgroundColor: settings.accentColor, color: '#FFFFFF' }
                  : undefined
              }
              className={`rounded-md px-2.5 py-1 text-[11px] font-medium whitespace-nowrap ${
                exoTab === t.id ? '' : 'text-slate-400 hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <pre className="overflow-x-auto max-h-[320px] rounded-lg bg-[#0B0D10] p-3 font-mono text-[11px] leading-relaxed text-slate-300 ring-1 ring-white/8">
          {activeExoSnippet}
        </pre>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px] text-slate-300">
          <div className="rounded-lg bg-[#0B0D10] p-2.5 ring-1 ring-white/6">
            <div className="font-semibold text-white mb-0.5">1. Nguồn Server chính</div>
            <div className="text-slate-400">Mã hóa MP4/MKV/HLS gồm 2 audio track (Track 1: Beat, Track 2: Lời) để chuyển tức thì.</div>
          </div>
          <div className="rounded-lg bg-[#0B0D10] p-2.5 ring-1 ring-white/6">
            <div className="font-semibold text-white mb-0.5">2. Nguồn YouTube phụ</div>
            <div className="text-slate-400">App gọi <span className="font-mono text-slate-200">/api/yt-stream?id=...</span> để lấy link video trực tiếp rồi đưa vào ExoPlayer.</div>
          </div>
          <div className="rounded-lg bg-[#0B0D10] p-2.5 ring-1 ring-white/6">
            <div className="font-semibold text-white mb-0.5">3. Phát sạch 100%</div>
            <div className="text-slate-400">Tắt sẵn CC (<span className="font-mono text-slate-200">TRACK_TYPE_TEXT</span>), không dính logo, quảng cáo hay thanh Video khác.</div>
          </div>
        </div>
      </section>
    </div>
  );
}
