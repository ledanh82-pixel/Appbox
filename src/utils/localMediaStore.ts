const DB_NAME = 'karaoke_box_media_db';
const DB_VERSION = 1;
const STORE_NAME = 'files';

interface StoredMediaRecord {
  id: string;
  blob: Blob;
  name: string;
  type: string;
  size: number;
  updatedAt: number;
}

function openMediaDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('Trình duyệt không hỗ trợ IndexedDB.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Không mở được bộ nhớ trình duyệt.'));
  });
}

export async function saveLocalMediaBatch(
  entries: { songId: string; file: File }[]
): Promise<{ savedIds: string[]; failedCount: number }> {
  const savedIds: string[] = [];
  let failedCount = 0;
  if (entries.length === 0) return { savedIds, failedCount };

  let db: IDBDatabase;
  try {
    db = await openMediaDb();
  } catch {
    return { savedIds, failedCount: entries.length };
  }

  for (const { songId, file } of entries) {
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const record: StoredMediaRecord = {
          id: songId,
          blob: file,
          name: file.name,
          type: file.type,
          size: file.size,
          updatedAt: Date.now(),
        };
        store.put(record);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error ?? new Error('Lỗi lưu file vào IndexedDB.'));
        tx.onabort = () => reject(tx.error ?? new Error('Hủy giao dịch lưu file.'));
      });
      savedIds.push(songId);
    } catch {
      failedCount += 1;
    }
  }

  db.close();
  return { savedIds, failedCount };
}

export async function getAllLocalMediaUrls(): Promise<Record<string, string>> {
  const urlMap: Record<string, string> = {};
  let db: IDBDatabase;
  try {
    db = await openMediaDb();
  } catch {
    return urlMap;
  }

  try {
    const records = await new Promise<StoredMediaRecord[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result as StoredMediaRecord[]) ?? []);
      req.onerror = () => reject(req.error ?? new Error('Không đọc được bộ nhớ video.'));
    });

    for (const rec of records) {
      if (rec?.id && rec.blob instanceof Blob) {
        urlMap[rec.id] = URL.createObjectURL(rec.blob);
      }
    }
  } catch {
    // Gracefully return whatever could be loaded
  } finally {
    db.close();
  }

  return urlMap;
}

export async function deleteLocalMediaFile(songId: string): Promise<void> {
  try {
    const db = await openMediaDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(songId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    });
    db.close();
  } catch {
    // Ignore storage cleanup errors
  }
}

export const PREVIEW_DEMO_MEDIA_ID = '__preview_demo_media__';
export const TV_OUTPUT_MEDIA_ID = '__tv_output_media__';
export const TV_BANNER_PREFIX = '__tv_banner_';

const RESERVED_MEDIA_IDS = new Set([PREVIEW_DEMO_MEDIA_ID, TV_OUTPUT_MEDIA_ID]);

export async function pruneLocalMediaExcept(keepSongIds: Set<string>): Promise<void> {
  try {
    const db = await openMediaDb();
    const keys = await new Promise<string[]>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAllKeys();
      req.onsuccess = () =>
        resolve(Array.isArray(req.result) ? req.result.map((k) => String(k)) : []);
      req.onerror = () => resolve([]);
    });

    const toDelete = keys.filter(
      (k) =>
        !keepSongIds.has(k) &&
        !RESERVED_MEDIA_IDS.has(k) &&
        !k.startsWith(TV_BANNER_PREFIX)
    );
    if (toDelete.length > 0) {
      await new Promise<void>((resolve) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        for (const key of toDelete) {
          store.delete(key);
        }
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
        tx.onabort = () => resolve();
      });
    }
    db.close();
  } catch {
    // Ignore pruning errors
  }
}
