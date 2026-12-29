export type UiBorderStyle = 'none' | 'solid' | 'dashed' | 'double' | 'glow';

export type UiElementId =
  | 'search'
  | 'settingsBtn'
  | 'songCard'
  | 'tabKaraoke'
  | 'tabYoutube'
  | 'tabSoundcloud'
  | 'tabEffects'
  | 'ctrlPlay'
  | 'ctrlNext'
  | 'ctrlReplay'
  | 'ctrlVocal'
  | 'ctrlVolDown'
  | 'ctrlVolUp'
  | 'previewBox'
  | 'queueBox'
  | 'keyboard'
  | 'settingsItem';

export interface ElementStyleOverride {
  bg?: string;
  fg?: string;
  icon?: string;
  borderColor?: string;
  borderWidth?: number; // 0..4 px
  borderStyle?: UiBorderStyle;
}

export interface UiElementMeta {
  id: UiElementId;
  label: string;
  group: 'search' | 'catalog' | 'tabs' | 'controls' | 'panels' | 'settings';
  defaultBg: string;
  defaultFg: string;
  defaultIcon: string;
  defaultBorderColor: string;
  defaultBorderWidth: number;
  defaultBorderStyle: UiBorderStyle;
}

export const UI_ELEMENT_META: UiElementMeta[] = [
  { id: 'search', label: 'Ô tìm kiếm', group: 'search', defaultBg: '#090B0E', defaultFg: '#FFFFFF', defaultIcon: '#F59E0B', defaultBorderColor: '#F59E0B', defaultBorderWidth: 1, defaultBorderStyle: 'solid' },
  { id: 'settingsBtn', label: 'Nút Cài đặt', group: 'search', defaultBg: '#0B0D10', defaultFg: '#E2E8F0', defaultIcon: '#E2E8F0', defaultBorderColor: '#334155', defaultBorderWidth: 1, defaultBorderStyle: 'solid' },
  { id: 'songCard', label: 'Thẻ bài hát', group: 'catalog', defaultBg: '#13161B', defaultFg: '#FFFFFF', defaultIcon: '#FBBF24', defaultBorderColor: '#334155', defaultBorderWidth: 1, defaultBorderStyle: 'solid' },
  { id: 'tabKaraoke', label: 'Tab Karaoke', group: 'tabs', defaultBg: '#2A1F0E', defaultFg: '#FFFFFF', defaultIcon: '#F59E0B', defaultBorderColor: '#F59E0B', defaultBorderWidth: 1, defaultBorderStyle: 'solid' },
  { id: 'tabYoutube', label: 'Tab YouTube', group: 'tabs', defaultBg: '#2A1215', defaultFg: '#FFFFFF', defaultIcon: '#EF4444', defaultBorderColor: '#EF4444', defaultBorderWidth: 1, defaultBorderStyle: 'solid' },
  { id: 'tabSoundcloud', label: 'Tab SoundCloud', group: 'tabs', defaultBg: '#2A180D', defaultFg: '#FFFFFF', defaultIcon: '#F97316', defaultBorderColor: '#F97316', defaultBorderWidth: 1, defaultBorderStyle: 'solid' },
  { id: 'tabEffects', label: 'Tab Hiệu ứng', group: 'tabs', defaultBg: '#20132E', defaultFg: '#FFFFFF', defaultIcon: '#A855F7', defaultBorderColor: '#A855F7', defaultBorderWidth: 1, defaultBorderStyle: 'solid' },
  { id: 'ctrlPlay', label: 'Nút Phát / Tạm dừng', group: 'controls', defaultBg: '#D97706', defaultFg: '#FFFFFF', defaultIcon: '#FFFFFF', defaultBorderColor: '#F59E0B', defaultBorderWidth: 1, defaultBorderStyle: 'solid' },
  { id: 'ctrlNext', label: 'Nút Qua bài', group: 'controls', defaultBg: '#0B0D10', defaultFg: '#E2E8F0', defaultIcon: '#E2E8F0', defaultBorderColor: '#334155', defaultBorderWidth: 1, defaultBorderStyle: 'solid' },
  { id: 'ctrlReplay', label: 'Nút Hát lại', group: 'controls', defaultBg: '#0B0D10', defaultFg: '#E2E8F0', defaultIcon: '#E2E8F0', defaultBorderColor: '#334155', defaultBorderWidth: 1, defaultBorderStyle: 'solid' },
  { id: 'ctrlVocal', label: 'Nút Tách lời / Beat', group: 'controls', defaultBg: '#0B0D10', defaultFg: '#E2E8F0', defaultIcon: '#E2E8F0', defaultBorderColor: '#334155', defaultBorderWidth: 1, defaultBorderStyle: 'solid' },
  { id: 'ctrlVolDown', label: 'Nút Giảm âm', group: 'controls', defaultBg: '#0B0D10', defaultFg: '#E2E8F0', defaultIcon: '#E2E8F0', defaultBorderColor: '#334155', defaultBorderWidth: 1, defaultBorderStyle: 'solid' },
  { id: 'ctrlVolUp', label: 'Nút Tăng âm', group: 'controls', defaultBg: '#0B0D10', defaultFg: '#E2E8F0', defaultIcon: '#E2E8F0', defaultBorderColor: '#334155', defaultBorderWidth: 1, defaultBorderStyle: 'solid' },
  { id: 'previewBox', label: 'Khung Preview TV', group: 'panels', defaultBg: '#07080B', defaultFg: '#FFFFFF', defaultIcon: '#FFFFFF', defaultBorderColor: '#334155', defaultBorderWidth: 1, defaultBorderStyle: 'solid' },
  { id: 'queueBox', label: 'Khung Hàng đợi', group: 'panels', defaultBg: '#0B0D10', defaultFg: '#FFFFFF', defaultIcon: '#FBBF24', defaultBorderColor: '#334155', defaultBorderWidth: 1, defaultBorderStyle: 'solid' },
  { id: 'keyboard', label: 'Thanh Bàn phím ảo', group: 'panels', defaultBg: '#12151B', defaultFg: '#FFFFFF', defaultIcon: '#FBBF24', defaultBorderColor: '#334155', defaultBorderWidth: 1, defaultBorderStyle: 'solid' },
  { id: 'settingsItem', label: 'Mục menu Cài đặt', group: 'settings', defaultBg: '#141923', defaultFg: '#E2E8F0', defaultIcon: '#FBBF24', defaultBorderColor: '#334155', defaultBorderWidth: 1, defaultBorderStyle: 'solid' },
];

