import React, { useRef, useState } from 'react';
import {
  Download,
  FileArchive,
  FileJson,
  HardDrive,
  Info,
  Trash2,
  Upload,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import {
  exportFullBackupZip,
  exportProductsJson,
  importFullBackupZip,
  parseImportedProductsJson,
} from '../../services/backupService';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const BackupRestorePanel: React.FC = () => {
  const {
    products,
    settings,
    storageStats,
    replaceAllProductsFromBackup,
    mergeProductsFromBackup,
    clearCatalogCompletely,
    logAdminAction,
  } = useStore();

  const zipInputRef = useRef<HTMLInputElement | null>(null);
  const jsonInputRef = useRef<HTMLInputElement | null>(null);

  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const [busy, setBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  const handleExportZip = async () => {
    setBusy(true);
    setStatusMessage(null);
    try {
      const result = await exportFullBackupZip(products, settings);
      logAdminAction(
        'BACKUP_EXPORT',
        `Exported full ZIP (${result.productCount} products, ${result.imageCount} images)`
      );
      setStatusMessage({
        type: 'success',
        text: `Downloaded full backup ZIP (${result.productCount} products, ${result.imageCount} images).`,
      });
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text:
          err instanceof Error ? err.message : 'Failed to create backup ZIP.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleImportZip = async (file: File | null) => {
    if (!file) return;
    setBusy(true);
    setStatusMessage(null);
    try {
      const result = await importFullBackupZip(file, importMode, products);
      if (importMode === 'replace') {
        await replaceAllProductsFromBackup(
          result.products,
          result.restoredSettings
        );
      } else {
        await mergeProductsFromBackup(result.products);
      }
      setStatusMessage({
        type: 'success',
        text: `Restored ${result.products.length} total products and ${result.restoredImagesCount} product photos from ZIP (${importMode} mode).`,
      });
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Could not import the selected ZIP file.',
      });
    } finally {
      setBusy(false);
      if (zipInputRef.current) zipInputRef.current.value = '';
    }
  };

  const handleExportJson = () => {
    exportProductsJson(products);
    setStatusMessage({
      type: 'success',
      text: `Exported ${products.length} product records as JSON.`,
    });
  };

  const handleImportJson = async (file: File | null) => {
    if (!file) return;
    setBusy(true);
    setStatusMessage(null);
    try {
      const imported = await parseImportedProductsJson(file);
      if (importMode === 'replace') {
        await replaceAllProductsFromBackup(imported, null);
      } else {
        const map = new Map(products.map((p) => [p.id, p]));
        for (const p of imported) map.set(p.id, p);
        await mergeProductsFromBackup(Array.from(map.values()));
      }
      setStatusMessage({
        type: 'success',
        text: `Imported ${imported.length} product records from JSON (${importMode} mode).`,
      });
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Failed to read the selected JSON file.',
      });
    } finally {
      setBusy(false);
      if (jsonInputRef.current) jsonInputRef.current.value = '';
    }
  };

  const handleClearAll = async () => {
    setBusy(true);
    try {
      await clearCatalogCompletely();
      setConfirmClear(false);
      setStatusMessage({
        type: 'success',
        text: 'Cleared all local products and IndexedDB product images.',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Important Device-Local Storage Explanation */}
      <div className="p-4 sm:p-5 bg-white border border-[#E7E0D5] rounded-2xl flex gap-3">
        <Info className="w-5 h-5 text-[#7C2D12] shrink-0 mt-0.5" />
        <div className="text-sm text-[#57534E] leading-relaxed">
          <h3 className="font-semibold text-[#1C1917]">
            Important: Browser-Based Local Storage Notice
          </h3>
          <p className="mt-1">
            All product information and uploaded photos are stored locally on{' '}
            <strong className="text-[#1C1917]">this device and browser only</strong>{' '}
            using LocalStorage (for catalog details &amp; settings) and
            IndexedDB (for product photos). Data is{' '}
            <strong className="text-[#1C1917]">
              not automatically shared across different devices or browsers
            </strong>
            . Download a Full Backup (.ZIP) regularly and import it whenever
            moving your catalog to another phone or computer.
          </p>
        </div>
      </div>

      {/* Storage Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 bg-white border border-[#E7E0D5] rounded-xl">
          <p className="text-xs text-[#78716C]">Catalog Items (LocalStorage)</p>
          <p className="mt-1 text-2xl font-semibold text-[#1C1917] tabular-nums">
            {products.length} products
          </p>
          <p className="mt-0.5 text-xs text-[#78716C] tabular-nums">
            {formatBytes(storageStats.localStorageBytes)} used
          </p>
        </div>

        <div className="p-4 bg-white border border-[#E7E0D5] rounded-xl">
          <p className="text-xs text-[#78716C]">Uploaded Photos (IndexedDB)</p>
          <p className="mt-1 text-2xl font-semibold text-[#1C1917] tabular-nums">
            {storageStats.imageCount} images
          </p>
          <p className="mt-0.5 text-xs text-[#78716C] tabular-nums">
            {formatBytes(storageStats.imageTotalBytes)} used
          </p>
        </div>

        <div className="p-4 bg-white border border-[#E7E0D5] rounded-xl">
          <p className="text-xs text-[#78716C]">Storage Engine</p>
          <div className="mt-1 flex items-center gap-2 text-base font-semibold text-[#1C1917]">
            <HardDrive className="w-4 h-4 text-[#7C2D12]" />
            <span>100% Offline Browser DB</span>
          </div>
          <p className="mt-0.5 text-xs text-[#78716C]">
            Zero external servers or fees
          </p>
        </div>
      </div>

      {statusMessage && (
        <div
          className={`p-3.5 rounded-xl border text-sm font-medium ${
            statusMessage.type === 'success'
              ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#166534]'
              : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
          }`}
        >
          {statusMessage.text}
        </div>
      )}

      {/* Import Mode Selector */}
      <div className="p-4 bg-white border border-[#E7E0D5] rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-[#1C1917]">
            Restore / Import Behavior
          </p>
          <p className="text-xs text-[#78716C]">
            Choose whether imported backups merge with or replace your current catalog
          </p>
        </div>
        <div className="inline-flex p-1 rounded-lg bg-[#F3EFE8] border border-[#E7E0D5] shrink-0">
          <button
            type="button"
            onClick={() => setImportMode('merge')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
              importMode === 'merge'
                ? 'bg-white text-[#1C1917] shadow-sm'
                : 'text-[#57534E]'
            }`}
          >
            Merge With Existing
          </button>
          <button
            type="button"
            onClick={() => setImportMode('replace')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
              importMode === 'replace'
                ? 'bg-white text-[#1C1917] shadow-sm'
                : 'text-[#57534E]'
            }`}
          >
            Replace All
          </button>
        </div>
      </div>

      {/* Full Backup ZIP + JSON Export/Import Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* ZIP Full Backup */}
        <div className="p-5 bg-white border border-[#E7E0D5] rounded-2xl flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center gap-2.5 text-[#7C2D12]">
              <FileArchive className="w-5 h-5" />
              <h3 className="font-display text-2xl font-semibold text-[#1C1917]">
                Full Backup (.ZIP)
              </h3>
            </div>
            <p className="mt-2 text-sm text-[#57534E] leading-relaxed">
              Exports and restores everything together: all product details,
              categories, prices, shop settings, and every uploaded product
              photo from IndexedDB. Recommended for transferring to another
              device.
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5 pt-2">
            <button
              type="button"
              disabled={busy}
              onClick={handleExportZip}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#7C2D12] hover:bg-[#9A3412] disabled:opacity-60 text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Export Full Backup (.ZIP)</span>
            </button>

            <input
              ref={zipInputRef}
              type="file"
              accept=".zip,application/zip"
              onChange={(e) => handleImportZip(e.target.files?.[0] ?? null)}
              className="hidden"
            />
            <button
              type="button"
              disabled={busy}
              onClick={() => zipInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#D6CEC2] bg-[#FAF8F5] hover:bg-[#F3EFE8] disabled:opacity-60 text-[#1C1917] text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              <span>Restore Backup (.ZIP)</span>
            </button>
          </div>
        </div>

        {/* JSON Product Data */}
        <div className="p-5 bg-white border border-[#E7E0D5] rounded-2xl flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center gap-2.5 text-[#7C2D12]">
              <FileJson className="w-5 h-5" />
              <h3 className="font-display text-2xl font-semibold text-[#1C1917]">
                Product Data (.JSON)
              </h3>
            </div>
            <p className="mt-2 text-sm text-[#57534E] leading-relaxed">
              Exports or imports product names, prices, descriptions,
              categories, and availability as a lightweight JSON file. Note:
              JSON does not contain binary photo files—use Full Backup (.ZIP) to
              include images.
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5 pt-2">
            <button
              type="button"
              disabled={busy}
              onClick={handleExportJson}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#D6CEC2] bg-white hover:bg-[#F3EFE8] disabled:opacity-60 text-[#1C1917] text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Export JSON</span>
            </button>

            <input
              ref={jsonInputRef}
              type="file"
              accept=".json,application/json"
              onChange={(e) => handleImportJson(e.target.files?.[0] ?? null)}
              className="hidden"
            />
            <button
              type="button"
              disabled={busy}
              onClick={() => jsonInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#D6CEC2] bg-[#FAF8F5] hover:bg-[#F3EFE8] disabled:opacity-60 text-[#1C1917] text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              <span>Import JSON</span>
            </button>
          </div>
        </div>
      </div>

      {/* Clear Local Data */}
      <div className="p-5 bg-white border border-[#FECACA] rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h4 className="text-sm font-semibold text-[#991B1B]">
            Reset Local Catalog on This Device
          </h4>
          <p className="text-xs text-[#57534E] mt-0.5">
            Permanently deletes all saved products and IndexedDB product images
            from this browser.
          </p>
        </div>

        {!confirmClear ? (
          <button
            type="button"
            onClick={() => setConfirmClear(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#FECACA] text-[#DC2626] hover:bg-[#FEF2F2] text-xs font-semibold shrink-0 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear All Data</span>
          </button>
        ) : (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setConfirmClear(false)}
              className="px-3 py-2 rounded-lg border border-[#E7E0D5] text-xs font-medium text-[#57534E] hover:bg-[#F3EFE8] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleClearAll}
              className="px-3.5 py-2 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-semibold cursor-pointer"
            >
              Confirm Reset
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
