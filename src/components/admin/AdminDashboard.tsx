import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Edit3,
  Eye,
  EyeOff,
  HardDrive,
  Lock,
  Package,
  Plus,
  Search,
  Settings,
  Trash2,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { formatINR } from '../../services/whatsapp';
import {
  PRODUCT_CATEGORIES,
  Product,
  ProductCategory,
} from '../../types/catalog';
import { ProductImage } from '../ProductImage';
import { BackupRestorePanel } from './BackupRestorePanel';
import { ProductFormModal } from './ProductFormModal';

interface AdminDashboardProps {
  onBackToStorefront: () => void;
}

type AdminTab = 'products' | 'backup' | 'settings';

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  onBackToStorefront,
}) => {
  const {
    products,
    settings,
    updateSettings,
    deleteProduct,
    toggleProductAvailability,
    quickUpdatePrice,
    lockAdmin,
  } = useStore();

  const [activeTab, setActiveTab] = useState<AdminTab>('products');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'All' | ProductCategory>(
    'All'
  );
  const [availabilityFilter, setAvailabilityFilter] = useState<
    'all' | 'available' | 'hidden'
  >('all');

  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [editingPriceId, setEditingPriceId] = useState<string | null>(null);
  const [priceDraft, setPriceDraft] = useState('');
  const [toast, setToast] = useState('');

  // Settings local form state
  const [settingsForm, setSettingsForm] = useState(settings);
  const [settingsSaved, setSettingsSaved] = useState(false);
  const [showAdminPass, setShowAdminPass] = useState(false);

  React.useEffect(() => {
    setSettingsForm(settings);
  }, [settings]);

  const showNotice = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== 'All' && p.category !== categoryFilter) {
        return false;
      }
      if (availabilityFilter === 'available' && !p.available) return false;
      if (availabilityFilter === 'hidden' && p.available) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [products, search, categoryFilter, availabilityFilter]);

  const availableCount = useMemo(
    () => products.filter((p) => p.available).length,
    [products]
  );

  const handleOpenAdd = () => {
    setEditingProduct(null);
    setFormModalOpen(true);
  };

  const handleOpenEdit = (product: Product) => {
    setEditingProduct(product);
    setFormModalOpen(true);
  };

  const handleStartPriceEdit = (product: Product) => {
    setEditingPriceId(product.id);
    setPriceDraft(String(product.price));
  };

  const handleCommitPriceEdit = (id: string) => {
    const parsed = Number(priceDraft);
    if (Number.isFinite(parsed) && parsed >= 0 && priceDraft.trim() !== '') {
      quickUpdatePrice(id, parsed);
      showNotice('Price updated.');
    }
    setEditingPriceId(null);
  };

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    if (!settingsForm.adminPassword.trim()) return;
    updateSettings({
      ...settings,
      tagline: settingsForm.tagline.trim() || settings.tagline,
      hours: settingsForm.hours.trim() || settings.hours,
      adminPassword: settingsForm.adminPassword,
    });
    setSettingsSaved(true);
    setTimeout(() => setSettingsSaved(false), 2200);
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#FAF8F5]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {/* Top Admin Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#E7E0D5]">
          <div>
            <button
              type="button"
              onClick={onBackToStorefront}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#57534E] hover:text-[#1C1917] cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>View Live Storefront</span>
            </button>
            <h1 className="mt-1.5 font-display text-3xl sm:text-4xl font-semibold text-[#1C1917]">
              Admin Product Dashboard
            </h1>
            <p className="text-xs sm:text-sm text-[#78716C] mt-0.5">
              Local device inventory · {products.length} total · {availableCount}{' '}
              available on website
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {activeTab === 'products' && (
              <button
                type="button"
                onClick={handleOpenAdd}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#7C2D12] hover:bg-[#9A3412] text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Add Product</span>
              </button>
            )}

            <button
              type="button"
              onClick={lockAdmin}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-[#E7E0D5] bg-white hover:bg-[#F3EFE8] text-xs sm:text-sm font-medium text-[#57534E] cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Lock Admin</span>
            </button>
          </div>
        </div>

        {/* Navigation Tabs (Mobile-Friendly) */}
        <div className="mt-5 flex items-center gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setActiveTab('products')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              activeTab === 'products'
                ? 'bg-[#1C1917] text-white'
                : 'bg-white border border-[#E7E0D5] text-[#57534E] hover:text-[#1C1917]'
            }`}
          >
            <Package className="w-4 h-4" />
            <span>Products ({products.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('backup')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              activeTab === 'backup'
                ? 'bg-[#1C1917] text-white'
                : 'bg-white border border-[#E7E0D5] text-[#57534E] hover:text-[#1C1917]'
            }`}
          >
            <HardDrive className="w-4 h-4" />
            <span>Backup &amp; Restore</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              activeTab === 'settings'
                ? 'bg-[#1C1917] text-white'
                : 'bg-white border border-[#E7E0D5] text-[#57534E] hover:text-[#1C1917]'
            }`}
          >
            <Settings className="w-4 h-4" />
            <span>Shop &amp; Security</span>
          </button>
        </div>

        {toast && (
          <div className="mt-4 px-4 py-2.5 rounded-xl bg-[#F0FDF4] border border-[#BBF7D0] text-sm font-medium text-[#166534]">
            {toast}
          </div>
        )}

        {/* Tab Content */}
        <div className="mt-6">
          {activeTab === 'products' && (
            <div className="space-y-5">
              {/* Search & Filters */}
              <div className="p-4 bg-white border border-[#E7E0D5] rounded-2xl flex flex-col md:flex-row items-stretch md:items-center gap-3">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[#78716C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search by product name, description, or category..."
                    className="w-full pl-9 pr-3 py-2 text-sm bg-[#FAF8F5] border border-[#E7E0D5] rounded-lg focus:outline-none focus:border-[#7C2D12]"
                  />
                </div>

                <div className="grid grid-cols-2 sm:flex items-center gap-2.5">
                  <select
                    value={categoryFilter}
                    onChange={(e) =>
                      setCategoryFilter(
                        e.target.value as 'All' | ProductCategory
                      )
                    }
                    aria-label="Filter by category"
                    className="px-3 py-2 text-xs sm:text-sm bg-[#FAF8F5] border border-[#E7E0D5] rounded-lg focus:outline-none focus:border-[#7C2D12]"
                  >
                    <option value="All">All Categories</option>
                    {PRODUCT_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>

                  <select
                    value={availabilityFilter}
                    onChange={(e) =>
                      setAvailabilityFilter(
                        e.target.value as 'all' | 'available' | 'hidden'
                      )
                    }
                    aria-label="Filter by availability"
                    className="px-3 py-2 text-xs sm:text-sm bg-[#FAF8F5] border border-[#E7E0D5] rounded-lg focus:outline-none focus:border-[#7C2D12]"
                  >
                    <option value="all">All Status</option>
                    <option value="available">Available Only</option>
                    <option value="hidden">Hidden Only</option>
                  </select>
                </div>
              </div>

              {/* Empty State or Product List */}
              {products.length === 0 ? (
                <div className="p-10 bg-white border border-[#E7E0D5] rounded-2xl text-center">
                  <Package
                    className="w-10 h-10 mx-auto text-[#A8A29E] mb-3"
                    strokeWidth={1.25}
                  />
                  <h2 className="font-display text-2xl font-semibold text-[#1C1917]">
                    No Products Added Yet
                  </h2>
                  <p className="mt-1.5 text-sm text-[#57534E] max-w-md mx-auto">
                    Upload your product photos, names, descriptions, and ₹
                    prices here. Everything is stored locally on this device via
                    LocalStorage and IndexedDB.
                  </p>
                  <div className="mt-5 flex flex-wrap justify-center gap-3">
                    <button
                      type="button"
                      onClick={handleOpenAdd}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#7C2D12] hover:bg-[#9A3412] text-white text-sm font-semibold cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Add First Product</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('backup')}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#E7E0D5] bg-[#FAF8F5] hover:bg-[#F3EFE8] text-sm font-medium text-[#1C1917] cursor-pointer"
                    >
                      <HardDrive className="w-4 h-4" />
                      <span>Restore Backup ZIP</span>
                    </button>
                  </div>
                </div>
              ) : filteredProducts.length === 0 ? (
                <div className="p-8 bg-white border border-[#E7E0D5] rounded-2xl text-center">
                  <p className="text-sm font-semibold text-[#1C1917]">
                    No products match your current filter.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearch('');
                      setCategoryFilter('All');
                      setAvailabilityFilter('all');
                    }}
                    className="mt-3 px-4 py-2 rounded-lg border border-[#E7E0D5] text-xs font-semibold text-[#1C1917] hover:bg-[#F3EFE8] cursor-pointer"
                  >
                    Reset Filters
                  </button>
                </div>
              ) : (
                <>
                  {/* Desktop Table */}
                  <div className="hidden lg:block bg-white border border-[#E7E0D5] rounded-2xl overflow-hidden">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-[#E7E0D5] bg-[#FAF8F5] text-xs font-semibold text-[#57534E]">
                          <th className="py-3 px-4">Product</th>
                          <th className="py-3 px-4">Category</th>
                          <th className="py-3 px-4 text-right">Price (₹)</th>
                          <th className="py-3 px-4">Availability</th>
                          <th className="py-3 px-4 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F3EFE8] text-sm">
                        {filteredProducts.map((product) => (
                          <tr
                            key={product.id}
                            className="hover:bg-[#FAF8F5]/70 transition-colors"
                          >
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-3">
                                <div className="w-14 h-11 rounded-lg overflow-hidden bg-[#F3EFE8] border border-[#E7E0D5] shrink-0">
                                  <ProductImage
                                    imageId={product.imageId}
                                    alt={product.name}
                                    className="w-full h-full object-cover"
                                  />
                                </div>
                                <div className="min-w-0 max-w-xs">
                                  <p className="font-semibold text-[#1C1917] truncate">
                                    {product.name}
                                  </p>
                                  <p className="text-xs text-[#78716C] truncate">
                                    {product.description || 'No description'}
                                  </p>
                                </div>
                              </div>
                            </td>

                            <td className="py-3 px-4 text-xs font-medium text-[#57534E]">
                              {product.category}
                            </td>

                            <td className="py-3 px-4 text-right tabular-nums">
                              {editingPriceId === product.id ? (
                                <div className="inline-flex items-center gap-1">
                                  <input
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    value={priceDraft}
                                    onChange={(e) =>
                                      setPriceDraft(e.target.value)
                                    }
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') {
                                        handleCommitPriceEdit(product.id);
                                      } else if (e.key === 'Escape') {
                                        setEditingPriceId(null);
                                      }
                                    }}
                                    className="w-24 px-2 py-1 text-right text-sm border border-[#7C2D12] rounded bg-white"
                                    autoFocus
                                  />
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleCommitPriceEdit(product.id)
                                    }
                                    aria-label="Save price"
                                    className="p-1.5 rounded bg-[#15803D] text-white cursor-pointer"
                                  >
                                    <Check className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleStartPriceEdit(product)}
                                  title="Click to quick-edit price"
                                  className="font-semibold text-[#7C2D12] hover:underline cursor-pointer"
                                >
                                  {formatINR(product.price)}
                                </button>
                              )}
                            </td>

                            <td className="py-3 px-4">
                              <button
                                type="button"
                                onClick={() =>
                                  toggleProductAvailability(product.id)
                                }
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold border transition-colors cursor-pointer ${
                                  product.available
                                    ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#166534]'
                                    : 'bg-[#FAF8F5] border-[#E7E0D5] text-[#78716C]'
                                }`}
                              >
                                {product.available ? (
                                  <>
                                    <Eye className="w-3.5 h-3.5" />
                                    <span>Available</span>
                                  </>
                                ) : (
                                  <>
                                    <EyeOff className="w-3.5 h-3.5" />
                                    <span>Hidden</span>
                                  </>
                                )}
                              </button>
                            </td>

                            <td className="py-3 px-4 text-right">
                              {confirmDeleteId === product.id ? (
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(null)}
                                    className="px-2.5 py-1 rounded border border-[#E7E0D5] text-xs text-[#57534E] hover:bg-[#F3EFE8] cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      void deleteProduct(product.id);
                                      setConfirmDeleteId(null);
                                      showNotice(`Deleted "${product.name}".`);
                                    }}
                                    className="px-2.5 py-1 rounded bg-[#DC2626] text-white text-xs font-semibold hover:bg-[#B91C1C] cursor-pointer"
                                  >
                                    Confirm
                                  </button>
                                </div>
                              ) : (
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => handleOpenEdit(product)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E7E0D5] hover:bg-[#F3EFE8] text-xs font-medium text-[#1C1917] cursor-pointer"
                                  >
                                    <Edit3 className="w-3.5 h-3.5" />
                                    <span>Edit</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setConfirmDeleteId(product.id)
                                    }
                                    aria-label={`Delete ${product.name}`}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E7E0D5] hover:border-[#FECACA] hover:bg-[#FEF2F2] text-xs font-medium text-[#DC2626] cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile / Tablet Card List */}
                  <div className="lg:hidden grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {filteredProducts.map((product) => (
                      <div
                        key={product.id}
                        className="p-3.5 bg-white border border-[#E7E0D5] rounded-xl flex flex-col gap-3"
                      >
                        <div className="flex gap-3">
                          <div className="w-20 h-16 rounded-lg overflow-hidden bg-[#F3EFE8] border border-[#E7E0D5] shrink-0">
                            <ProductImage
                              imageId={product.imageId}
                              alt={product.name}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-[11px] text-[#78716C] truncate">
                              {product.category}
                            </p>
                            <h3 className="text-sm font-semibold text-[#1C1917] truncate">
                              {product.name}
                            </h3>
                            <p className="mt-1 text-base font-semibold text-[#7C2D12] tabular-nums">
                              {formatINR(product.price)}
                            </p>
                          </div>
                        </div>

                        {product.description && (
                          <p className="text-xs text-[#57534E] line-clamp-2">
                            {product.description}
                          </p>
                        )}

                        <div className="pt-2 border-t border-[#F3EFE8] flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              toggleProductAvailability(product.id)
                            }
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                              product.available
                                ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#166534]'
                                : 'bg-[#FAF8F5] border-[#E7E0D5] text-[#78716C]'
                            }`}
                          >
                            {product.available ? (
                              <>
                                <Eye className="w-3.5 h-3.5" />
                                <span>Available</span>
                              </>
                            ) : (
                              <>
                                <EyeOff className="w-3.5 h-3.5" />
                                <span>Hidden</span>
                              </>
                            )}
                          </button>

                          {confirmDeleteId === product.id ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2.5 py-1.5 rounded border border-[#E7E0D5] text-xs text-[#57534E]"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  void deleteProduct(product.id);
                                  setConfirmDeleteId(null);
                                }}
                                className="px-2.5 py-1.5 rounded bg-[#DC2626] text-white text-xs font-semibold"
                              >
                                Delete
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleOpenEdit(product)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#E7E0D5] text-xs font-semibold text-[#1C1917]"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                                <span>Edit</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(product.id)}
                                aria-label={`Delete ${product.name}`}
                                className="p-2 rounded-lg border border-[#E7E0D5] text-[#DC2626]"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}

          {activeTab === 'backup' && <BackupRestorePanel />}

          {activeTab === 'settings' && (
            <form
              onSubmit={handleSaveSettings}
              className="max-w-2xl bg-white border border-[#E7E0D5] rounded-2xl p-6 space-y-4"
            >
              <div>
                <h2 className="font-display text-2xl font-semibold text-[#1C1917]">
                  Shop Details &amp; Local Admin Security
                </h2>
                <p className="text-xs text-[#78716C] mt-0.5">
                  Verified business identity &amp; local browser settings
                </p>
              </div>

              {/* Verified Business Identity (Locked) */}
              <div className="p-4 rounded-xl bg-[#FAF8F5] border border-[#E7E0D5] space-y-2 text-xs sm:text-sm text-[#57534E]">
                <p className="font-semibold text-[#1C1917]">
                  {settings.shopNameHindi} · {settings.shopName}
                </p>
                <p>Proprietor: {settings.proprietor}</p>
                <p>Location: {settings.address}</p>
                <p className="tabular-nums">
                  Primary WhatsApp: {settings.whatsappNumber} · Secondary Phone:{' '}
                  {settings.secondaryPhone}
                </p>
                <p>Instagram: {settings.instagramHandle}</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="set-tagline"
                    className="block text-xs font-medium text-[#57534E] mb-1"
                  >
                    Storefront Tagline
                  </label>
                  <input
                    id="set-tagline"
                    type="text"
                    value={settingsForm.tagline}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        tagline: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E7E0D5] rounded-lg focus:outline-none focus:border-[#7C2D12]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="set-hours"
                    className="block text-xs font-medium text-[#57534E] mb-1"
                  >
                    Business Hours
                  </label>
                  <input
                    id="set-hours"
                    type="text"
                    value={settingsForm.hours}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        hours: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E7E0D5] rounded-lg focus:outline-none focus:border-[#7C2D12]"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-[#E7E0D5]">
                <label
                  htmlFor="set-password"
                  className="block text-xs font-medium text-[#57534E] mb-1"
                >
                  Local Admin Password (Single-Device Browser Lock)
                </label>
                <div className="relative max-w-sm">
                  <input
                    id="set-password"
                    type={showAdminPass ? 'text' : 'password'}
                    value={settingsForm.adminPassword}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        adminPassword: e.target.value,
                      })
                    }
                    className="w-full pl-3 pr-10 py-2 text-sm bg-[#FAF8F5] border border-[#E7E0D5] rounded-lg focus:outline-none focus:border-[#7C2D12]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowAdminPass((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#78716C] cursor-pointer"
                  >
                    {showAdminPass ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
                <p className="mt-1.5 text-xs text-[#78716C] leading-relaxed">
                  Reminder: Browser-only login stores this password in your
                  local browser storage. It is intended for convenient
                  single-device management and is not secure against someone who
                  can access or edit the website files or browser storage.
                </p>
              </div>

              <div className="pt-2 flex items-center gap-3">
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-lg bg-[#7C2D12] hover:bg-[#9A3412] text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  Save Settings
                </button>
                {settingsSaved && (
                  <span className="text-xs font-semibold text-[#15803D]">
                    Settings saved locally.
                  </span>
                )}
              </div>
            </form>
          )}
        </div>
      </div>

      <ProductFormModal
        open={formModalOpen}
        editingProduct={editingProduct}
        onClose={() => setFormModalOpen(false)}
        onSavedNotice={showNotice}
      />
    </div>
  );
};
