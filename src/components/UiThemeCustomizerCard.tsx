import { Palette, RotateCcw, Settings, Star } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  DEFAULT_UI_THEME_CONFIG,
  loadUiThemeConfig,
  saveUiThemeConfig,
  UI_THEME_EVENT_NAME,
  UI_THEME_PRESETS,
  type UiBorderStyle,
  type UiElementId,
  type UiElementThemeConfig,
  type ElementStyleOverride,
} from '../utils/uiThemeStore';
import { InteractiveUiThemeView } from './InteractiveUiThemeView';

interface UiThemeCustomizerCardProps {
  accentColor: string;
  compact?: boolean;
}

const BORDER_STYLES: { id: UiBorderStyle; label: string }[] = [
  { id: 'none', label: 'Không viền' },
  { id: 'solid', label: 'Liền' },
  { id: 'dashed', label: 'Đứt nét' },
  { id: 'double', label: 'Đôi' },
  { id: 'glow', label: 'Phát sáng' },
];

const QUICK_COLORS = [
  '#FFFFFF',
  '#FBBF24',
  '#F97316',
  '#EF4444',
  '#EC4899',
  '#A855F7',
  '#38BDF8',
  '#10B981',
  '#1E2430',
  '#0D1015',
];

function ColorRow({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (hex: string) => void;
}) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between text-[11px] text-slate-300">
        <span>{label}</span>
        <span className="font-mono text-[10px] text-slate-400">{value.toUpperCase()}</span>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <input
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-label={label}
          className="h-6 w-8 cursor-pointer rounded border border-white/20 bg-transparent p-0"
        />
        {QUICK_COLORS.map((hex) => (
          <button
            key={`${label}-${hex}`}
            type="button"
            data-theme-swatch="true"
            onClick={() => onChange(hex)}
            style={{ backgroundColor: hex }}
            title={hex}
            className={`h-5 w-5 rounded ring-1 transition ${
              value.toLowerCase() === hex.toLowerCase()
                ? 'ring-2 ring-white scale-110'
                : 'ring-white/25 hover:scale-105'
            }`}
          />
        ))}
      </div>
    </div>
  );
}

