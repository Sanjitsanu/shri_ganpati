import JSZip from 'jszip';
import { ImageRecord, Product, ShopSettings } from '../types/catalog';
import {
  clearAllImageRecords,
  getAllImageRecords,
  putImageRecord,
} from './imageStore';
import { sanitizeProduct } from './localStore';

interface BackupManifest {
  app: string;
  version: number;
  exportedAt: string;
  productCount: number;
  imageCount: number;
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function dateStamp(): string {
  return new Date().toISOString().slice(0, 10);
}

function extensionFromMime(mime: string): string {
  if (mime.includes('png')) return 'png';
  if (mime.includes('webp')) return 'webp';
  return 'jpg';
}

function mimeFromFilename(name: string): string {
  const lower = name.toLowerCase();
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  return 'image/jpeg';
}

export function exportProductsJson(products: Product[]): void {
  const payload = {
    app: 'Shri Ganpati Cake Palace',
    exportedAt: new Date().toISOString(),
    products,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json',
  });
  triggerDownload(blob, `shri-ganpati-products-${dateStamp()}.json`);
}

export async function parseImportedProductsJson(
  file: File
): Promise<Product[]> {
  const text = await file.text();
  const parsed = JSON.parse(text);
  const list = Array.isArray(parsed)
    ? parsed
    : Array.isArray(parsed?.products)
      ? parsed.products
      : null;

  if (!list) {
    throw new Error('Invalid JSON format. Expected a products array or backup object.');
  }

  return (list as unknown[])
    .map((item) => sanitizeProduct(item))
    .filter((p): p is Product => p !== null);
}

export async function exportFullBackupZip(
  products: Product[],
  settings: ShopSettings
): Promise<{ productCount: number; imageCount: number }> {
  const zip = new JSZip();
  const imageRecords = await getAllImageRecords();

  const manifest: BackupManifest = {
    app: 'Shri Ganpati Cake Palace',
    version: 1,
    exportedAt: new Date().toISOString(),
    productCount: products.length,
    imageCount: imageRecords.length,
  };

  // Exclude adminPassword or keep it optional? Keep shop settings intact so full restore works on new device
  zip.file('manifest.json', JSON.stringify(manifest, null, 2));
  zip.file('products.json', JSON.stringify(products, null, 2));
  zip.file('settings.json', JSON.stringify(settings, null, 2));

  const imagesFolder = zip.folder('images');
  const imageIndex: Array<{
    id: string;
    path: string;
    mimeType: string;
    fileName: string;
    updatedAt: number;
  }> = [];

  if (imagesFolder) {
    for (const rec of imageRecords) {
      const ext = extensionFromMime(rec.mimeType || 'image/jpeg');
      const entryName = `${rec.id}.${ext}`;
      imagesFolder.file(entryName, rec.blob);
      imageIndex.push({
        id: rec.id,
        path: `images/${entryName}`,
        mimeType: rec.mimeType || 'image/jpeg',
        fileName: rec.fileName || entryName,
        updatedAt: rec.updatedAt || Date.now(),
      });
    }
  }

  zip.file('images-index.json', JSON.stringify(imageIndex, null, 2));

  const zipBlob = await zip.generateAsync({ type: 'blob' });
  triggerDownload(zipBlob, `shri-ganpati-full-backup-${dateStamp()}.zip`);

  return {
    productCount: products.length,
    imageCount: imageRecords.length,
  };
}

export async function importFullBackupZip(
  file: File,
  mode: 'replace' | 'merge',
  existingProducts: Product[]
): Promise<{
  products: Product[];
  restoredImagesCount: number;
  restoredSettings: Partial<ShopSettings> | null;
}> {
  const zip = await JSZip.loadAsync(file);

  const productsFile = zip.file('products.json');
  if (!productsFile) {
    throw new Error('Backup ZIP is missing products.json.');
  }

  const rawProductsJson = await productsFile.async('string');
  const parsedProducts = JSON.parse(rawProductsJson);
  const rawList = Array.isArray(parsedProducts)
    ? parsedProducts
    : Array.isArray(parsedProducts?.products)
      ? parsedProducts.products
      : null;

  if (!rawList) {
    throw new Error('products.json inside the ZIP file is invalid.');
  }

  const importedProducts = (rawList as unknown[])
    .map((item) => sanitizeProduct(item))
    .filter((p): p is Product => p !== null);

  if (mode === 'replace') {
    await clearAllImageRecords();
  }

  let restoredImagesCount = 0;

  // Prefer images-index.json if present
  const indexFile = zip.file('images-index.json');
  if (indexFile) {
    const indexText = await indexFile.async('string');
    const indexList = JSON.parse(indexText) as Array<{
      id: string;
      path: string;
      mimeType: string;
      fileName: string;
      updatedAt: number;
    }>;

    for (const entry of indexList) {
      const zipImg = zip.file(entry.path);
      if (!zipImg) continue;
      const blob = await zipImg.async('blob');
      const typedBlob = new Blob([blob], { type: entry.mimeType || 'image/jpeg' });
      const record: ImageRecord = {
        id: entry.id,
        blob: typedBlob,
        mimeType: entry.mimeType || 'image/jpeg',
        fileName: entry.fileName || entry.path,
        sizeBytes: typedBlob.size,
        updatedAt: entry.updatedAt || Date.now(),
      };
      await putImageRecord(record);
      restoredImagesCount += 1;
    }
  } else {
    // Fallback: scan images/ folder
    const imageEntries = Object.values(zip.files).filter(
      (f) => !f.dir && f.name.startsWith('images/')
    );
    for (const entry of imageEntries) {
      const base = entry.name.replace('images/', '').replace(/\.[^.]+$/, '');
      if (!base) continue;
      const blob = await entry.async('blob');
      const mimeType = mimeFromFilename(entry.name);
      const typedBlob = new Blob([blob], { type: mimeType });
      await putImageRecord({
        id: base,
        blob: typedBlob,
        mimeType,
        fileName: entry.name,
        sizeBytes: typedBlob.size,
        updatedAt: Date.now(),
      });
      restoredImagesCount += 1;
    }
  }

  let restoredSettings: Partial<ShopSettings> | null = null;
  const settingsFile = zip.file('settings.json');
  if (settingsFile && mode === 'replace') {
    try {
      restoredSettings = JSON.parse(await settingsFile.async('string')) as Partial<ShopSettings>;
    } catch {
      restoredSettings = null;
    }
  }

  let finalProducts: Product[];
  if (mode === 'replace') {
    finalProducts = importedProducts;
  } else {
    const map = new Map<string, Product>();
    for (const p of existingProducts) map.set(p.id, p);
    for (const p of importedProducts) map.set(p.id, p);
    finalProducts = Array.from(map.values());
  }

  return {
    products: finalProducts,
    restoredImagesCount,
    restoredSettings,
  };
}
