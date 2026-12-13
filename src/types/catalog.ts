export const PRODUCT_CATEGORIES = [
  'Cakes & Customized Cakes',
  'Sweets & Dairy Products',
  'Snacks & Cold Drinks',
  'Chocolates',
  'Birthday Celebration Items',
  'Private Space Booking',
] as const;

export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number];

export interface Product {
  id: string;
  name: string;
  price: number;
  description: string;
  category: ProductCategory;
  imageId: string | null;
  available: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface CartItem {
  productId: string;
  quantity: number;
}

export interface CustomerDetails {
  name: string;
  phone: string;
  note: string;
}

export interface ShopSettings {
  shopName: string;
  shopNameHindi: string;
  proprietor: string;
  tagline: string;
  whatsappNumber: string;
  secondaryPhone: string;
  address: string;
  instagramHandle: string;
  instagramUrl: string;
  hours: string;
  adminPassword: string;
}

export interface ImageRecord {
  id: string;
  blob: Blob;
  mimeType: string;
  fileName: string;
  sizeBytes: number;
  updatedAt: number;
}

export interface StorageStats {
  imageCount: number;
  imageTotalBytes: number;
  localStorageBytes: number;
}