export interface UiElementThemeConfig {
  enabled: boolean;
  // Buttons across the app
  buttonColor: string;
  buttonTextColor: string;
  buttonBorderColor: string;
  buttonBorderWidth: number; // 0..4 px
  buttonBorderStyle: UiBorderStyle;
  // Icons across the app
  iconColor: string;
  // Settings menu items & cards
  settingsBgColor: string;
  settingsTextColor: string;
  settingsBorderColor: string;
  settingsBorderWidth: number; // 0..4 px
  settingsBorderStyle: UiBorderStyle;
  // Per-element custom overrides
  overrides: Partial<Record<UiElementId, ElementStyleOverride>>;
}

export const UI_THEME_STORAGE_KEY = 'kbox_ui_theme_v1';
export const UI_THEME_EVENT_NAME = 'kbox-ui-theme-changed';
const OVERRIDE_STYLE_TAG_ID = 'kbox-ui-element-overrides';

export const DEFAULT_UI_THEME_CONFIG: UiElementThemeConfig = {
  enabled: false,
  buttonColor: '#1E2430',
  buttonTextColor: '#FFFFFF',
  buttonBorderColor: '#F59E0B',
  buttonBorderWidth: 1,
  buttonBorderStyle: 'solid',
  iconColor: '#FBBF24',
  settingsBgColor: '#141923',
  settingsTextColor: '#F1F5F9',
  settingsBorderColor: '#38BDF8',
  settingsBorderWidth: 1,
  settingsBorderStyle: 'solid',
  overrides: {},
};

export interface UiThemePreset {
  id: string;
  label: string;
  config: Omit<UiElementThemeConfig, 'overrides'>;
}

