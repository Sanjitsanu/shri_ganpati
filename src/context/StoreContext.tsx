import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  fetchAuthStatus,
  fetchPublicPrivateSpaceApi,
  loginAdminApi,
  logoutAdminApi,
  recordActivityApi,
  setupAdminAccountsApi,
  verifySessionApi,
} from '../services/adminApi';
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
  loadCart,
  loadCustomerDetails,
  loadProducts,
  loadSettings,
  saveCart,
  saveCustomerDetails,
  saveProducts,
  saveSettings,
} from '../services/localStore';
import {
  AdminIdentity,
  CartItem,
  CustomerDetails,
  PrivateSpaceInfo,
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

const DEFAULT_PRIVATE_SPACE_FALLBACK: PrivateSpaceInfo = {
  title: 'Private Celebration Lounge',
  capacityNote: 'Comfortable seating for intimate family & birthday gatherings',
  pricingNote: 'Custom cake, snack platters & lounge booking packages available',
  slotsNote: 'Daily celebration slots · Morning, Afternoon & Evening',
  amenities: [
    'Sofa & table seating area',
    'Custom cake & snack counter service',
    'Birthday decor friendly space',
  ],
  bookingOpen: true,
  updatedAt: Date.now(),
  updatedBy: 'System',
};

interface StoreContextValue {
  products: Product[];
  availableProducts: Product[];
  settings: ShopSettings;
  cart: CartItem[];
  customer: CustomerDetails;
  privateSpaceInfo: PrivateSpaceInfo;
  setPrivateSpaceInfo: React.Dispatch<React.SetStateAction<PrivateSpaceInfo>>;
  // Server-backed Admin Auth (held strictly in JS memory, never localStorage)
  authLoading: boolean;
  storageConfigured: boolean;
  storageError: string | null;
  authConfigured: boolean;
  adminUser: AdminIdentity | null;
  authToken: string | null;
  sessionExpiredNotice: string;
  clearSessionExpiredNotice: () => void;
  refreshAuthStatus: () => Promise<void>;
  setupAdminAccounts: (
    accounts: Array<{ username: string; password: string }>
  ) => Promise<void>;
  loginAdmin: (username: string, password: string) => Promise<AdminIdentity>;
  logoutAdmin: (expired?: boolean) => Promise<void>;
  handleUnauthorized: () => void;
  logAdminAction: (action: string, detail: string) => void;
  // Light & Dark Theme
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  // Local image & catalog management
  imageUrls: Record<string, string>;
  imagesReady: boolean;
  storageStats: StorageStats;
  refreshStorageStats: () => Promise<void>;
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
  const [privateSpaceInfo, setPrivateSpaceInfo] = useState<PrivateSpaceInfo>(
    DEFAULT_PRIVATE_SPACE_FALLBACK
  );

  // Server auth state in JS memory only
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [storageConfigured, setStorageConfigured] = useState<boolean>(true);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [authConfigured, setAuthConfigured] = useState<boolean>(true);
  const [adminUser, setAdminUser] = useState<AdminIdentity | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [inactivityTimeoutMs, setInactivityTimeoutMs] = useState<number>(
    15 * 60 * 1000
  );
  const [sessionExpiredNotice, setSessionExpiredNotice] = useState<string>('');
  const lastActivityRef = useRef<number>(Date.now());

  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      return localStorage.getItem('sgcp_theme_v1') === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem('sgcp_theme_v1', theme);
    } catch {
      // Ignore storage quota errors for theme preference
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const [imageUrls, setImageUrls] = useState<Record<string, string>>({});
  const [imagesReady, setImagesReady] = useState<boolean>(false);
  const [storageStats, setStorageStats] = useState<StorageStats>({
    imageCount: 0,
    imageTotalBytes: 0,
    localStorageBytes: getLocalStorageByteEstimate(),
  });

  const refreshAuthStatus = useCallback(async () => {
    try {
      const status = await fetchAuthStatus(authToken);
      setStorageConfigured(status.storageConfigured !== false);
      setStorageError(status.storageError || null);
      setAuthConfigured(status.configured);
      setInactivityTimeoutMs(status.inactivityTimeoutMs || 15 * 60 * 1000);
      if (status.authenticated && status.admin && authToken) {
        setAdminUser(status.admin);
      } else {
        setAdminUser(null);
        setAuthToken(null);
      }
    } catch (err) {
      // Keep fail-closed state on network or storage configuration error
      setStorageConfigured(false);
      setStorageError(
        err instanceof Error && err.message
          ? err.message
          : 'Could not reach authentication server or persistent session storage is not configured.'
      );
      setAdminUser(null);
      setAuthToken(null);
    } finally {
      setAuthLoading(false);
    }
  }, [authToken]);

  useEffect(() => {
    const cleanPath = (window.location.pathname || '/').replace(/\/+$/, '') || '/';
    const isAdminRoute =
      cleanPath === '/owner-access' ||
      cleanPath === '/owner-dashboard' ||
      cleanPath.startsWith('/owner-dashboard/') ||
      cleanPath === '/admin' ||
      cleanPath.startsWith('/admin/');

    if (isAdminRoute) {
      void refreshAuthStatus();
    } else {
      setAuthLoading(false);
    }

    void fetchPublicPrivateSpaceApi()
      .then((info) => setPrivateSpaceInfo(info))
      .catch(() => {});
  }, []); // initial boot only

  const logoutAdmin = useCallback(
    async (expired = false) => {
      const tokenToRevoke = authToken;
      setAuthToken(null);
      setAdminUser(null);
      if (expired) {
        setSessionExpiredNotice(
          'Your admin session expired due to inactivity. Please log in again.'
        );
      } else {
        setSessionExpiredNotice('');
      }
      await logoutAdminApi(tokenToRevoke);
    },
    [authToken]
  );

  const handleUnauthorized = useCallback(() => {
    setAuthToken(null);
    setAdminUser(null);
    setSessionExpiredNotice(
      'Your admin session expired or is invalid. Please log in again.'
    );
  }, []);

  // Track user activity & enforce automatic inactivity expiration
  useEffect(() => {
    if (!authToken || !adminUser) return;

    lastActivityRef.current = Date.now();
    const markActive = () => {
      lastActivityRef.current = Date.now();
    };

    const events = ['mousemove', 'keydown', 'click', 'touchstart', 'scroll'];
    events.forEach((evt) =>
      window.addEventListener(evt, markActive, { passive: true })
    );

    const idleCheckTimer = window.setInterval(() => {
      if (Date.now() - lastActivityRef.current >= inactivityTimeoutMs) {
        void logoutAdmin(true);
      }
    }, 15_000);

    const serverVerifyTimer = window.setInterval(() => {
      void verifySessionApi(authToken).then((valid) => {
        if (!valid) {
          handleUnauthorized();
        }
      });
    }, 60_000);

    return () => {
      events.forEach((evt) => window.removeEventListener(evt, markActive));
      window.clearInterval(idleCheckTimer);
      window.clearInterval(serverVerifyTimer);
    };
  }, [authToken, adminUser, inactivityTimeoutMs, logoutAdmin, handleUnauthorized]);

  const setupAdminAccounts = useCallback(
    async (accounts: Array<{ username: string; password: string }>) => {
      await setupAdminAccountsApi(accounts);
      setAuthConfigured(true);
    },
    []
  );

  const loginAdmin = useCallback(
    async (username: string, password: string): Promise<AdminIdentity> => {
      const res = await loginAdminApi(username, password);
      setAuthToken(res.token);
      setAdminUser(res.admin);
      setInactivityTimeoutMs(res.inactivityTimeoutMs || 15 * 60 * 1000);
      setSessionExpiredNotice('');
      lastActivityRef.current = Date.now();
      return res.admin;
    },
    []
  );

  const logAdminAction = useCallback(
    (action: string, detail: string) => {
      if (!authToken) return;
      void recordActivityApi(authToken, action, detail);
    },
    [authToken]
  );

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

  const updateSettings = useCallback(
    (next: ShopSettings) => {
      if (!authToken || !adminUser) return;
      setSettings(next);
      logAdminAction('SETTINGS_UPDATE', 'Updated storefront tagline/hours');
    },
    [authToken, adminUser, logAdminAction]
  );

  const addProduct = useCallback(
    async (input: ProductInput): Promise<Product> => {
      if (!authToken || !adminUser) {
        throw new Error('Admin authentication required.');
      }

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
      logAdminAction('ADD_PRODUCT', `Added "${product.name}" (${product.category})`);
      return product;
    },
    [authToken, adminUser, refreshStorageStats, logAdminAction]
  );

  const updateProduct = useCallback(
    async (id: string, input: ProductInput): Promise<Product | null> => {
      if (!authToken || !adminUser) {
        throw new Error('Admin authentication required.');
      }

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
      logAdminAction('EDIT_PRODUCT', `Edited "${updated.name}"`);
      return updated;
    },
    [authToken, adminUser, products, refreshStorageStats, logAdminAction]
  );

  const deleteProduct = useCallback(
    async (id: string) => {
      if (!authToken || !adminUser) {
        throw new Error('Admin authentication required.');
      }

      const target = products.find((p) => p.id === id);
      setProducts((prev) => prev.filter((p) => p.id !== id));

      if (target?.imageId) {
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
      if (target) {
        logAdminAction('DELETE_PRODUCT', `Deleted "${target.name}"`);
      }
    },
    [authToken, adminUser, products, refreshStorageStats, logAdminAction]
  );

  const toggleProductAvailability = useCallback(
    (id: string) => {
      if (!authToken || !adminUser) return;
      const target = products.find((p) => p.id === id);
      setProducts((prev) =>
        prev.map((p) =>
          p.id === id
            ? { ...p, available: !p.available, updatedAt: Date.now() }
            : p
        )
      );
      if (target) {
        logAdminAction(
          'TOGGLE_AVAILABILITY',
          `Marked "${target.name}" as ${!target.available ? 'Available' : 'Hidden'}`
        );
      }
    },
    [authToken, adminUser, products, logAdminAction]
  );

  const quickUpdatePrice = useCallback(
    (id: string, price: number) => {
      if (!authToken || !adminUser) return;
      if (!Number.isFinite(price) || price < 0) return;
      const target = products.find((p) => p.id === id);
      const cleanPrice = Math.round(price * 100) / 100;
      setProducts((prev) =>
        prev.map((p) =>
          p.id === id ? { ...p, price: cleanPrice, updatedAt: Date.now() } : p
        )
      );
      if (target) {
        logAdminAction(
          'UPDATE_PRICE',
          `Updated price of "${target.name}" to ₹${cleanPrice}`
        );
      }
    },
    [authToken, adminUser, products, logAdminAction]
  );

  const replaceAllProductsFromBackup = useCallback(
    async (
      nextProducts: Product[],
      nextSettings?: Partial<ShopSettings> | null
    ) => {
      if (!authToken || !adminUser) {
        throw new Error('Admin authentication required.');
      }
      setProducts(nextProducts);
      if (nextSettings) {
        setSettings((prev) => ({
          ...prev,
          tagline: nextSettings.tagline?.trim() || prev.tagline,
          hours: nextSettings.hours?.trim() || prev.hours,
        }));
      }
      await refreshImageUrls();
      await refreshStorageStats();
      logAdminAction(
        'BACKUP_RESTORE',
        `Replaced catalog from backup (${nextProducts.length} products)`
      );
    },
    [authToken, adminUser, refreshImageUrls, refreshStorageStats, logAdminAction]
  );

  const mergeProductsFromBackup = useCallback(
    async (nextProducts: Product[]) => {
      if (!authToken || !adminUser) {
        throw new Error('Admin authentication required.');
      }
      setProducts(nextProducts);
      await refreshImageUrls();
      await refreshStorageStats();
      logAdminAction(
        'BACKUP_RESTORE',
        `Merged catalog from backup (${nextProducts.length} total products)`
      );
    },
    [authToken, adminUser, refreshImageUrls, refreshStorageStats, logAdminAction]
  );

  const clearCatalogCompletely = useCallback(async () => {
    if (!authToken || !adminUser) {
      throw new Error('Admin authentication required.');
    }
    setProducts([]);
    setCart([]);
    await clearAllImageRecords();
    setImageUrls((prev) => {
      Object.values(prev).forEach((url) => URL.revokeObjectURL(url));
      return {};
    });
    await refreshStorageStats();
    logAdminAction('CLEAR_CATALOG', 'Cleared all local products and images');
  }, [authToken, adminUser, refreshStorageStats, logAdminAction]);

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

  const updateCartQuantity = useCallback(
    (productId: string, quantity: number) => {
      if (quantity <= 0) {
        setCart((prev) => prev.filter((i) => i.productId !== productId));
        return;
      }
      setCart((prev) =>
        prev.map((i) =>
          i.productId === productId ? { ...i, quantity: Math.floor(quantity) } : i
        )
      );
    },
    []
  );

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
    privateSpaceInfo,
    setPrivateSpaceInfo,
    authLoading,
    storageConfigured,
    storageError,
    authConfigured,
    adminUser,
    authToken,
    sessionExpiredNotice,
    clearSessionExpiredNotice: () => setSessionExpiredNotice(''),
    refreshAuthStatus,
    setupAdminAccounts,
    loginAdmin,
    logoutAdmin,
    handleUnauthorized,
    logAdminAction,
    theme,
    toggleTheme,
    imageUrls,
    imagesReady,
    storageStats,
    refreshStorageStats,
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
