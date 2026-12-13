import {
  CartItem,
  CustomerDetails,
  PRODUCT_CATEGORIES,
  Product,
  ProductCategory,
  ShopSettings,
} from '../types/catalog';

const PRODUCTS_KEY = 'sgcp_products_v1';
const SETTINGS_KEY = 'sgcp_settings_v2';
const LEGACY_SETTINGS_KEY = 'sgcp_settings_v1';
const CART_KEY = 'sgcp_cart_v1';
const CUSTOMER_KEY = 'sgcp_customer_v1';
const ADMIN_SESSION_KEY = 'sgcp_admin_unlocked_v1';

export const BUSINESS_INFO = {
  nameHindi: 'श्री गणपति केक पैलेश',
  nameEnglish: 'SHRI GANPATI CAKE PALACE',
  proprietor: 'शुभम कुमार',
  location: 'संगत मोड़, रजौली, बिहार, भारत (Sangat Mod, Rajoli, Bihar, India)',
  mapsQuery: 'SHRI GANPATI CAKE PALACE, Sangat Mod, Rajoli, Bihar, India',
  primaryWhatsApp: '+919631641077',
  secondaryPhone: '+918862840983',
  instagramHandle: '@ganpati_cake',
  instagramUrl: 'https://www.instagram.com/ganpati_cake/',
} as const;

export const DEFAULT_WHATSAPP_NUMBER = BUSINESS_INFO.primaryWhatsApp;
export const DEFAULT_ADMIN_PASSWORD = 'ganpati2026';

export const DEFAULT_SETTINGS: ShopSettings = {
  shopName: BUSINESS_INFO.nameEnglish,
  shopNameHindi: BUSINESS_INFO.nameHindi,
  proprietor: BUSINESS_INFO.proprietor,
  tagline: 'Freshly Crafted Cakes, Pure Mithai, Chocolates & Private Celebration Lounge',
  whatsappNumber: BUSINESS_INFO.primaryWhatsApp,
  secondaryPhone: BUSINESS_INFO.secondaryPhone,
  address: BUSINESS_INFO.location,
  instagramHandle: BUSINESS_INFO.instagramHandle,
  instagramUrl: BUSINESS_INFO.instagramUrl,
  hours: 'Open Daily · 8:30 AM – 10:00 PM',
  adminPassword: DEFAULT_ADMIN_PASSWORD,
};

function isValidCategory(value: unknown): value is ProductCategory {
  return typeof value === 'string' && (PRODUCT_CATEGORIES as readonly string[]).includes(value);
}

export function sanitizeProduct(raw: unknown): Product | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Record<string, unknown>;
  const id = typeof item.id === 'string' && item.id.trim() ? item.id.trim() : '';
  const name = typeof item.name === 'string' ? item.name.trim() : '';
  const priceNum = Number(item.price);
  if (!id || !name || !Number.isFinite(priceNum) || priceNum < 0) return null;

  return {
    id,
    name,
    price: Math.round(priceNum * 100) / 100,
    description: typeof item.description === 'string' ? item.description.trim() : '',
    category: isValidCategory(item.category) ? item.category : 'Cakes & Customized Cakes',
    imageId: typeof item.imageId === 'string' && item.imageId.trim() ? item.imageId : null,
    available: typeof item.available === 'boolean' ? item.available : true,
    createdAt: typeof item.createdAt === 'number' ? item.createdAt : Date.now(),
    updatedAt: typeof item.updatedAt === 'number' ? item.updatedAt : Date.now(),
  };
}

export function loadProducts(): Product[] {
  try {
    const raw = localStorage.getItem(PRODUCTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map(sanitizeProduct).filter((p): p is Product => p !== null);
  } catch {
    return [];
  }
}

export function saveProducts(products: Product[]): void {
  // Never store base64 images in localStorage; only lightweight metadata
  const stripped = products.map((p) => ({
    id: p.id,
    name: p.name,
    price: p.price,
    description: p.description,
    category: p.category,
    imageId: p.imageId,
    available: p.available,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  }));
  localStorage.setItem(PRODUCTS_KEY, JSON.stringify(stripped));
}

export function loadSettings(): ShopSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) {
      const legacyRaw = localStorage.getItem(LEGACY_SETTINGS_KEY);
      if (legacyRaw) {
        try {
          const legacy = JSON.parse(legacyRaw) as Partial<ShopSettings>;
          return {
            ...DEFAULT_SETTINGS,
            adminPassword: legacy.adminPassword || DEFAULT_SETTINGS.adminPassword,
          };
        } catch {
          return DEFAULT_SETTINGS;
        }
      }
      return DEFAULT_SETTINGS;
    }
    const parsed = JSON.parse(raw) as Partial<ShopSettings>;
    return {
      shopName: BUSINESS_INFO.nameEnglish,
      shopNameHindi: BUSINESS_INFO.nameHindi,
      proprietor: BUSINESS_INFO.proprietor,
      tagline: parsed.tagline?.trim() || DEFAULT_SETTINGS.tagline,
      whatsappNumber: BUSINESS_INFO.primaryWhatsApp,
      secondaryPhone: BUSINESS_INFO.secondaryPhone,
      address: BUSINESS_INFO.location,
      instagramHandle: BUSINESS_INFO.instagramHandle,
      instagramUrl: BUSINESS_INFO.instagramUrl,
      hours: parsed.hours?.trim() || DEFAULT_SETTINGS.hours,
      adminPassword: parsed.adminPassword || DEFAULT_SETTINGS.adminPassword,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: ShopSettings): void {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

export function loadCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(CART_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is CartItem =>
        Boolean(item) &&
        typeof item.productId === 'string' &&
        typeof item.quantity === 'number' &&
        item.quantity > 0
    );
  } catch {
    return [];
  }
}

export function saveCart(items: CartItem[]): void {
  localStorage.setItem(CART_KEY, JSON.stringify(items));
}

export function loadCustomerDetails(): CustomerDetails {
  try {
    const raw = localStorage.getItem(CUSTOMER_KEY);
    if (!raw) return { name: '', phone: '', note: '' };
    const parsed = JSON.parse(raw) as Partial<CustomerDetails>;
    return {
      name: typeof parsed.name === 'string' ? parsed.name : '',
      phone: typeof parsed.phone === 'string' ? parsed.phone : '',
      note: typeof parsed.note === 'string' ? parsed.note : '',
    };
  } catch {
    return { name: '', phone: '', note: '' };
  }
}

export function saveCustomerDetails(details: CustomerDetails): void {
  localStorage.setItem(CUSTOMER_KEY, JSON.stringify(details));
}

export function loadAdminSession(): boolean {
  try {
    return sessionStorage.getItem(ADMIN_SESSION_KEY) === 'true';
  } catch {
    return false;
  }
}

export function saveAdminSession(unlocked: boolean): void {
  try {
    if (unlocked) {
      sessionStorage.setItem(ADMIN_SESSION_KEY, 'true');
    } else {
      sessionStorage.removeItem(ADMIN_SESSION_KEY);
    }
  } catch {
    // ignore sessionStorage restrictions
  }
}

export function getLocalStorageByteEstimate(): number {
  try {
    let total = 0;
    for (const key of [PRODUCTS_KEY, SETTINGS_KEY, CART_KEY, CUSTOMER_KEY]) {
      const val = localStorage.getItem(key);
      if (val) {
        total += (key.length + val.length) * 2;
      }
    }
    return total;
  } catch {
    return 0;
  }
}