export const UI_THEME_PRESETS: UiThemePreset[] = [
  {
    id: 'gold',
    label: 'Vàng Hoàng Kim',
    config: {
      enabled: true,
      buttonColor: '#1F1A10',
      buttonTextColor: '#FEF3C7',
      buttonBorderColor: '#F59E0B',
      buttonBorderWidth: 1,
      buttonBorderStyle: 'glow',
      iconColor: '#FBBF24',
      settingsBgColor: '#1A1610',
      settingsTextColor: '#FEF3C7',
      settingsBorderColor: '#D97706',
      settingsBorderWidth: 1,
      settingsBorderStyle: 'solid',
    },
  },
  {
    id: 'cyan',
    label: 'Neon Cyan',
    config: {
      enabled: true,
      buttonColor: '#0E1C26',
      buttonTextColor: '#E0F2FE',
      buttonBorderColor: '#22D3EE',
      buttonBorderWidth: 1,
      buttonBorderStyle: 'glow',
      iconColor: '#22D3EE',
      settingsBgColor: '#0C1822',
      settingsTextColor: '#E0F2FE',
      settingsBorderColor: '#06B6D4',
      settingsBorderWidth: 1,
      settingsBorderStyle: 'solid',
    },
  },
  {
    id: 'red',
    label: 'Đỏ Karaoke',
    config: {
      enabled: true,
      buttonColor: '#261114',
      buttonTextColor: '#FFE4E6',
      buttonBorderColor: '#EF4444',
      buttonBorderWidth: 2,
      buttonBorderStyle: 'solid',
      iconColor: '#F87171',
      settingsBgColor: '#1E0F12',
      settingsTextColor: '#FFE4E6',
      settingsBorderColor: '#DC2626',
      settingsBorderWidth: 1,
      settingsBorderStyle: 'double',
    },
  },
  {
    id: 'purple',
    label: 'Tím Sân Khấu',
    config: {
      enabled: true,
      buttonColor: '#1B1329',
      buttonTextColor: '#F3E8FF',
      buttonBorderColor: '#A855F7',
      buttonBorderWidth: 1,
      buttonBorderStyle: 'glow',
      iconColor: '#C084FC',
      settingsBgColor: '#160F22',
      settingsTextColor: '#F3E8FF',
      settingsBorderColor: '#9333EA',
      settingsBorderWidth: 1,
      settingsBorderStyle: 'dashed',
    },
  },
  {
    id: 'green',
    label: 'Xanh Ngọc',
    config: {
      enabled: true,
      buttonColor: '#0F221C',
      buttonTextColor: '#D1FAE5',
      buttonBorderColor: '#10B981',
      buttonBorderWidth: 1,
      buttonBorderStyle: 'solid',
      iconColor: '#34D399',
      settingsBgColor: '#0D1C17',
      settingsTextColor: '#D1FAE5',
      settingsBorderColor: '#059669',
      settingsBorderWidth: 1,
      settingsBorderStyle: 'solid',
    },
  },
];

const VALID_STYLES: UiBorderStyle[] = ['none', 'solid', 'dashed', 'double', 'glow'];

function validHex(raw: unknown, fallback: string): string {
  return typeof raw === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw) ? raw : fallback;
}

function maybeHex(raw: unknown): string | undefined {
  return typeof raw === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw) ? raw : undefined;
}

function clampWidth(raw: unknown, fallback: number): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(4, Math.round(n)));
}

function sanitizeOverrides(
  raw: unknown
): Partial<Record<UiElementId, ElementStyleOverride>> {
  if (!raw || typeof raw !== 'object') return {};
  const src = raw as Record<string, Record<string, unknown>>;
  const out: Partial<Record<UiElementId, ElementStyleOverride>> = {};
  for (const meta of UI_ELEMENT_META) {
    const entry = src[meta.id];
    if (!entry || typeof entry !== 'object') continue;
    const clean: ElementStyleOverride = {};
    const bg = maybeHex(entry.bg);
    const fg = maybeHex(entry.fg);
    const icon = maybeHex(entry.icon);
    const bc = maybeHex(entry.borderColor);
    if (bg) clean.bg = bg;
    if (fg) clean.fg = fg;
    if (icon) clean.icon = icon;
    if (bc) clean.borderColor = bc;
    if (entry.borderWidth !== undefined) {
      clean.borderWidth = clampWidth(entry.borderWidth, meta.defaultBorderWidth);
    }
    if (
      typeof entry.borderStyle === 'string' &&
      VALID_STYLES.includes(entry.borderStyle as UiBorderStyle)
    ) {
      clean.borderStyle = entry.borderStyle as UiBorderStyle;
    }
    if (Object.keys(clean).length > 0) out[meta.id] = clean;
  }
  return out;
}

export function getResolvedElementStyle(
  config: UiElementThemeConfig,
  id: UiElementId
): Required<ElementStyleOverride> {
  const meta = UI_ELEMENT_META.find((m) => m.id === id) ?? UI_ELEMENT_META[0];
  const ov = config.overrides?.[id] ?? {};
  return {
    bg: ov.bg ?? (config.enabled ? (meta.group === 'settings' ? config.settingsBgColor : config.buttonColor) : meta.defaultBg),
    fg: ov.fg ?? (config.enabled ? (meta.group === 'settings' ? config.settingsTextColor : config.buttonTextColor) : meta.defaultFg),
    icon: ov.icon ?? (config.enabled ? config.iconColor : meta.defaultIcon),
    borderColor: ov.borderColor ?? (config.enabled ? (meta.group === 'settings' ? config.settingsBorderColor : config.buttonBorderColor) : meta.defaultBorderColor),
    borderWidth: ov.borderWidth ?? (config.enabled ? (meta.group === 'settings' ? config.settingsBorderWidth : config.buttonBorderWidth) : meta.defaultBorderWidth),
    borderStyle: ov.borderStyle ?? (config.enabled ? (meta.group === 'settings' ? config.settingsBorderStyle : config.buttonBorderStyle) : meta.defaultBorderStyle),
  };
}