export function UiThemeCustomizerCard({
  accentColor,
  compact = false,
}: UiThemeCustomizerCardProps) {
  const [theme, setTheme] = useState<UiElementThemeConfig>(() => loadUiThemeConfig());

  useEffect(() => {
    const sync = (ev: Event) => {
      const detail = (ev as CustomEvent<UiElementThemeConfig>).detail;
      if (detail) setTheme(detail);
    };
    window.addEventListener(UI_THEME_EVENT_NAME, sync);
    return () => window.removeEventListener(UI_THEME_EVENT_NAME, sync);
  }, []);

  const update = (patch: Partial<UiElementThemeConfig>) => {
    setTheme((prev) => saveUiThemeConfig({ ...prev, ...patch }));
  };

  const applyPreset = (presetConfig: Omit<UiElementThemeConfig, 'overrides'>) => {
    setTheme((prev) => saveUiThemeConfig({ ...presetConfig, overrides: prev.overrides }));
  };

  const handleUpdateOverride = (id: UiElementId, patch: ElementStyleOverride) => {
    setTheme((prev) =>
      saveUiThemeConfig({
        ...prev,
        overrides: {
          ...prev.overrides,
          [id]: { ...(prev.overrides?.[id] ?? {}), ...patch },
        },
      })
    );
  };

  const handleApplyToGroup = (ids: UiElementId[], style: ElementStyleOverride) => {
    setTheme((prev) => {
      const nextOv = { ...prev.overrides };
      for (const id of ids) {
        nextOv[id] = { ...style };
      }
      return saveUiThemeConfig({ ...prev, overrides: nextOv });
    });
  };

  const handleResetElement = (id: UiElementId) => {
    setTheme((prev) => {
      const nextOv = { ...prev.overrides };
      delete nextOv[id];
      return saveUiThemeConfig({ ...prev, overrides: nextOv });
    });
  };

  const reset = () => {
    setTheme(saveUiThemeConfig({ ...DEFAULT_UI_THEME_CONFIG, overrides: {} }));
  };

  const btnBorderCss =
    theme.buttonBorderStyle === 'none' || theme.buttonBorderWidth === 0
      ? 'none'
      : `${theme.buttonBorderWidth}px ${
          theme.buttonBorderStyle === 'glow' ? 'solid' : theme.buttonBorderStyle
        } ${theme.buttonBorderColor}`;
  const setBorderCss =
    theme.settingsBorderStyle === 'none' || theme.settingsBorderWidth === 0
      ? 'none'
      : `${theme.settingsBorderWidth}px ${
          theme.settingsBorderStyle === 'glow' ? 'solid' : theme.settingsBorderStyle
        } ${theme.settingsBorderColor}`;

  return (
    <div
      data-theme-ignore="true"
      className={`rounded-xl bg-[#0B0D10] ring-1 ring-white/12 ${
        compact ? 'p-3 space-y-3' : 'p-4 space-y-4'
      }`}
    >
      {/* Header + Master Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Palette size={15} style={{ color: accentColor }} className="shrink-0" />
          <div className="min-w-0">
            <div className="text-xs font-bold text-white">
              Tùy chỉnh Màu &amp; Viền toàn ứng dụng
            </div>
            <div className="text-[10px] text-slate-400">
              Áp dụng ngay cho tất cả nút bấm, icon và mục Cài đặt.
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            data-theme-ignore="true"
            onClick={() => update({ enabled: !theme.enabled })}
            style={theme.enabled ? { backgroundColor: accentColor } : undefined}
            className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
              theme.enabled
                ? 'text-white'
                : 'bg-white/10 text-slate-300 hover:bg-white/18'
            }`}
          >
            {theme.enabled ? 'Đang bật' : 'Bật tùy chỉnh'}
          </button>
          <button
            type="button"
            data-theme-ignore="true"
            onClick={reset}
            className="inline-flex items-center gap-1 rounded-lg bg-white/8 px-2 py-1 text-[11px] font-medium text-slate-300 hover:bg-white/15 hover:text-white transition"
          >
            <RotateCcw size={11} />
            <span>Mặc định</span>
          </button>
        </div>
      </div>

      {/* Interactive 16:9 Live View (select & edit every single detail) */}
      <InteractiveUiThemeView
        theme={theme}
        accentColor={accentColor}
        onUpdateOverride={handleUpdateOverride}
        onApplyToGroup={handleApplyToGroup}
        onResetElement={handleResetElement}
      />

      {/* Live preview strip */}
      <div className="flex flex-wrap items-center gap-2.5 rounded-lg bg-[#13161B] p-2.5 ring-1 ring-white/8">
        <span className="text-[10px] font-medium text-slate-400 shrink-0">Xem trước:</span>
        <span
          className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] font-semibold"
          style={{
            backgroundColor: theme.buttonColor,
            color: theme.buttonTextColor,
            border: btnBorderCss,
            boxShadow:
              theme.buttonBorderStyle === 'glow' && theme.buttonBorderWidth > 0
                ? `0 0 ${6 + theme.buttonBorderWidth * 2}px ${theme.buttonBorderColor}99`
                : undefined,
          }}
        >
          <Star size={12} style={{ color: theme.iconColor }} />
          Nút bấm mẫu
        </span>
        <span
          className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] font-semibold"
          style={{
            backgroundColor: theme.settingsBgColor,
            color: theme.settingsTextColor,
            border: setBorderCss,
            boxShadow:
              theme.settingsBorderStyle === 'glow' && theme.settingsBorderWidth > 0
                ? `0 0 ${6 + theme.settingsBorderWidth * 2}px ${theme.settingsBorderColor}88`
                : undefined,
          }}
        >
          <Settings size={12} style={{ color: theme.iconColor }} />
          Mục Cài đặt mẫu
        </span>
      </div>

      {/* Quick Presets */}
      <div className="space-y-1.5">
        <div className="text-[11px] font-semibold text-slate-300">Phối màu nhanh (1 chạm)</div>
        <div className="flex flex-wrap gap-1.5">
          {UI_THEME_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              data-theme-ignore="true"
              onClick={() => applyPreset(preset.config)}
              style={{
                backgroundColor: preset.config.buttonColor,
                color: preset.config.buttonTextColor,
                border: `1.5px solid ${preset.config.buttonBorderColor}`,
              }}
              className="rounded-lg px-2.5 py-1 text-[11px] font-semibold hover:brightness-115 transition"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      {/* 3 Detail Groups */}
      <div className={`grid gap-3 ${compact ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-2'}`}>
        {/* Group 1: Buttons */}
        <div className="space-y-2.5 rounded-lg bg-[#13161B] p-3 ring-1 ring-white/8">
          <div className="text-[11px] font-bold text-white">1. Nút bấm (Button)</div>
          <ColorRow
            label="Màu nền nút"
            value={theme.buttonColor}
            onChange={(buttonColor) => update({ buttonColor, enabled: true })}
          />
          <ColorRow
            label="Màu chữ nút"
            value={theme.buttonTextColor}
            onChange={(buttonTextColor) => update({ buttonTextColor, enabled: true })}
          />
          <ColorRow
            label="Màu viền nút"
            value={theme.buttonBorderColor}
            onChange={(buttonBorderColor) => update({ buttonBorderColor, enabled: true })}
          />
          <div className="flex flex-wrap items-center gap-1.5">
            {BORDER_STYLES.map((st) => (
              <button
                key={`btn-${st.id}`}
                type="button"
                data-theme-ignore="true"
                onClick={() => update({ buttonBorderStyle: st.id, enabled: true })}
                style={
                  theme.buttonBorderStyle === st.id
                    ? { backgroundColor: accentColor, color: '#FFFFFF' }
                    : undefined
                }
                className={`rounded-md px-2 py-1 text-[10px] font-semibold transition ${
                  theme.buttonBorderStyle === st.id
                    ? ''
                    : 'bg-white/8 text-slate-300 hover:bg-white/15'
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2 text-[11px] text-slate-300">
            <span className="shrink-0">Độ dày viền:</span>
            <input
              type="range"
              min={0}
              max={4}
              step={1}
              value={theme.buttonBorderWidth}
              onChange={(e) =>
                update({ buttonBorderWidth: Number(e.target.value), enabled: true })
              }
              className="flex-1 accent-amber-400"
            />
            <span className="font-mono text-[10px] text-amber-300 w-7 text-right">
              {theme.buttonBorderWidth}px
            </span>
          </div>
        </div>

        {/* Group 2: Settings Items */}
        <div className="space-y-2.5 rounded-lg bg-[#13161B] p-3 ring-1 ring-white/8">
          <div className="text-[11px] font-bold text-white">2. Mục Cài đặt</div>
          <ColorRow
            label="Màu nền mục Cài đặt"
            value={theme.settingsBgColor}
            onChange={(settingsBgColor) => update({ settingsBgColor, enabled: true })}
          />
          <ColorRow
            label="Màu chữ mục Cài đặt"
            value={theme.settingsTextColor}
            onChange={(settingsTextColor) => update({ settingsTextColor, enabled: true })}
          />
          <ColorRow
            label="Màu viền mục Cài đặt"
            value={theme.settingsBorderColor}
            onChange={(settingsBorderColor) => update({ settingsBorderColor, enabled: true })}
          />
          <div className="flex flex-wrap items-center gap-1.5">
            {BORDER_STYLES.map((st) => (
              <button
                key={`set-${st.id}`}
                type="button"
                data-theme-ignore="true"
                onClick={() => update({ settingsBorderStyle: st.id, enabled: true })}
                style={
                  theme.settingsBorderStyle === st.id
                    ? { backgroundColor: accentColor, color: '#FFFFFF' }
                    : undefined
                }
                className={`rounded-md px-2 py-1 text-[10px] font-semibold transition ${
                  theme.settingsBorderStyle === st.id
                    ? ''
                    : 'bg-white/8 text-slate-300 hover:bg-white/15'
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2 text-[11px] text-slate-300">
            <span className="shrink-0">Độ dày viền:</span>
            <input
              type="range"
              min={0}
              max={4}
              step={1}
              value={theme.settingsBorderWidth}
              onChange={(e) =>
                update({ settingsBorderWidth: Number(e.target.value), enabled: true })
              }
              className="flex-1 accent-amber-400"
            />
            <span className="font-mono text-[10px] text-amber-300 w-7 text-right">
              {theme.settingsBorderWidth}px
            </span>
          </div>
        </div>
      </div>

      {/* Group 3: Global Icons */}
      <div className="space-y-2 rounded-lg bg-[#13161B] p-3 ring-1 ring-white/8">
        <div className="text-[11px] font-bold text-white">3. Biểu tượng (Icon toàn ứng dụng)</div>
        <ColorRow
          label="Màu tất cả Icon"
          value={theme.iconColor}
          onChange={(iconColor) => update({ iconColor, enabled: true })}
        />
      </div>
    </div>
  );
}
