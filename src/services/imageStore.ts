import { ImageRecord } from '../types/catalog';

const DB_NAME = 'sgcp_media_db';
const DB_VERSION = 1;
const STORE_NAME = 'product_images';

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is not supported in this browser.'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Failed to open IndexedDB.'));
  });
}

export async function optimizeImageFile(file: File): Promise<{
  blob: Blob;
  mimeType: string;
  fileName: string;
}> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please select a valid image file (JPG, PNG, or WebP).');
  }

  // Keep small images (< 350 KB) intact unless huge dimensions
  const MAX_DIMENSION = 1280;
  const QUALITY = 0.86;

  return new Promise((resolve, reject) => {
    const img = new Image();
    const tempUrl = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(tempUrl);
      const { naturalWidth, naturalHeight } = img;

      if (naturalWidth <= MAX_DIMENSION && naturalHeight <= MAX_DIMENSION && file.size <= 400_000) {
        resolve({
          blob: file,
          mimeType: file.type || 'image/jpeg',
          fileName: file.name,
        });
        return;
      }

      const scale = Math.min(1, MAX_DIMENSION / Math.max(naturalWidth, naturalHeight));
      const targetWidth = Math.max(1, Math.round(naturalWidth * scale));
      const targetHeight = Math.max(1, Math.round(naturalHeight * scale));

      const canvas = document.createElement('canvas');
      canvas.width = targetWidth;
      canvas.height = targetHeight;

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve({
          blob: file,
          mimeType: file.type || 'image/jpeg',
          fileName: file.name,
        });
        return;
      }

      ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
      const outputMime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';

      canvas.toBlob(
        (converted) => {
          if (!converted) {
            resolve({
              blob: file,
              mimeType: file.type || 'image/jpeg',
              fileName: file.name,
            });
            return;
          }
          resolve({
            blob: converted,
            mimeType: outputMime,
            fileName: file.name,
          });
        },
        outputMime,
        QUALITY
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(tempUrl);
      reject(new Error('Could not read the selected image file.'));
    };

    img.src = tempUrl;
  });
}

export async function putImageRecord(record: ImageRecord): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.put(record);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('Failed to save image to IndexedDB.'));
    };
  });
}

export async function getImageRecord(id: string): Promise<ImageRecord | null> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.get(id);
    req.onsuccess = () => {
      db.close();
      resolve((req.result as ImageRecord | undefined) ?? null);
    };
    req.onerror = () => {
      db.close();
      reject(req.error ?? new Error('Failed to load image from IndexedDB.'));
    };
  });
}

export async function getAllImageRecords(): Promise<ImageRecord[]> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.getAll();
    req.onsuccess = () => {
      db.close();
      resolve((req.result as ImageRecord[]) ?? []);
    };
    req.onerror = () => {
      db.close();
      reject(req.error ?? new Error('Failed to read images from IndexedDB.'));
    };
  });
}

export async function deleteImageRecord(id: string): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.delete(id);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('Failed to delete image from IndexedDB.'));
    };
  });
}

export async function clearAllImageRecords(): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.clear();
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('Failed to clear IndexedDB images.'));
    };
  });
}

export async function getImageStorageStats(): Promise<{ count: number; totalBytes: number }> {
  const records = await getAllImageRecords();
  const totalBytes = records.reduce((sum, r) => sum + (r.sizeBytes || r.blob?.size || 0), 0);
  return { count: records.length, totalBytes };
}
