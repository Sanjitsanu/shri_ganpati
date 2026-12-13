import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  clearAllImageRecords,
  deleteImageRecord,
  getAllImageRecords,
  getImageStorageStats,
  optimizeImageFile,
  putImageRecord,
} from '../services/imageStore';
import {
  getLocalStorageByteEstimate,
  loadAdminSession,
  loadCart,
  loadCustomerDetails,
  loadProducts,
  loadSettings,
  saveAdminSession,
  saveCart,
  saveCustomerDetails,
  saveProducts,
  saveSettings,
} from '../services/localStore';
import {
  CartItem,
  CustomerDetails,
  Product,
  ProductCategory,
  ShopSettings,
  StorageStats,
} from '../types/catalog';

export interface ProductInput {
  name: string;
  price: number;
  description: string;
  category: ProductCategory;
  available: boolean;
  imageFile?: File | null;
  removeExistingImage?: boolean;
}

interface StoreContextValue {
  products: Product[];
  availableProducts: Product[];
  settings: ShopSettings;
  cart: CartItem[];
  customer: CustomerDetails;
  isAdminUnlocked: boolean;
  imageUrls: Record<string, string>;
  imagesReady: boolean;
  storageStats: StorageStats;
  refreshStorageStats: () => Promise<void>;
  unlockAdmin: (password: string) => boolean;
  lockAdmin: () => void;
  updateSettings: (next: ShopSettings) => void;
  addProduct: (input: ProductInput) => Promise<Product>;
  updateProduct: (id: string, input: ProductInput) => Promise<Product | null>;
  deleteProduct: (id: string) => Promise<void>;
  toggleProductAvailability: (id: string) => void;
  quickUpdatePrice: (id: string, price: number) => void;
  replaceAllProductsFromBackup: (
    nextProducts: Product[],
    nextSettings?: Partial<ShopSettings> | null
  ) => Promise<void>;
  mergeProductsFromBackup: (nextProducts: Product[]) => Promise<void>;
  addToCart: (productId: string, quantity: number) => void;
  updateCartQuantity: (productId: string, quantity: number) => void;
  removeFromCart: (productId: string) => void;
  clearCart: () => void;
  updateCustomer: (details: CustomerDetails) => void;
  clearCatalogCompletely: () => Promise<void>;
}

const StoreContext = createContext<StoreContextValue | null>(null);