export function loadUiThemeConfig(): UiElementThemeConfig {
  try {
    const raw = localStorage.getItem(UI_THEME_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_UI_THEME_CONFIG, overrides: {} };
    const p = JSON.parse(raw) as Partial<UiElementThemeConfig>;
    return {
      enabled: typeof p.enabled === 'boolean' ? p.enabled : false,
      buttonColor: validHex(p.buttonColor, DEFAULT_UI_THEME_CONFIG.buttonColor),
      buttonTextColor: validHex(p.buttonTextColor, DEFAULT_UI_THEME_CONFIG.buttonTextColor),
      buttonBorderColor: validHex(p.buttonBorderColor, DEFAULT_UI_THEME_CONFIG.buttonBorderColor),
      buttonBorderWidth: clampWidth(p.buttonBorderWidth, DEFAULT_UI_THEME_CONFIG.buttonBorderWidth),
      buttonBorderStyle:
        p.buttonBorderStyle && VALID_STYLES.includes(p.buttonBorderStyle)
          ? p.buttonBorderStyle
          : DEFAULT_UI_THEME_CONFIG.buttonBorderStyle,
      iconColor: validHex(p.iconColor, DEFAULT_UI_THEME_CONFIG.iconColor),
      settingsBgColor: validHex(p.settingsBgColor, DEFAULT_UI_THEME_CONFIG.settingsBgColor),
      settingsTextColor: validHex(p.settingsTextColor, DEFAULT_UI_THEME_CONFIG.settingsTextColor),
      settingsBorderColor: validHex(
        p.settingsBorderColor,
        DEFAULT_UI_THEME_CONFIG.settingsBorderColor
      ),
      settingsBorderWidth: clampWidth(
        p.settingsBorderWidth,
        DEFAULT_UI_THEME_CONFIG.settingsBorderWidth
      ),
      settingsBorderStyle:
        p.settingsBorderStyle && VALID_STYLES.includes(p.settingsBorderStyle)
          ? p.settingsBorderStyle
          : DEFAULT_UI_THEME_CONFIG.settingsBorderStyle,
      overrides: sanitizeOverrides(p.overrides),
    };
  } catch {
    return { ...DEFAULT_UI_THEME_CONFIG, overrides: {} };
  }
}

