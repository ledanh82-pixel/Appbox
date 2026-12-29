export type TvLogoCorner = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';

export interface TvLogoOverlayConfig {
  enabled: boolean;
  corner: TvLogoCorner;
  scale: number; // 0.6 to 2.0 (1.0 = 100%)
  showSoftwareBadge: boolean;
  softwareLabel: string;
  showSourceBadge: boolean;
  customLogoDataUrl: string;
  customLogoName: string;
}

export const TV_LOGO_STORAGE_KEY = 'kbox_tv_logo_overlay_v1';
export const TV_LOGO_EVENT_NAME = 'kbox-tv-logo-changed';

export const DEFAULT_TV_LOGO_CONFIG: TvLogoOverlayConfig = {
  enabled: true,
  corner: 'top-left',
  scale: 1,
  showSoftwareBadge: true,
  softwareLabel: 'KBOX',
  showSourceBadge: true,
  customLogoDataUrl: '',
  customLogoName: '',
};

const VALID_CORNERS: TvLogoCorner[] = [
  'top-left',
  'top-right',
  'bottom-left',
  'bottom-right',
];

export function clampLogoScale(raw: unknown): number {
  const num = Number(raw);
  if (!Number.isFinite(num)) return 1;
  return Math.max(0.6, Math.min(2.0, Math.round(num * 20) / 20));
}

export function loadTvLogoConfig(): TvLogoOverlayConfig {
  try {
    const raw = localStorage.getItem(TV_LOGO_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_TV_LOGO_CONFIG };
    const parsed = JSON.parse(raw) as Partial<TvLogoOverlayConfig>;
    const corner: TvLogoCorner =
      parsed.corner && VALID_CORNERS.includes(parsed.corner)
        ? parsed.corner
        : 'top-left';
    return {
      enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : true,
      corner,
      scale: clampLogoScale(parsed.scale ?? 1),
      showSoftwareBadge:
        typeof parsed.showSoftwareBadge === 'boolean' ? parsed.showSoftwareBadge : true,
      softwareLabel:
        typeof parsed.softwareLabel === 'string' && parsed.softwareLabel.trim()
          ? parsed.softwareLabel.trim().slice(0, 18)
          : 'KBOX',
      showSourceBadge:
        typeof parsed.showSourceBadge === 'boolean' ? parsed.showSourceBadge : true,
      customLogoDataUrl:
        typeof parsed.customLogoDataUrl === 'string' ? parsed.customLogoDataUrl.trim() : '',
      customLogoName:
        typeof parsed.customLogoName === 'string' ? parsed.customLogoName.trim() : '',
    };
  } catch {
    return { ...DEFAULT_TV_LOGO_CONFIG };
  }
}

export function saveTvLogoConfig(config: TvLogoOverlayConfig): TvLogoOverlayConfig {
  const normalized: TvLogoOverlayConfig = {
    enabled: Boolean(config.enabled),
    corner: VALID_CORNERS.includes(config.corner) ? config.corner : 'top-left',
    scale: clampLogoScale(config.scale),
    showSoftwareBadge: Boolean(config.showSoftwareBadge),
    softwareLabel: (config.softwareLabel || 'KBOX').trim().slice(0, 18) || 'KBOX',
    showSourceBadge: Boolean(config.showSourceBadge),
    customLogoDataUrl: (config.customLogoDataUrl || '').trim(),
    customLogoName: (config.customLogoName || '').trim(),
  };
  try {
    localStorage.setItem(TV_LOGO_STORAGE_KEY, JSON.stringify(normalized));
  } catch {
    // Ignore quota errors cleanly
  }
  window.dispatchEvent(new CustomEvent<TvLogoOverlayConfig>(TV_LOGO_EVENT_NAME, { detail: normalized }));
  return normalized;
}

export function compressLogoFileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (file.type === 'image/svg+xml') {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Không đọc được file SVG'));
      reader.readAsDataURL(file);
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const src = String(reader.result || '');
      const img = new Image();
      img.onload = () => {
        const maxSide = 256;
        const ratio = Math.min(1, maxSide / Math.max(img.width || 1, img.height || 1));
        const w = Math.max(1, Math.round((img.width || maxSide) * ratio));
        const h = Math.max(1, Math.round((img.height || maxSide) * ratio));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(src);
          return;
        }
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        // Preserve transparency for PNG/WebP
        const mime = file.type === 'image/jpeg' ? 'image/jpeg' : 'image/png';
        resolve(canvas.toDataURL(mime, 0.92));
      };
      img.onerror = () => reject(new Error('Không đọc được kích thước ảnh logo'));
      img.src = src;
    };
    reader.onerror = () => reject(new Error('Không đọc được file logo'));
    reader.readAsDataURL(file);
  });
}
