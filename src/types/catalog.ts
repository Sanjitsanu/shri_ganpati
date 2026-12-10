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

export interface AdminIdentity {
  slot: 1 | 2 | 3 | 4;
  username: string;
}

export interface AdminActivityEvent {
  id: string;
  slot: 1 | 2 | 3 | 4;
  username: string;
  action: string;
  detail: string;
  timestamp: number;
}

export interface StoredOrderRecord {
  id: string;
  type: 'order' | 'private_space';
  customerName: string;
  customerPhone: string;
  note: string;
  items: Array<{
    name: string;
    category: string;
    quantity: number;
    unitPrice: number;
    subtotal: number;
  }>;
  totalAmount: number;
  status: 'new' | 'confirmed' | 'completed';
  createdAt: number;
}

export interface PrivateSpaceInfo {
  title: string;
  capacityNote: string;
  pricingNote: string;
  slotsNote: string;
  amenities: string[];
  bookingOpen: boolean;
  updatedAt: number;
  updatedBy: string;
}
