import React, { useEffect, useRef, useState } from 'react';
import { ImagePlus, Trash2, Upload, X } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import {
  PRODUCT_CATEGORIES,
  Product,
  ProductCategory,
} from '../../types/catalog';
import { ProductImage } from '../ProductImage';

interface ProductFormModalProps {
  open: boolean;
  editingProduct: Product | null;
  onClose: () => void;
  onSavedNotice: (message: string) => void;
}

export const ProductFormModal: React.FC<ProductFormModalProps> = ({
  open,
  editingProduct,
  onClose,
  onSavedNotice,
}) => {
  const { addProduct, updateProduct } = useStore();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [category, setCategory] = useState<ProductCategory>(
    PRODUCT_CATEGORIES[0]
  );
  const [description, setDescription] = useState('');
  const [available, setAvailable] = useState(true);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [removeExistingImage, setRemoveExistingImage] = useState(false);
  const [addAnother, setAddAnother] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    if (editingProduct) {
      setName(editingProduct.name);
      setPrice(String(editingProduct.price));
      setCategory(editingProduct.category);
      setDescription(editingProduct.description);
      setAvailable(editingProduct.available);
      setImageFile(null);
      setPreviewUrl(null);
      setRemoveExistingImage(false);
      setAddAnother(false);
    } else {
      setName('');
      setPrice('');
      setCategory(PRODUCT_CATEGORIES[0]);
      setDescription('');
      setAvailable(true);
      setImageFile(null);
      setPreviewUrl(null);
      setRemoveExistingImage(false);
    }
    setError('');
  }, [open, editingProduct]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  if (!open) return null;

  const handleFileChange = (file: File | null) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Please choose a valid JPG, PNG, or WebP image file.');
      return;
    }
    setError('');
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setImageFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setRemoveExistingImage(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const parsedPrice = Number(price);

    if (!trimmedName) {
      setError('Product name is required.');
      return;
    }
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0 || price.trim() === '') {
      setError('Please enter a valid price in ₹.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      if (editingProduct) {
        await updateProduct(editingProduct.id, {
          name: trimmedName,
          price: parsedPrice,
          description,
          category,
          available,
          imageFile,
          removeExistingImage,
        });
        onSavedNotice(`Updated "${trimmedName}".`);
        onClose();
      } else {
        await addProduct({
          name: trimmedName,
          price: parsedPrice,
          description,
          category,
          available,
          imageFile,
        });
        onSavedNotice(`Added "${trimmedName}" to ${category}.`);
        if (addAnother) {
          setName('');
          setPrice('');
          setDescription('');
          setImageFile(null);
          if (previewUrl) URL.revokeObjectURL(previewUrl);
          setPreviewUrl(null);
          if (fileInputRef.current) fileInputRef.current.value = '';
        } else {
          onClose();
        }
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to save product locally. Please try again.'
      );
    } finally {
      setSaving(false);
    }
  };

  const hasExistingImage =
    Boolean(editingProduct?.imageId) && !removeExistingImage && !previewUrl;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={editingProduct ? 'Edit Product' : 'Add New Product'}
    >
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <div className="relative z-10 w-full max-w-xl bg-[#FAF8F5] border border-[#E7E0D5] rounded-2xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        <div className="px-5 py-4 bg-white border-b border-[#E7E0D5] flex items-center justify-between">
          <h2 className="font-display text-2xl font-semibold text-[#1C1917]">
            {editingProduct ? 'Edit Product' : 'Add New Product'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close product form"
            className="w-9 h-9 inline-flex items-center justify-center rounded-lg border border-[#E7E0D5] text-[#57534E] hover:bg-[#F3EFE8] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-4">
          {/* Product Photo Upload (Stored in IndexedDB) */}
          <div>
            <label className="block text-xs font-medium text-[#57534E] mb-1.5">
              Product Photo (Saved in IndexedDB)
            </label>

            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 p-3.5 bg-white border border-[#E7E0D5] rounded-xl">
              <div className="w-28 h-24 rounded-lg overflow-hidden bg-[#F3EFE8] border border-[#E7E0D5] shrink-0 flex items-center justify-center">
                {previewUrl ? (
                  <img
                    src={previewUrl}
                    alt="Selected product preview"
                    className="w-full h-full object-cover"
                  />
                ) : hasExistingImage ? (
                  <ProductImage
                    imageId={editingProduct!.imageId}
                    alt={editingProduct!.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <ImagePlus className="w-6 h-6 text-[#A8A29E]" />
                )}
              </div>

              <div className="flex-1 space-y-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) =>
                    handleFileChange(e.target.files?.[0] ?? null)
                  }
                  className="hidden"
                />

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#F3EFE8] hover:bg-[#E7E0D5] text-xs font-semibold text-[#1C1917] transition-colors cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>
                      {previewUrl || hasExistingImage
                        ? 'Change Photo'
                        : 'Upload Photo'}
                    </span>
                  </button>

                  {(previewUrl || hasExistingImage) && (
                    <button
                      type="button"
                      onClick={() => {
                        if (previewUrl) URL.revokeObjectURL(previewUrl);
                        setPreviewUrl(null);
                        setImageFile(null);
                        setRemoveExistingImage(true);
                        if (fileInputRef.current) fileInputRef.current.value = '';
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border border-[#E7E0D5] text-xs font-medium text-[#DC2626] hover:bg-[#FEF2F2] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Remove</span>
                    </button>
                  )}
                </div>

                <p className="text-[11px] text-[#78716C]">
                  JPG, PNG, or WebP. Photos are optimized automatically and saved
                  in browser IndexedDB (never LocalStorage).
                </p>
              </div>
            </div>
          </div>

          {/* Product Name */}
          <div>
            <label
              htmlFor="prod-name"
              className="block text-xs font-medium text-[#57534E] mb-1"
            >
              Product Name <span className="text-[#DC2626]">*</span>
            </label>
            <input
              id="prod-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Belgian Chocolate Truffle Cake (1 kg)"
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E7E0D5] rounded-lg focus:outline-none focus:border-[#7C2D12]"
            />
          </div>

          {/* Price + Category */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="prod-price"
                className="block text-xs font-medium text-[#57534E] mb-1"
              >
                Price in ₹ <span className="text-[#DC2626]">*</span>
              </label>
              <input
                id="prod-price"
                type="number"
                min="0"
                step="0.01"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="e.g. 650"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E7E0D5] rounded-lg focus:outline-none focus:border-[#7C2D12] tabular-nums"
              />
            </div>

            <div>
              <label
                htmlFor="prod-category"
                className="block text-xs font-medium text-[#57534E] mb-1"
              >
                Category <span className="text-[#DC2626]">*</span>
              </label>
              <select
                id="prod-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as ProductCategory)}
                className="w-full px-3 py-2.5 text-sm bg-white border border-[#E7E0D5] rounded-lg focus:outline-none focus:border-[#7C2D12]"
              >
                {PRODUCT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Description */}
          <div>
            <label
              htmlFor="prod-desc"
              className="block text-xs font-medium text-[#57534E] mb-1"
            >
              Description
            </label>
            <textarea
              id="prod-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Weight, flavor notes, ingredients, or booking details..."
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E7E0D5] rounded-lg focus:outline-none focus:border-[#7C2D12]"
            />
          </div>

          {/* Availability Toggle */}
          <label className="flex items-center justify-between gap-3 p-3 bg-white border border-[#E7E0D5] rounded-xl cursor-pointer">
            <div>
              <p className="text-sm font-medium text-[#1C1917]">
                Available on Customer Website
              </p>
              <p className="text-xs text-[#78716C]">
                Turn off to hide temporarily without deleting
              </p>
            </div>
            <input
              type="checkbox"
              checked={available}
              onChange={(e) => setAvailable(e.target.checked)}
              className="w-5 h-5 accent-[#7C2D12]"
            />
          </label>

          {!editingProduct && (
            <label className="flex items-center gap-2.5 text-xs font-medium text-[#57534E] cursor-pointer">
              <input
                type="checkbox"
                checked={addAnother}
                onChange={(e) => setAddAnother(e.target.checked)}
                className="w-4 h-4 accent-[#7C2D12]"
              />
              <span>Keep dialog open to add another product right away</span>
            </label>
          )}

          {error && <p className="text-xs font-medium text-[#DC2626]">{error}</p>}

          <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-[#E7E0D5]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-lg border border-[#E7E0D5] bg-white hover:bg-[#F3EFE8] text-sm font-medium text-[#57534E] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-lg bg-[#7C2D12] hover:bg-[#9A3412] disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              {saving
                ? 'Saving...'
                : editingProduct
                  ? 'Save Changes'
                  : 'Add Product'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