function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [products, setProducts] = useState<Product[]>(() => loadProducts());
  const [settings, setSettings] = useState<ShopSettings>(() => loadSettings());
  const [cart, setCart] = useState<CartItem[]>(() => loadCart());
  const [customer, setCustomer] = useState<CustomerDetails>(() =>
    loadCustomerDetails()
  );
  const [isAdminUnlocked, setIsAdminUnlocked] = useState<boolean>(() =>
    loadAdminSession()
  );
  const [imageUrls, setImageUrls] = useState<Record<string, string>>({});
  const [imagesReady, setImagesReady] = useState<boolean>(false);
  const [storageStats, setStorageStats] = useState<StorageStats>({
    imageCount: 0,
    imageTotalBytes: 0,
    localStorageBytes: getLocalStorageByteEstimate(),
  });

  const refreshImageUrls = useCallback(async () => {
    try {
      const records = await getAllImageRecords();
      setImageUrls((prev) => {
        Object.values(prev).forEach((url) => URL.revokeObjectURL(url));
        const next: Record<string, string> = {};
        for (const rec of records) {
          if (rec.blob) {
            next[rec.id] = URL.createObjectURL(rec.blob);
          }
        }
        return next;
      });
    } catch (err) {
      console.error('Failed to load product images from IndexedDB:', err);
    } finally {
      setImagesReady(true);
    }
  }, []);

  const refreshStorageStats = useCallback(async () => {
    try {
      const stats = await getImageStorageStats();
      setStorageStats({
        imageCount: stats.count,
        imageTotalBytes: stats.totalBytes,
        localStorageBytes: getLocalStorageByteEstimate(),
      });
    } catch {
      setStorageStats((prev) => ({
        ...prev,
        localStorageBytes: getLocalStorageByteEstimate(),
      }));
    }
  }, []);

  useEffect(() => {
    void refreshImageUrls();
    void refreshStorageStats();

    return () => {
      setImageUrls((prev) => {
        Object.values(prev).forEach((url) => URL.revokeObjectURL(url));
        return {};
      });
    };
  }, [refreshImageUrls, refreshStorageStats]);

  // Persist products to LocalStorage whenever changed
  useEffect(() => {
    saveProducts(products);
    setStorageStats((prev) => ({
      ...prev,
      localStorageBytes: getLocalStorageByteEstimate(),
    }));
  }, [products]);

  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  useEffect(() => {
    saveCart(cart);
  }, [cart]);

  useEffect(() => {
    saveCustomerDetails(customer);
  }, [customer]);

  // Prune cart items if a product was deleted or disabled
  useEffect(() => {
    const validIds = new Set(
      products.filter((p) => p.available).map((p) => p.id)
    );
    setCart((prev) => {
      const filtered = prev.filter((item) => validIds.has(item.productId));
      return filtered.length === prev.length ? prev : filtered;
    });
  }, [products]);

  const availableProducts = useMemo(
    () => products.filter((p) => p.available),
    [products]
  );

  const unlockAdmin = useCallback(
    (password: string) => {
      const valid = password === settings.adminPassword;
      if (valid) {
        setIsAdminUnlocked(true);
        saveAdminSession(true);
      }
      return valid;
    },
    [settings.adminPassword]
  );

  const lockAdmin = useCallback(() => {
    setIsAdminUnlocked(false);
    saveAdminSession(false);
  }, []);

  const updateSettings = useCallback((next: ShopSettings) => {
    setSettings(next);
  }, []);

  const addProduct = useCallback(
    async (input: ProductInput): Promise<Product> => {
      const now = Date.now();
      let imageId: string | null = null;

      if (input.imageFile) {
        const optimized = await optimizeImageFile(input.imageFile);
        imageId = generateId('img');
        await putImageRecord({
          id: imageId,
          blob: optimized.blob,
          mimeType: optimized.mimeType,
          fileName: optimized.fileName,
          sizeBytes: optimized.blob.size,
          updatedAt: now,
        });
        const newUrl = URL.createObjectURL(optimized.blob);
        setImageUrls((prev) => ({ ...prev, [imageId!]: newUrl }));
      }

      const product: Product = {
        id: generateId('prod'),
        name: input.name.trim(),
        price: Math.round(Number(input.price) * 100) / 100,
        description: input.description.trim(),
        category: input.category,
        imageId,
        available: input.available,
        createdAt: now,
        updatedAt: now,
      };

      setProducts((prev) => [product, ...prev]);
      await refreshStorageStats();
      return product;
    },
    [refreshStorageStats]
  );

  const updateProduct = useCallback(
    async (id: string, input: ProductInput): Promise<Product | null> => {
      const existing = products.find((p) => p.id === id);
      if (!existing) return null;

      const now = Date.now();
      let nextImageId = existing.imageId;

      if (input.removeExistingImage && existing.imageId && !input.imageFile) {
        await deleteImageRecord(existing.imageId);
        setImageUrls((prev) => {
          const copy = { ...prev };
          if (copy[existing.imageId!]) {
            URL.revokeObjectURL(copy[existing.imageId!]);
            delete copy[existing.imageId!];
          }
          return copy;
        });
        nextImageId = null;
      }

      if (input.imageFile) {
        const optimized = await optimizeImageFile(input.imageFile);
        const newImageId = existing.imageId || generateId('img');
        await putImageRecord({
          id: newImageId,
          blob: optimized.blob,
          mimeType: optimized.mimeType,
          fileName: optimized.fileName,
          sizeBytes: optimized.blob.size,
          updatedAt: now,
        });
        const newUrl = URL.createObjectURL(optimized.blob);
        setImageUrls((prev) => {
          const copy = { ...prev };
          if (copy[newImageId]) {
            URL.revokeObjectURL(copy[newImageId]);
          }
          copy[newImageId] = newUrl;
          return copy;
        });
        nextImageId = newImageId;
      }

      const updated: Product = {
        ...existing,
        name: input.name.trim(),
        price: Math.round(Number(input.price) * 100) / 100,
        description: input.description.trim(),
        category: input.category,
        imageId: nextImageId,
        available: input.available,
        updatedAt: now,
      };

      setProducts((prev) => prev.map((p) => (p.id === id ? updated : p)));
      await refreshStorageStats();
      return updated;
    },
    [products, refreshStorageStats]
  );

  const deleteProduct = useCallback(
    async (id: string) => {
      const target = products.find((p) => p.id === id);
      setProducts((prev) => prev.filter((p) => p.id !== id));

      if (target?.imageId) {
        // Only remove image from IndexedDB if no other product references it
        const stillUsed = products.some(
          (p) => p.id !== id && p.imageId === target.imageId
        );
        if (!stillUsed) {
          await deleteImageRecord(target.imageId);
          setImageUrls((prev) => {
            const copy = { ...prev };
            if (copy[target.imageId!]) {
              URL.revokeObjectURL(copy[target.imageId!]);
              delete copy[target.imageId!];
            }
            return copy;
          });
        }
      }
      await refreshStorageStats();
    },
    [products, refreshStorageStats]
  );

  const toggleProductAvailability = useCallback((id: string) => {
    setProducts((prev) =>
      prev.map((p) =>
        p.id === id ? { ...p, available: !p.available, updatedAt: Date.now() } : p
      )
    );
  }, []);

  const quickUpdatePrice = useCallback((id: string, price: number) => {
    if (!Number.isFinite(price) || price < 0) return;
    setProducts((prev) =>
      prev.map((p) =>
        p.id === id
          ? {
              ...p,
              price: Math.round(price * 100) / 100,
              updatedAt: Date.now(),
            }
          : p
      )
    );
  }, []);

  const replaceAllProductsFromBackup = useCallback(
    async (
      nextProducts: Product[],
      nextSettings?: Partial<ShopSettings> | null
    ) => {
      setProducts(nextProducts);
      if (nextSettings) {
        setSettings((prev) => ({
          ...prev,
          tagline: nextSettings.tagline?.trim() || prev.tagline,
          hours: nextSettings.hours?.trim() || prev.hours,
          adminPassword: nextSettings.adminPassword || prev.adminPassword,
        }));
      }
      await refreshImageUrls();
      await refreshStorageStats();
    },
    [refreshImageUrls, refreshStorageStats]
  );

  const mergeProductsFromBackup = useCallback(
    async (nextProducts: Product[]) => {
      setProducts(nextProducts);
      await refreshImageUrls();
      await refreshStorageStats();
    },
    [refreshImageUrls, refreshStorageStats]
  );

  const clearCatalogCompletely = useCallback(async () => {
    setProducts([]);
    setCart([]);
    await clearAllImageRecords();
    setImageUrls((prev) => {
      Object.values(prev).forEach((url) => URL.revokeObjectURL(url));
      return {};
    });
    await refreshStorageStats();
  }, [refreshStorageStats]);

  const addToCart = useCallback((productId: string, quantity: number) => {
    const qty = Math.max(1, Math.floor(quantity));
    setCart((prev) => {
      const existing = prev.find((i) => i.productId === productId);
      if (existing) {
        return prev.map((i) =>
          i.productId === productId ? { ...i, quantity: i.quantity + qty } : i
        );
      }
      return [...prev, { productId, quantity: qty }];
    });
  }, []);

  const updateCartQuantity = useCallback((productId: string, quantity: number) => {
    if (quantity <= 0) {
      setCart((prev) => prev.filter((i) => i.productId !== productId));
      return;
    }
    setCart((prev) =>
      prev.map((i) =>
        i.productId === productId ? { ...i, quantity: Math.floor(quantity) } : i
      )
    );
  }, []);

  const removeFromCart = useCallback((productId: string) => {
    setCart((prev) => prev.filter((i) => i.productId !== productId));
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
  }, []);

  const updateCustomer = useCallback((details: CustomerDetails) => {
    setCustomer(details);
  }, []);

  const value: StoreContextValue = {
    products,
    availableProducts,
    settings,
    cart,
    customer,
    isAdminUnlocked,
    imageUrls,
    imagesReady,
    storageStats,
    refreshStorageStats,
    unlockAdmin,
    lockAdmin,
    updateSettings,
    addProduct,
    updateProduct,
    deleteProduct,
    toggleProductAvailability,
    quickUpdatePrice,
    replaceAllProductsFromBackup,
    mergeProductsFromBackup,
    addToCart,
    updateCartQuantity,
    removeFromCart,
    clearCart,
    updateCustomer,
    clearCatalogCompletely,
  };

  return (
    <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
  );
};

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error('useStore must be used inside StoreProvider');
  }
  return ctx;
}
