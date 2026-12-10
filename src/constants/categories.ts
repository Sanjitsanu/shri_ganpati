import { ProductCategory } from '../types/catalog';

export interface CategorySectionMeta {
  id: string;
  name: ProductCategory;
  shortLabel: string;
  eyebrow: string;
  headline: string;
  description: string;
  highlights: string[];
}

export const CATEGORY_SECTIONS: CategorySectionMeta[] = [
  {
    id: 'cakes-customized',
    name: 'Cakes & Customized Cakes',
    shortLabel: 'Cakes',
    eyebrow: '01. Signature Patisserie',
    headline: 'Artisanal & Custom Theme Cakes',
    description:
      'Freshly baked sponge layers, delicate whipped cream, fondant artistry, photo cakes, and multi-tier celebration centerpieces tailored to your occasion.',
    highlights: ['Eggless options available', 'Custom themes & flavors', 'Same-day classic cakes'],
  },
  {
    id: 'sweets-dairy',
    name: 'Sweets & Dairy Products',
    shortLabel: 'Sweets & Dairy',
    eyebrow: '02. Pure Mithai House',
    headline: 'Traditional Sweets & Fresh Dairy',
    description:
      'Crafted daily using pure desi ghee, rich khoya, saffron, and hand-picked dry fruits—alongside fresh paneer, curd, and festive gift hampers.',
    highlights: ['Pure desi ghee preparation', 'Festive dry-fruit boxes', 'Daily fresh dairy'],
  },
  {
    id: 'snacks-drinks',
    name: 'Snacks & Cold Drinks',
    shortLabel: 'Snacks & Drinks',
    eyebrow: '03. Savory Counter',
    headline: 'Crispy Snacks & Chilled Beverages',
    description:
      'Hot puffs, samosas, sandwiches, namkeen assortments, and chilled beverages to pair with every tea-time gathering or celebration table.',
    highlights: ['Freshly baked savories', 'Party snack platters', 'Chilled cold drinks'],
  },
  {
    id: 'chocolates',
    name: 'Chocolates',
    shortLabel: 'Chocolates',
    eyebrow: '04. Cocoa Atelier',
    headline: 'Handcrafted Chocolates & Gift Packs',
    description:
      'Velvety truffles, roasted nut pralines, assorted chocolate hampers, and festive gift boxes finished for gifting and sweet cravings.',
    highlights: ['Artisan truffles & pralines', 'Curated gift hampers', 'Custom ribbon packing'],
  },
  {
    id: 'birthday-items',
    name: 'Birthday Celebration Items',
    shortLabel: 'Birthday Items',
    eyebrow: '05. Party Essentials',
    headline: 'Birthday Decor & Celebration Kits',
    description:
      'Everything needed to dress the celebration table—candles, sparklers, foil balloons, cake toppers, banners, party poppers, and return-gift packs.',
    highlights: ['Number & sparkler candles', 'Foil balloons & banners', 'Cake toppers & poppers'],
  },
  {
    id: 'private-space',
    name: 'Private Space Booking',
    shortLabel: 'Private Space',
    eyebrow: '06. Celebration Lounge',
    headline: 'Private Party & Celebration Hall',
    description:
      'Reserve our cozy, dedicated celebration lounge for birthdays, anniversaries, cake-cutting surprises, and intimate family get-togethers.',
    highlights: ['Decorated seating space', 'Cake & snack packages', 'Hourly & event slots'],
  },
];

export const HERO_SHOP_PHOTO = '/assets/aistudio/3_fca2d6c2.jpeg';

export interface PrivateSpacePhoto {
  src: string;
  alt: string;
}

export const PRIVATE_SPACE_PHOTOS: PrivateSpacePhoto[] = [
  {
    src: '/assets/aistudio/2_b9f98355.jpeg',
    alt: 'SHRI GANPATI CAKE PALACE private celebration lounge seating area',
  },
  {
    src: '/assets/aistudio/1_e8bf5fbe.jpeg',
    alt: 'SHRI GANPATI CAKE PALACE celebration table and chairs',
  },
  {
    src: '/assets/aistudio/3_fca2d6c2.jpeg',
    alt: 'SHRI GANPATI CAKE PALACE signature wall artwork',
  },
  {
    src: '/assets/aistudio/4_0ba359ef.jpeg',
    alt: 'Private celebration space sofa lounge angle',
  },
  {
    src: '/assets/aistudio/5_cdd91c01.jpeg',
    alt: 'Private party room full interior view',
  },
];