export function applyUiThemeToDocument(config: UiElementThemeConfig): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.dataset.kboxCustomTheme = config.enabled ? 'on' : 'off';

  const btnWidth = config.buttonBorderStyle === 'none' ? 0 : config.buttonBorderWidth;
  const btnCssStyle =
    config.buttonBorderStyle === 'glow' ? 'solid' : config.buttonBorderStyle;
  const btnShadow =
    config.buttonBorderStyle === 'glow' && btnWidth > 0
      ? `0 0 ${6 + btnWidth * 2}px ${config.buttonBorderColor}99`
      : 'none';

  const setWidth = config.settingsBorderStyle === 'none' ? 0 : config.settingsBorderWidth;
  const setCssStyle =
    config.settingsBorderStyle === 'glow' ? 'solid' : config.settingsBorderStyle;
  const setShadow =
    config.settingsBorderStyle === 'glow' && setWidth > 0
      ? `0 0 ${6 + setWidth * 2}px ${config.settingsBorderColor}88`
      : 'none';

  root.style.setProperty('--kbox-btn-bg', config.buttonColor);
  root.style.setProperty('--kbox-btn-fg', config.buttonTextColor);
  root.style.setProperty('--kbox-btn-border-color', config.buttonBorderColor);
  root.style.setProperty('--kbox-btn-border-width', `${btnWidth}px`);
  root.style.setProperty('--kbox-btn-border-style', btnCssStyle);
  root.style.setProperty('--kbox-btn-shadow', btnShadow);

  root.style.setProperty('--kbox-icon-color', config.iconColor);

  root.style.setProperty('--kbox-settings-bg', config.settingsBgColor);
  root.style.setProperty('--kbox-settings-fg', config.settingsTextColor);
  root.style.setProperty('--kbox-settings-border-color', config.settingsBorderColor);
  root.style.setProperty('--kbox-settings-border-width', `${setWidth}px`);
  root.style.setProperty('--kbox-settings-border-style', setCssStyle);
  root.style.setProperty('--kbox-settings-shadow', setShadow);

  // Inject per-element custom CSS overrides cleanly (works even independently of master toggle)
  let styleEl = document.getElementById(OVERRIDE_STYLE_TAG_ID) as HTMLStyleElement | null;
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = OVERRIDE_STYLE_TAG_ID;
    document.head.appendChild(styleEl);
  }
  const rules: string[] = [];
  for (const [id, ov] of Object.entries(config.overrides || {})) {
    if (!ov) continue;
    const decls: string[] = [];
    if (ov.bg) decls.push(`background-color: ${ov.bg} !important;`);
    if (ov.fg) decls.push(`color: ${ov.fg} !important;`);
    if (ov.borderStyle !== undefined || ov.borderWidth !== undefined || ov.borderColor) {
      const meta = UI_ELEMENT_META.find((m) => m.id === id);
      const bStyle = ov.borderStyle ?? meta?.defaultBorderStyle ?? 'solid';
      const bWidth = bStyle === 'none' ? 0 : (ov.borderWidth ?? meta?.defaultBorderWidth ?? 1);
      const bColor = ov.borderColor ?? meta?.defaultBorderColor ?? '#F59E0B';
      const cssStyle = bStyle === 'glow' ? 'solid' : bStyle;
      decls.push(`border-color: ${bColor} !important;`);
      decls.push(`border-width: ${bWidth}px !important;`);
      decls.push(`border-style: ${cssStyle} !important;`);
      if (bStyle === 'glow' && bWidth > 0) {
        decls.push(`box-shadow: 0 0 ${6 + bWidth * 2}px ${bColor}AA !important;`);
      } else {
        decls.push(`box-shadow: none !important;`);
      }
    }
    if (decls.length > 0) {
      rules.push(`[data-ui-el="${id}"] { ${decls.join(' ')} }`);
    }
    if (ov.icon) {
      rules.push(`[data-ui-el="${id}"] svg.lucide { color: ${ov.icon} !important; }`);
      if (id === 'search') {
        rules.push(`[data-ui-el-icon="search"] { color: ${ov.icon} !important; }`);
      }
    }
  }
  styleEl.textContent = rules.join('\n');
}

export function saveUiThemeConfig(config: UiElementThemeConfig): UiElementThemeConfig {
  const normalized: UiElementThemeConfig = {
    enabled: Boolean(config.enabled),
    buttonColor: validHex(config.buttonColor, DEFAULT_UI_THEME_CONFIG.buttonColor),
    buttonTextColor: validHex(config.buttonTextColor, DEFAULT_UI_THEME_CONFIG.buttonTextColor),
    buttonBorderColor: validHex(config.buttonBorderColor, DEFAULT_UI_THEME_CONFIG.buttonBorderColor),
    buttonBorderWidth: clampWidth(config.buttonBorderWidth, DEFAULT_UI_THEME_CONFIG.buttonBorderWidth),
    buttonBorderStyle: VALID_STYLES.includes(config.buttonBorderStyle)
      ? config.buttonBorderStyle
      : DEFAULT_UI_THEME_CONFIG.buttonBorderStyle,
    iconColor: validHex(config.iconColor, DEFAULT_UI_THEME_CONFIG.iconColor),
    settingsBgColor: validHex(config.settingsBgColor, DEFAULT_UI_THEME_CONFIG.settingsBgColor),
    settingsTextColor: validHex(config.settingsTextColor, DEFAULT_UI_THEME_CONFIG.settingsTextColor),
    settingsBorderColor: validHex(
      config.settingsBorderColor,
      DEFAULT_UI_THEME_CONFIG.settingsBorderColor
    ),
    settingsBorderWidth: clampWidth(
      config.settingsBorderWidth,
      DEFAULT_UI_THEME_CONFIG.settingsBorderWidth
    ),
    settingsBorderStyle: VALID_STYLES.includes(config.settingsBorderStyle)
      ? config.settingsBorderStyle
      : DEFAULT_UI_THEME_CONFIG.settingsBorderStyle,
    overrides: sanitizeOverrides(config.overrides),
  };
  try {
    localStorage.setItem(UI_THEME_STORAGE_KEY, JSON.stringify(normalized));
  } catch {
    // Ignore storage quota errors cleanly
  }
  applyUiThemeToDocument(normalized);
  window.dispatchEvent(
    new CustomEvent<UiElementThemeConfig>(UI_THEME_EVENT_NAME, { detail: normalized })
  );
  return normalized;
}
