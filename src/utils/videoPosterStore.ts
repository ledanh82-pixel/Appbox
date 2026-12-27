export const VIDEO_POSTER_STORAGE_KEY = 'karaoke_box_video_poster_v1';
export const VIDEO_POSTER_EVENT = 'karaoke:video-poster-changed';

export function loadVideoPosterUrl(): string {
  try {
    return localStorage.getItem(VIDEO_POSTER_STORAGE_KEY)?.trim() ?? '';
  } catch {
    return '';
  }
}

export function saveVideoPosterUrl(url: string): void {
  const cleaned = url.trim();
  try {
    if (cleaned) {
      localStorage.setItem(VIDEO_POSTER_STORAGE_KEY, cleaned);
    } else {
      localStorage.removeItem(VIDEO_POSTER_STORAGE_KEY);
    }
  } catch {
    // ignore storage quota errors
  }
  window.dispatchEvent(
    new CustomEvent<string>(VIDEO_POSTER_EVENT, { detail: cleaned })
  );
}

/**
 * Compresses an uploaded image file to a lightweight 16:9-friendly JPEG data URL
 * so it can persist cleanly across refreshes without exceeding localStorage limits.
 */
export async function compressPosterFileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Không đọc được file ảnh.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('File ảnh không hợp lệ.'));
      img.onload = () => {
        const maxW = 960;
        const maxH = 540;
        const scale = Math.min(1, maxW / img.width, maxH / img.height);
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Không xử lý được ảnh.'));
          return;
        }
        ctx.fillStyle = '#090C11';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
