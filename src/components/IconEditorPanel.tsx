import {
  ArrowDown,
  ArrowUp,
  Download,
  Eye,
  EyeOff,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import { useRef, useState, type ChangeEvent } from 'react';
import {
  GLYPH_OPTIONS,
  ICON_BG_PRESETS,
  TILE_COLOR_PRESETS,
  WALLPAPER_PRESETS,
} from '../data/defaults';
import type {
  AppIconConfig,
  HomeTileConfig,
  IconGlyphKey,
  TileAction,
} from '../types';
import { exportLauncherIconPng, exportLeanbackBannerPng } from '../utils/exportAssets';
import { LeanbackBanner, SquareAppIcon } from './AppIconPreview';
import { IconGlyph } from './IconGlyph';
import { UiThemeCustomizerCard } from './UiThemeCustomizerCard';

interface IconEditorPanelProps {
  appIcon: AppIconConfig;
  tiles: HomeTileConfig[];
  accentColor: string;
  onChangeAppIcon: (next: AppIconConfig) => void;
  onChangeTiles: (next: HomeTileConfig[]) => void;
  onResetIcons: () => void;
  onNotify: (message: string) => void;
}

const ACTION_LABELS: { value: TileAction; label: string }[] = [
  { value: 'OPEN_SERVER', label: 'Mở Kho Server' },
  { value: 'OPEN_YOUTUBE', label: 'Mở YouTube' },
  { value: 'OPEN_LATEST', label: 'Mở Mới cập nhật' },
  { value: 'OPEN_QR', label: 'Hiện mã QR' },
  { value: 'OPEN_QUEUE', label: 'Mở Hàng đợi' },
  { value: 'OPEN_HOT', label: 'Mở Top bài hát' },
  { value: 'OPEN_SINGERS', label: 'Mở Ca sĩ' },
  { value: 'OPEN_SETTINGS', label: 'Mở Thiết lập' },
];

export function IconEditorPanel({
  appIcon,
  tiles,
  accentColor,
  onChangeAppIcon,
  onChangeTiles,
  onResetIcons,
  onNotify,
}: IconEditorPanelProps) {
  const [section, setSection] = useState<'app' | 'tiles' | 'theme'>('app');
  const [selectedTileId, setSelectedTileId] = useState<string>(tiles[0]?.id ?? '');
  const [exporting, setExporting] = useState(false);

  const iconFileRef = useRef<HTMLInputElement>(null);
  const bannerFileRef = useRef<HTMLInputElement>(null);
  const tileFileRef = useRef<HTMLInputElement>(null);

  const selectedTile = tiles.find((t) => t.id === selectedTileId) ?? tiles[0];

  const handleImageFile = (
    e: ChangeEvent<HTMLInputElement>,
    onLoad: (dataUrl: string) => void
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      onNotify('Ảnh quá lớn (tối đa 2MB). Hãy chọn ảnh PNG/JPG/SVG nhỏ hơn.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onLoad(reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const updateSelectedTile = (patch: Partial<HomeTileConfig>) => {
    if (!selectedTile) return;
    onChangeTiles(
      tiles.map((t) => (t.id === selectedTile.id ? { ...t, ...patch } : t))
    );
  };

  const moveTile = (id: string, dir: -1 | 1) => {
    const idx = tiles.findIndex((t) => t.id === id);
    const target = idx + dir;
    if (idx < 0 || target < 0 || target >= tiles.length) return;
    const copy = [...tiles];
    const [item] = copy.splice(idx, 1);
    copy.splice(target, 0, item);
    onChangeTiles(copy);
  };

  const addCustomTile = () => {
    const newId = `tile-custom-${Date.now()}`;
    const next: HomeTileConfig = {
      id: newId,
      label: 'Mục mới',
      subtitle: 'Lối tắt tùy chỉnh',
      glyph: 'star',
      customImageUrl: null,
      bgColor: '#1E242D',
      iconColor: accentColor,
      visible: true,
      action: 'OPEN_SERVER',
    };
    onChangeTiles([...tiles, next]);
    setSelectedTileId(newId);
    onNotify('Đã thêm ô lối tắt mới trên màn hình TV.');
  };

  const removeTile = (id: string) => {
    if (tiles.length <= 2) {
      onNotify('Cần giữ lại tối thiểu 2 lối tắt trên màn hình TV.');
      return;
    }
    const filtered = tiles.filter((t) => t.id !== id);
    onChangeTiles(filtered);
    setSelectedTileId(filtered[0]?.id ?? '');
  };

  const handleExportIcon = async () => {
    setExporting(true);
    try {
      await exportLauncherIconPng(appIcon);
      onNotify('Đã tải xuống ic_launcher_karaoke_512.png.');
    } catch {
      onNotify('Không thể xuất file ảnh icon. Hãy kiểm tra lại ảnh tải lên.');
    } finally {
      setExporting(false);
    }
  };

  const handleExportBanner = async () => {
    setExporting(true);
    try {
      await exportLeanbackBannerPng(appIcon);
      onNotify('Đã tải xuống tv_banner_320x180_2x.png (chuẩn Android TV).');
    } catch {
      onNotify('Không thể xuất file banner. Hãy thử chọn ảnh nền khác.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
        <div className="inline-flex items-center gap-1 rounded-lg bg-[#13161B] p-1 ring-1 ring-white/8">
          <button
            type="button"
            onClick={() => setSection('app')}
            style={
              section === 'app'
                ? { backgroundColor: accentColor, color: '#FFFFFF' }
                : undefined
            }
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              section === 'app' ? '' : 'text-slate-400 hover:text-white'
            }`}
          >
            Icon & Banner Ứng dụng
          </button>
          <button
            type="button"
            onClick={() => setSection('tiles')}
            style={
              section === 'tiles'
                ? { backgroundColor: accentColor, color: '#FFFFFF' }
                : undefined
            }
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              section === 'tiles' ? '' : 'text-slate-400 hover:text-white'
            }`}
          >
            Icon màn hình chính ({tiles.length})
          </button>
          <button
            type="button"
            onClick={() => setSection('theme')}
            style={
              section === 'theme'
                ? { backgroundColor: accentColor, color: '#FFFFFF' }
                : undefined
            }
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              section === 'theme' ? '' : 'text-slate-400 hover:text-white'
            }`}
          >
            Màu &amp; Viền toàn ứng dụng
          </button>
        </div>

        <button
          type="button"
          onClick={onResetIcons}
          className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs text-slate-400 hover:bg-white/5 hover:text-white whitespace-nowrap shrink-0"
        >
          <RotateCcw size={13} />
          <span>Khôi phục icon gốc</span>
        </button>
      </div>

      {/* APP LAUNCHER ICON & BANNER */}
      {section === 'app' && (
        <div className="flex flex-col gap-6">
          {/* Export preview card */}
          <div className="rounded-xl bg-[#13161B] p-4 ring-1 ring-white/8">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm font-semibold text-white">Xem trước & Tải tài nguyên PNG</div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={exporting}
                  onClick={handleExportIcon}
                  className="inline-flex items-center gap-1.5 rounded-md bg-white/10 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/15 whitespace-nowrap shrink-0 disabled:opacity-50"
                >
                  <Download size={13} />
                  <span>Icon 512px</span>
                </button>
                <button
                  type="button"
                  disabled={exporting}
                  onClick={handleExportBanner}
                  style={{ backgroundColor: accentColor }}
                  className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium text-white hover:opacity-95 whitespace-nowrap shrink-0 disabled:opacity-50"
                >
                  <Download size={13} />
                  <span>Banner TV</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-[auto_1fr] items-center gap-5">
              <div className="flex flex-col items-center gap-1.5">
                <SquareAppIcon config={appIcon} size={88} />
                <span className="font-mono text-[11px] text-slate-400">512×512</span>
              </div>
              <div className="flex flex-col gap-1.5 min-w-0">
                <LeanbackBanner config={appIcon} focused accentColor={accentColor} className="max-w-[320px]" />
                <span className="font-mono text-[11px] text-slate-400">
                  Leanback TV Banner · 320×180 (xuất 2x: 640×360)
                </span>
              </div>
            </div>
          </div>

          {/* Text & Branding */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-slate-300">Tên ứng dụng</span>
              <input
                type="text"
                value={appIcon.appName}
                onChange={(e) => onChangeAppIcon({ ...appIcon, appName: e.target.value })}
                className="rounded-lg bg-[#13161B] px-3 py-2 text-sm text-white ring-1 ring-white/10 focus:outline-none focus:ring-amber-500"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-slate-300">Phụ đề màn hình chính</span>
              <input
                type="text"
                value={appIcon.tagline}
                onChange={(e) => onChangeAppIcon({ ...appIcon, tagline: e.target.value })}
                className="rounded-lg bg-[#13161B] px-3 py-2 text-sm text-white ring-1 ring-white/10 focus:outline-none focus:ring-amber-500"
              />
            </label>
            <label className="flex flex-col gap-1.5 sm:col-span-2">
              <span className="text-xs font-medium text-slate-300">Phụ đề trên Banner TV</span>
              <input
                type="text"
                value={appIcon.bannerSubtitle}
                onChange={(e) => onChangeAppIcon({ ...appIcon, bannerSubtitle: e.target.value })}
                className="rounded-lg bg-[#13161B] px-3 py-2 text-sm text-white ring-1 ring-white/10 focus:outline-none focus:ring-amber-500"
              />
            </label>
          </div>

          {/* Glyph or Custom Image upload */}
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-300">Biểu tượng icon</span>
              <div className="flex items-center gap-2">
                <input
                  ref={iconFileRef}
                  type="file"
                  accept="image/png,image/jpeg,image/svg+xml,image/webp"
                  className="hidden"
                  onChange={(e) =>
                    handleImageFile(e, (url) => {
                      onChangeAppIcon({ ...appIcon, customImageUrl: url });
                      onNotify('Đã tải ảnh icon tùy chỉnh.');
                    })
                  }
                />
                <button
                  type="button"
                  onClick={() => iconFileRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#13161B] px-3 py-1.5 text-xs font-medium text-slate-200 ring-1 ring-white/10 hover:bg-white/10 whitespace-nowrap shrink-0"
                >
                  <Upload size={13} />
                  <span>Tải ảnh riêng</span>
                </button>
                {appIcon.customImageUrl && (
                  <button
                    type="button"
                    onClick={() => onChangeAppIcon({ ...appIcon, customImageUrl: null })}
                    className="rounded-md px-2.5 py-1.5 text-xs text-rose-400 hover:bg-rose-500/10 whitespace-nowrap shrink-0"
                  >
                    Dùng icon mẫu
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-6 sm:grid-cols-8 gap-2">
              {GLYPH_OPTIONS.map((item) => {
                const active = !appIcon.customImageUrl && appIcon.glyph === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    title={item.label}
                    onClick={() =>
                      onChangeAppIcon({
                        ...appIcon,
                        glyph: item.key,
                        customImageUrl: null,
                      })
                    }
                    style={
                      active
                        ? { boxShadow: `0 0 0 2px ${accentColor}`, backgroundColor: '#1E242D' }
                        : undefined
                    }
                    className={`flex h-10 items-center justify-center rounded-lg bg-[#13161B] ring-1 ring-white/8 transition hover:bg-white/10 ${
                      active ? 'text-white' : 'text-slate-300'
                    }`}
                  >
                    <IconGlyph glyph={item.key} size={18} color={active ? '#FFFFFF' : '#CBD5E1'} />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Colors & Geometry */}
          <div className="flex flex-col gap-4 border-t border-white/10 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-300">Màu nền icon (Mẫu sẵn)</span>
              <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={appIcon.useGradient}
                  onChange={(e) =>
                    onChangeAppIcon({ ...appIcon, useGradient: e.target.checked })
                  }
                  className="accent-amber-500"
                />
                <span>Dùng chuyển sắc (gradient)</span>
              </label>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {ICON_BG_PRESETS.map((preset) => (
                <button
                  key={preset.name}
                  type="button"
                  onClick={() =>
                    onChangeAppIcon({
                      ...appIcon,
                      bgStart: preset.start,
                      bgEnd: preset.end,
                    })
                  }
                  className="flex items-center gap-2 rounded-lg bg-[#13161B] p-1.5 ring-1 ring-white/10 hover:ring-white/25"
                  title={preset.name}
                >
                  <span
                    className="h-6 w-6 rounded-md shrink-0"
                    style={{
                      background: `linear-gradient(135deg, ${preset.start}, ${preset.end})`,
                    }}
                  />
                  <span className="truncate text-[11px] text-slate-300">{preset.name}</span>
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <label className="flex items-center justify-between rounded-lg bg-[#13161B] px-3 py-2 ring-1 ring-white/10">
                <span className="text-xs text-slate-300">Màu nền chính</span>
                <input
                  type="color"
                  value={appIcon.bgStart}
                  onChange={(e) => onChangeAppIcon({ ...appIcon, bgStart: e.target.value })}
                  className="h-6 w-8 cursor-pointer rounded border-0 bg-transparent"
                />
              </label>
              <label className="flex items-center justify-between rounded-lg bg-[#13161B] px-3 py-2 ring-1 ring-white/10">
                <span className="text-xs text-slate-300">Màu nền phụ</span>
                <input
                  type="color"
                  value={appIcon.bgEnd}
                  onChange={(e) => onChangeAppIcon({ ...appIcon, bgEnd: e.target.value })}
                  className="h-6 w-8 cursor-pointer rounded border-0 bg-transparent"
                />
              </label>
              <label className="flex items-center justify-between rounded-lg bg-[#13161B] px-3 py-2 ring-1 ring-white/10">
                <span className="text-xs text-slate-300">Màu biểu tượng</span>
                <input
                  type="color"
                  value={appIcon.iconColor}
                  onChange={(e) => onChangeAppIcon({ ...appIcon, iconColor: e.target.value })}
                  className="h-6 w-8 cursor-pointer rounded border-0 bg-transparent"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="flex flex-col gap-1.5">
                <div className="flex justify-between text-xs text-slate-300">
                  <span>Bo góc icon</span>
                  <span className="font-mono tabular-nums">{appIcon.borderRadius}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={50}
                  value={appIcon.borderRadius}
                  onChange={(e) =>
                    onChangeAppIcon({ ...appIcon, borderRadius: Number(e.target.value) })
                  }
                  style={{ accentColor }}
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <div className="flex justify-between text-xs text-slate-300">
                  <span>Kích thước biểu tượng</span>
                  <span className="font-mono tabular-nums">{appIcon.iconScale}%</span>
                </div>
                <input
                  type="range"
                  min={35}
                  max={90}
                  value={appIcon.iconScale}
                  onChange={(e) =>
                    onChangeAppIcon({ ...appIcon, iconScale: Number(e.target.value) })
                  }
                  style={{ accentColor }}
                />
              </label>
            </div>
          </div>

          {/* Banner background image */}
          <div className="flex flex-col gap-3 border-t border-white/10 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-300">Ảnh nền Banner TV</span>
              <div className="flex items-center gap-3">
                <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={appIcon.showTextOnBanner}
                    onChange={(e) =>
                      onChangeAppIcon({ ...appIcon, showTextOnBanner: e.target.checked })
                    }
                    className="accent-amber-500"
                  />
                  <span>Hiện tên trên Banner</span>
                </label>
                <input
                  ref={bannerFileRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) =>
                    handleImageFile(e, (url) => {
                      onChangeAppIcon({ ...appIcon, bannerBgImage: url });
                      onNotify('Đã cập nhật ảnh nền Banner.');
                    })
                  }
                />
                <button
                  type="button"
                  onClick={() => bannerFileRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#13161B] px-3 py-1.5 text-xs text-slate-200 ring-1 ring-white/10 hover:bg-white/10 whitespace-nowrap shrink-0"
                >
                  <Upload size={13} />
                  <span>Tải ảnh nền</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
              {WALLPAPER_PRESETS.map((wp) => {
                const active = appIcon.bannerBgImage === wp.url;
                return (
                  <button
                    key={wp.id}
                    type="button"
                    onClick={() => onChangeAppIcon({ ...appIcon, bannerBgImage: wp.url })}
                    style={
                      active ? { boxShadow: `0 0 0 2px ${accentColor}` } : undefined
                    }
                    className="group relative aspect-video overflow-hidden rounded-lg bg-[#0B0D10] ring-1 ring-white/10"
                    title={wp.name}
                  >
                    {wp.url && (
                      <img
                        src={wp.url}
                        alt={wp.name}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover opacity-80 group-hover:opacity-100"
                      />
                    )}
                    {!wp.url && (
                      <span className="flex h-full w-full items-center justify-center text-[10px] text-slate-400">
                        Không ảnh
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* HOME SHORTCUT TILES EDITOR */}
      {section === 'tiles' && (
        <div className="flex flex-col gap-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-slate-400">
              Chọn một ô để chỉnh sửa icon, tên, màu nền hoặc sắp xếp thứ tự.
            </span>
            <button
              type="button"
              onClick={addCustomTile}
              style={{ backgroundColor: accentColor }}
              className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium text-white whitespace-nowrap shrink-0"
            >
              <Plus size={13} />
              <span>Thêm lối tắt</span>
            </button>
          </div>

          {/* Tile list */}
          <div className="flex flex-col divide-y divide-white/8 rounded-xl bg-[#13161B] ring-1 ring-white/8 overflow-hidden">
            {tiles.map((tile, idx) => {
              const isSelected = tile.id === selectedTile?.id;
              return (
                <div
                  key={tile.id}
                  onClick={() => setSelectedTileId(tile.id)}
                  className={`flex items-center justify-between gap-3 px-3.5 py-2.5 cursor-pointer transition-colors ${
                    isSelected ? 'bg-white/8' : 'hover:bg-white/4'
                  } ${!tile.visible ? 'opacity-50' : ''}`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ring-1 ring-white/10"
                      style={{ backgroundColor: tile.bgColor }}
                    >
                      <IconGlyph
                        glyph={tile.glyph}
                        customImageUrl={tile.customImageUrl}
                        color={tile.iconColor}
                        size={18}
                        alt={tile.label}
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-white">
                        {tile.label}
                      </div>
                      <div className="truncate text-[11px] text-slate-400">
                        {tile.subtitle}
                      </div>
                    </div>
                  </div>

                  <div
                    className="flex items-center gap-1 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveTile(tile.id, -1)}
                      aria-label="Di chuyển lên"
                      className="rounded p-1.5 text-slate-400 hover:bg-white/10 hover:text-white disabled:opacity-25"
                    >
                      <ArrowUp size={13} />
                    </button>
                    <button
                      type="button"
                      disabled={idx === tiles.length - 1}
                      onClick={() => moveTile(tile.id, 1)}
                      aria-label="Di chuyển xuống"
                      className="rounded p-1.5 text-slate-400 hover:bg-white/10 hover:text-white disabled:opacity-25"
                    >
                      <ArrowDown size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onChangeTiles(
                          tiles.map((t) =>
                            t.id === tile.id ? { ...t, visible: !t.visible } : t
                          )
                        )
                      }
                      aria-label={tile.visible ? 'Ẩn ô này' : 'Hiện ô này'}
                      className="rounded p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
                    >
                      {tile.visible ? <Eye size={13} /> : <EyeOff size={13} />}
                    </button>
                    <button
                      type="button"
                      onClick={() => removeTile(tile.id)}
                      aria-label="Xóa ô"
                      className="rounded p-1.5 text-slate-400 hover:bg-rose-500/15 hover:text-rose-400"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Selected tile editor */}
          {selectedTile && (
            <div className="flex flex-col gap-4 rounded-xl bg-[#13161B] p-4 ring-1 ring-white/8">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-white">
                  Đang sửa: {selectedTile.label}
                </span>
                <input
                  ref={tileFileRef}
                  type="file"
                  accept="image/png,image/jpeg,image/svg+xml,image/webp"
                  className="hidden"
                  onChange={(e) =>
                    handleImageFile(e, (url) => {
                      updateSelectedTile({ customImageUrl: url });
                      onNotify(`Đã đổi ảnh icon cho ô "${selectedTile.label}".`);
                    })
                  }
                />
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => tileFileRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-md bg-white/10 px-2.5 py-1.5 text-xs text-white hover:bg-white/15 whitespace-nowrap shrink-0"
                  >
                    <Upload size={12} />
                    <span>Tải ảnh icon</span>
                  </button>
                  {selectedTile.customImageUrl && (
                    <button
                      type="button"
                      onClick={() => updateSelectedTile({ customImageUrl: null })}
                      className="rounded-md px-2 py-1 text-xs text-rose-400 hover:bg-rose-500/10"
                    >
                      Gỡ ảnh
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="text-xs text-slate-400">Tên nút</span>
                  <input
                    type="text"
                    value={selectedTile.label}
                    onChange={(e) => updateSelectedTile({ label: e.target.value })}
                    className="rounded-lg bg-[#0B0D10] px-3 py-2 text-sm text-white ring-1 ring-white/10 focus:outline-none focus:ring-amber-500"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-xs text-slate-400">Mô tả ngắn</span>
                  <input
                    type="text"
                    value={selectedTile.subtitle}
                    onChange={(e) => updateSelectedTile({ subtitle: e.target.value })}
                    className="rounded-lg bg-[#0B0D10] px-3 py-2 text-sm text-white ring-1 ring-white/10 focus:outline-none focus:ring-amber-500"
                  />
                </label>
                <label className="flex flex-col gap-1 sm:col-span-2">
                  <span className="text-xs text-slate-400">Hành động khi bấm OK</span>
                  <select
                    value={selectedTile.action}
                    onChange={(e) =>
                      updateSelectedTile({ action: e.target.value as TileAction })
                    }
                    className="rounded-lg bg-[#0B0D10] px-3 py-2 text-sm text-white ring-1 ring-white/10 focus:outline-none focus:ring-amber-500"
                  >
                    {ACTION_LABELS.map((act) => (
                      <option key={act.value} value={act.value}>
                        {act.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="flex flex-col gap-2">
                <span className="text-xs text-slate-400">Chọn biểu tượng</span>
                <div className="grid grid-cols-6 sm:grid-cols-8 gap-1.5">
                  {GLYPH_OPTIONS.map((g) => {
                    const active =
                      !selectedTile.customImageUrl && selectedTile.glyph === g.key;
                    return (
                      <button
                        key={g.key}
                        type="button"
                        title={g.label}
                        onClick={() =>
                          updateSelectedTile({
                            glyph: g.key as IconGlyphKey,
                            customImageUrl: null,
                          })
                        }
                        style={
                          active
                            ? { boxShadow: `0 0 0 2px ${accentColor}`, backgroundColor: '#1E242D' }
                            : undefined
                        }
                        className="flex h-9 items-center justify-center rounded-md bg-[#0B0D10] ring-1 ring-white/8 hover:bg-white/10"
                      >
                        <IconGlyph
                          glyph={g.key}
                          size={16}
                          color={active ? '#FFFFFF' : '#94A3B8'}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex flex-col gap-2">
                  <span className="text-xs text-slate-400">Màu nền ô</span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {TILE_COLOR_PRESETS.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        data-theme-swatch="true"
                        onClick={() => updateSelectedTile({ bgColor: hex })}
                        style={{ backgroundColor: hex }}
                        className={`h-7 w-7 rounded-md ring-1 ${
                          selectedTile.bgColor === hex
                            ? 'ring-2 ring-white'
                            : 'ring-white/15'
                        }`}
                        aria-label={`Màu nền ${hex}`}
                      />
                    ))}
                    <input
                      type="color"
                      value={selectedTile.bgColor}
                      onChange={(e) => updateSelectedTile({ bgColor: e.target.value })}
                      className="h-7 w-8 cursor-pointer rounded border-0 bg-transparent"
                    />
                  </div>
                </div>
                <label className="flex items-center justify-between rounded-lg bg-[#0B0D10] px-3 py-2 ring-1 ring-white/10 self-end">
                  <span className="text-xs text-slate-300">Màu icon</span>
                  <input
                    type="color"
                    value={selectedTile.iconColor}
                    onChange={(e) => updateSelectedTile({ iconColor: e.target.value })}
                    className="h-6 w-8 cursor-pointer rounded border-0 bg-transparent"
                  />
                </label>
              </div>
            </div>
          )}
        </div>
      )}

      {/* GLOBAL COLOR & BORDER THEME */}
      {section === 'theme' && (
        <UiThemeCustomizerCard accentColor={accentColor} />
      )}
    </div>
  );
}
