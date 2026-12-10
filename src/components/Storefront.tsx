import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Instagram,
  MapPin,
  MessageCircle,
  Phone,
  Search,
  ShoppingBag,
} from 'lucide-react';
import {
  CATEGORY_SECTIONS,
  HERO_SHOP_PHOTO,
  PRIVATE_SPACE_PHOTOS,
} from '../constants/categories';
import { useStore } from '../context/StoreContext';
import { submitCustomerOrderApi } from '../services/adminApi';
import { BUSINESS_INFO } from '../services/localStore';
import {
  buildGoogleMapsSearchUrl,
  buildPrivateSpaceInquiryUrl,
} from '../services/whatsapp';
import {
  PRODUCT_CATEGORIES,
  Product,
  ProductCategory,
} from '../types/catalog';
import { ProductCard } from './ProductCard';

interface StorefrontProps {
  onQuickWhatsApp: (product: Product, quantity: number) => void;
}

type SortOption = 'newest' | 'price-asc' | 'price-desc' | 'name';

export const Storefront: React.FC<StorefrontProps> = ({
  onQuickWhatsApp,
}) => {
  const {
    availableProducts,
    settings,
    privateSpaceInfo,
    addToCart,
    customer,
    updateCustomer,
  } = useStore();

  const [selectedCategory, setSelectedCategory] = useState<
    'All' | ProductCategory
  >('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('newest');

  const [loungeDateNote, setLoungeDateNote] = useState('');
  const [loungeValidationError, setLoungeValidationError] = useState('');
  const [activeLoungePhoto, setActiveLoungePhoto] = useState(0);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { All: availableProducts.length };
    for (const cat of PRODUCT_CATEGORIES) {
      counts[cat] = 0;
    }
    for (const p of availableProducts) {
      counts[p.category] = (counts[p.category] || 0) + 1;
    }
    return counts;
  }, [availableProducts]);

  const filteredProducts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    let list = availableProducts.filter((p) => {
      if (selectedCategory !== 'All' && p.category !== selectedCategory) {
        return false;
      }
      if (!query) return true;
      return (
        p.name.toLowerCase().includes(query) ||
        p.description.toLowerCase().includes(query) ||
        p.category.toLowerCase().includes(query)
      );
    });

    list = [...list].sort((a, b) => {
      if (sortBy === 'price-asc') return a.price - b.price;
      if (sortBy === 'price-desc') return b.price - a.price;
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      return b.createdAt - a.createdAt;
    });

    return list;
  }, [availableProducts, selectedCategory, searchQuery, sortBy]);

  const jumpToCategoryCatalog = (category: 'All' | ProductCategory) => {
    setSelectedCategory(category);
    const el = document.getElementById('catalog');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const privateSpacePackages = useMemo(
    () =>
      availableProducts.filter((p) => p.category === 'Private Space Booking'),
    [availableProducts]
  );

  const privateSpaceInquiryUrl = buildPrivateSpaceInquiryUrl(
    settings.whatsappNumber,
    customer.name,
    customer.phone,
    loungeDateNote
  );

  const handleLoungeInquiryClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (
      customer.name.trim().length < 2 ||
      customer.phone.replace(/[^\d]/g, '').length < 10
    ) {
      e.preventDefault();
      setLoungeValidationError(
        'Please enter your name and 10-digit phone number to inquire via WhatsApp.'
      );
      return;
    }
    setLoungeValidationError('');
    void submitCustomerOrderApi({
      type: 'private_space',
      customerName: customer.name.trim(),
      customerPhone: customer.phone.trim(),
      note: loungeDateNote.trim() || 'Private Space Booking Inquiry',
      items: [],
      totalAmount: 0,
    });
  };

  return (
    <main>
      {/* 1. Storefront Hero */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-12 sm:pt-12 sm:pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          {/* Left Editorial Column */}
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-sm sm:text-base font-semibold text-[#7C2D12]">
              {settings.shopNameHindi} · {settings.shopName}
            </p>
            <h1
              className="mt-2 font-display text-4xl sm:text-5xl lg:text-[3.5rem] font-semibold leading-[1.06] tracking-tight text-[#1C1917]"
              style={{ textWrap: 'balance' }}
            >
              Handcrafted Cakes, Pure Mithai &amp; Celebration Lounge
            </h1>
            <p className="mt-4 text-[15px] sm:text-base text-[#57534E] leading-relaxed max-w-xl">
              {settings.tagline}. Browse fresh cakes, sweets, snacks,
              chocolates, birthday celebration essentials, and private lounge
              bookings—with instant WhatsApp ordering.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <a
                href="#catalog"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-[#7C2D12] hover:bg-[#9A3412] text-white text-sm font-semibold transition-colors whitespace-nowrap"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>Explore Catalog</span>
              </a>
              <a
                href="#private-space"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-lg border border-[#D6CEC2] bg-white hover:bg-[#F3EFE8] text-[#1C1917] text-sm font-semibold transition-colors whitespace-nowrap"
              >
                <span>Book Private Space</span>
                <ArrowRight className="w-4 h-4" />
              </a>
              <a
                href="#contact"
                className="inline-flex items-center gap-2 px-4 py-3 rounded-lg border border-[#E7E0D5] bg-[#FAF8F5] hover:bg-[#F3EFE8] text-[#57534E] text-sm font-medium transition-colors whitespace-nowrap"
              >
                <MapPin className="w-4 h-4 text-[#7C2D12]" />
                <span>Sangat Mod, Rajoli</span>
              </a>
            </div>

            <div className="mt-8 pt-6 border-t border-[#E7E0D5] flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#78716C]">
              <span>Proprietor: {settings.proprietor}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                WhatsApp: {settings.whatsappNumber}
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                Contact: {settings.secondaryPhone}
              </span>
            </div>
          </div>

          {/* Right Media Column */}
          <div className="lg:col-span-6">
            <div className="relative h-64 sm:h-80 lg:h-full min-h-[320px] rounded-2xl overflow-hidden border border-[#E7E0D5] bg-[#F3EFE8]">
              <img
                src={HERO_SHOP_PHOTO}
                alt="श्री गणपति केक पैलेश — SHRI GANPATI CAKE PALACE"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>

        {/* 4-Column House Highlights Strip */}
        <div className="mt-10 grid grid-cols-2 lg:grid-cols-4 border-t border-b border-[#E7E0D5] divide-y lg:divide-y-0 lg:divide-x divide-[#E7E0D5]">
          <button
            type="button"
            onClick={() => jumpToCategoryCatalog('Cakes & Customized Cakes')}
            className="text-left py-4 px-2 sm:px-5 hover:bg-[#F3EFE8]/60 transition-colors cursor-pointer"
          >
            <p className="text-xs font-medium text-[#7C2D12]">01. Patisserie</p>
            <p className="mt-1 text-sm font-semibold text-[#1C1917]">
              Custom Theme Cakes
            </p>
            <p className="mt-0.5 text-xs text-[#57534E]">
              Freshly baked &amp; eggless options
            </p>
          </button>
          <button
            type="button"
            onClick={() => jumpToCategoryCatalog('Sweets & Dairy Products')}
            className="text-left py-4 px-2 sm:px-5 hover:bg-[#F3EFE8]/60 transition-colors cursor-pointer"
          >
            <p className="text-xs font-medium text-[#7C2D12]">02. Mithai &amp; Dairy</p>
            <p className="mt-1 text-sm font-semibold text-[#1C1917]">
              Pure Ghee Sweets
            </p>
            <p className="mt-0.5 text-xs text-[#57534E]">
              Daily paneer, curd &amp; gift boxes
            </p>
          </button>
          <button
            type="button"
            onClick={() => jumpToCategoryCatalog('Chocolates')}
            className="text-left py-4 px-2 sm:px-5 hover:bg-[#F3EFE8]/60 transition-colors cursor-pointer"
          >
            <p className="text-xs font-medium text-[#7C2D12]">03. Snacks &amp; Cocoa</p>
            <p className="mt-1 text-sm font-semibold text-[#1C1917]">
              Chocolates &amp; Savories
            </p>
            <p className="mt-0.5 text-xs text-[#57534E]">
              Truffles, puffs &amp; cold drinks
            </p>
          </button>
          <button
            type="button"
            onClick={() => jumpToCategoryCatalog('Private Space Booking')}
            className="text-left py-4 px-2 sm:px-5 hover:bg-[#F3EFE8]/60 transition-colors cursor-pointer"
          >
            <p className="text-xs font-medium text-[#7C2D12]">04. Celebrations</p>
            <p className="mt-1 text-sm font-semibold text-[#1C1917]">
              Private Party Space
            </p>
            <p className="mt-0.5 text-xs text-[#57534E]">
              Party decor &amp; dedicated lounge
            </p>
          </button>
        </div>
      </section>

      {/* 2. Live Product Catalog Section */}
      <section
        id="catalog"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 border-t border-[#E7E0D5]"
      >
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#7C2D12]">
              Live Storefront Menu
            </p>
            <h2 className="mt-1 font-display text-3xl sm:text-4xl font-semibold text-[#1C1917]">
              Our Products
            </h2>
          </div>

          {/* Search & Sort Controls */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full md:w-auto">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 text-[#78716C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search products..."
                aria-label="Search products"
                className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#E7E0D5] rounded-lg focus:outline-none focus:border-[#7C2D12]"
              />
            </div>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              aria-label="Sort products"
              className="px-3 py-2 text-sm bg-white border border-[#E7E0D5] rounded-lg text-[#1C1917] focus:outline-none focus:border-[#7C2D12]"
            >
              <option value="newest">Newest Added</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="name">Name: A to Z</option>
            </select>
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div
          className="mt-6 flex items-center gap-2 overflow-x-auto pb-2"
          role="tablist"
          aria-label="Product Categories"
        >
          <button
            type="button"
            onClick={() => setSelectedCategory('All')}
            className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              selectedCategory === 'All'
                ? 'bg-[#7C2D12] text-white'
                : 'bg-[#F3EFE8] text-[#57534E] hover:text-[#1C1917] hover:bg-[#EAE3D7]'
            }`}
          >
            All ({categoryCounts.All})
          </button>

          {PRODUCT_CATEGORIES.map((category) => (
            <button
              key={category}
              type="button"
              onClick={() => setSelectedCategory(category)}
              className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                selectedCategory === category
                  ? 'bg-[#7C2D12] text-white'
                  : 'bg-[#F3EFE8] text-[#57534E] hover:text-[#1C1917] hover:bg-[#EAE3D7]'
              }`}
            >
              {category} ({categoryCounts[category] || 0})
            </button>
          ))}
        </div>

        {/* Product Grid: 2 mobile, 3 tablet, 4 desktop */}
        {availableProducts.length === 0 ? (
          <div className="mt-8 p-8 sm:p-12 bg-white border border-[#E7E0D5] rounded-2xl text-center max-w-2xl mx-auto">
            <h3 className="font-display text-2xl sm:text-3xl font-semibold text-[#1C1917]">
              Freshly Prepared Daily — Order Directly on WhatsApp
            </h3>
            <p className="mt-2.5 text-sm sm:text-base text-[#57534E] leading-relaxed">
              Our online menu is being updated. Call us or message our
              WhatsApp order desk anytime for custom cakes, fresh sweets,
              snacks, chocolates, birthday kits, and private lounge bookings.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <a
                href={`https://wa.me/${settings.whatsappNumber.replace(/[^\d]/g, '')}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#15803D] hover:bg-[#166534] text-white text-sm font-semibold transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                <span>WhatsApp Order ({settings.whatsappNumber})</span>
              </a>
              <a
                href={`tel:${settings.whatsappNumber}`}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-[#D6CEC2] bg-[#FAF8F5] hover:bg-[#F3EFE8] text-[#1C1917] text-sm font-semibold transition-colors"
              >
                <Phone className="w-4 h-4 text-[#7C2D12]" />
                <span>Call Now</span>
              </a>
            </div>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="mt-8 p-8 bg-white border border-[#E7E0D5] rounded-2xl text-center">
            <p className="text-base font-semibold text-[#1C1917]">
              No matching products found
            </p>
            <p className="mt-1 text-sm text-[#57534E]">
              Try clearing your search or switching to another category.
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('All');
                setSearchQuery('');
              }}
              className="mt-4 px-4 py-2 rounded-lg border border-[#E7E0D5] bg-[#FAF8F5] hover:bg-[#F3EFE8] text-xs font-semibold text-[#1C1917] cursor-pointer"
            >
              Show All Products
            </button>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5 lg:gap-6">
            {filteredProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                onAddToCart={addToCart}
                onWhatsAppOrder={onQuickWhatsApp}
              />
            ))}
          </div>
        )}
      </section>

      {/* 3. All 6 Business Sections Showcase */}
      <section
        id="categories"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 border-t border-[#E7E0D5]"
      >
        <div className="max-w-2xl">
          <p className="text-xs font-medium text-[#7C2D12]">
            Six House Specialties
          </p>
          <h2 className="mt-1 font-display text-3xl sm:text-4xl font-semibold text-[#1C1917]">
            Crafted for Every Occasion
          </h2>
          <p className="mt-2 text-sm sm:text-base text-[#57534E]">
            Explore all six sections of {settings.shopName}. Select any
            section to filter available items above.
          </p>
        </div>

        {/* All 6 Business Categories Grid */}
        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {CATEGORY_SECTIONS.map((sec) => {
            const count = categoryCounts[sec.name] || 0;
            return (
              <div
                key={sec.id}
                className="bg-white border border-[#E7E0D5] rounded-xl p-6 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs text-[#78716C]">
                    <span className="font-medium text-[#7C2D12]">
                      {sec.eyebrow}
                    </span>
                    <span className="tabular-nums">{count} available</span>
                  </div>
                  <h3 className="mt-2 font-display text-2xl font-semibold text-[#1C1917]">
                    {sec.name}
                  </h3>
                  <p className="mt-2 text-sm text-[#57534E] leading-relaxed">
                    {sec.description}
                  </p>
                  <p className="mt-3 text-xs text-[#78716C] leading-relaxed">
                    {sec.highlights.join(' · ')}
                  </p>
                </div>

                <div className="mt-5 pt-4 border-t border-[#F3EFE8]">
                  <button
                    type="button"
                    onClick={() => jumpToCategoryCatalog(sec.name)}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#7C2D12] hover:text-[#9A3412] transition-colors cursor-pointer"
                  >
                    <span>Browse {sec.shortLabel}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 4. Private Space Booking Section */}
      <section
        id="private-space"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 border-t border-[#E7E0D5]"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-6 flex flex-col gap-3">
            <div className="relative aspect-[4/3] w-full rounded-2xl overflow-hidden border border-[#E7E0D5] bg-[#F3EFE8]">
              <img
                src={PRIVATE_SPACE_PHOTOS[activeLoungePhoto].src}
                alt={PRIVATE_SPACE_PHOTOS[activeLoungePhoto].alt}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />

              <button
                type="button"
                onClick={() =>
                  setActiveLoungePhoto(
                    (i) =>
                      (i - 1 + PRIVATE_SPACE_PHOTOS.length) %
                      PRIVATE_SPACE_PHOTOS.length
                  )
                }
                aria-label="Previous private space photo"
                className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/55 hover:bg-black/75 text-white inline-flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>

              <button
                type="button"
                onClick={() =>
                  setActiveLoungePhoto(
                    (i) => (i + 1) % PRIVATE_SPACE_PHOTOS.length
                  )
                }
                aria-label="Next private space photo"
                className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/55 hover:bg-black/75 text-white inline-flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>

              <div className="absolute bottom-3 right-3 px-2.5 py-1 rounded-md bg-black/65 text-white text-xs font-medium tabular-nums">
                {activeLoungePhoto + 1} / {PRIVATE_SPACE_PHOTOS.length}
              </div>
            </div>

            <div className="grid grid-cols-5 gap-2">
              {PRIVATE_SPACE_PHOTOS.map((photo, idx) => (
                <button
                  key={photo.src}
                  type="button"
                  onClick={() => setActiveLoungePhoto(idx)}
                  aria-label={`View private space photo ${idx + 1}`}
                  className={`aspect-[4/3] rounded-lg overflow-hidden border-2 transition-all cursor-pointer ${
                    activeLoungePhoto === idx
                      ? 'border-[#7C2D12] opacity-100'
                      : 'border-[#E7E0D5] opacity-75 hover:opacity-100'
                  }`}
                >
                  <img
                    src={photo.src}
                    alt={photo.alt}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6 bg-white border border-[#E7E0D5] rounded-2xl p-6 sm:p-8 flex flex-col justify-center">
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs font-medium text-[#7C2D12]">
                06. Private Space Booking
              </p>
              <span
                className={`text-xs font-semibold ${
                  privateSpaceInfo.bookingOpen
                    ? 'text-[#15803D]'
                    : 'text-[#B45309]'
                }`}
              >
                {privateSpaceInfo.bookingOpen
                  ? 'Bookings Open'
                  : 'Limited Availability — Call to Confirm'}
              </span>
            </div>
            <h2 className="mt-1 font-display text-3xl sm:text-4xl font-semibold text-[#1C1917]">
              {privateSpaceInfo.title}
            </h2>
            <p className="mt-3 text-sm sm:text-base text-[#57534E] leading-relaxed">
              {privateSpaceInfo.capacityNote}. {privateSpaceInfo.pricingNote}.
            </p>
            <p className="mt-2 text-xs text-[#78716C]">
              {privateSpaceInfo.slotsNote}
              {privateSpaceInfo.amenities.length > 0 &&
                ` · ${privateSpaceInfo.amenities.join(' · ')}`}
            </p>

            {privateSpacePackages.length > 0 && (
              <div className="mt-4 pt-4 border-t border-[#E7E0D5]">
                <p className="text-xs font-semibold text-[#1C1917] mb-2">
                  Available Booking Packages ({privateSpacePackages.length})
                </p>
                <button
                  type="button"
                  onClick={() => jumpToCategoryCatalog('Private Space Booking')}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#7C2D12] hover:underline cursor-pointer"
                >
                  <span>View Booking Packages in Catalog</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}

            <div className="mt-6 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="lounge-name"
                    className="block text-xs font-medium text-[#57534E] mb-1"
                  >
                    Your Name
                  </label>
                  <input
                    id="lounge-name"
                    type="text"
                    value={customer.name}
                    onChange={(e) => {
                      setLoungeValidationError('');
                      updateCustomer({ ...customer, name: e.target.value });
                    }}
                    placeholder="Enter name"
                    className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E7E0D5] rounded-lg focus:outline-none focus:border-[#7C2D12]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="lounge-phone"
                    className="block text-xs font-medium text-[#57534E] mb-1"
                  >
                    Phone Number
                  </label>
                  <input
                    id="lounge-phone"
                    type="tel"
                    value={customer.phone}
                    onChange={(e) => {
                      setLoungeValidationError('');
                      updateCustomer({ ...customer, phone: e.target.value });
                    }}
                    placeholder="10-digit phone"
                    className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E7E0D5] rounded-lg focus:outline-none focus:border-[#7C2D12] tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="lounge-note"
                  className="block text-xs font-medium text-[#57534E] mb-1"
                >
                  Preferred Date, Time &amp; Guest Count
                </label>
                <input
                  id="lounge-note"
                  type="text"
                  value={loungeDateNote}
                  onChange={(e) => setLoungeDateNote(e.target.value)}
                  placeholder="e.g. Saturday 7 PM · 12 guests · Birthday celebration"
                  className="w-full px-3 py-2 text-sm bg-[#FAF8F5] border border-[#E7E0D5] rounded-lg focus:outline-none focus:border-[#7C2D12]"
                />
              </div>

              {loungeValidationError && (
                <p className="text-xs font-medium text-[#DC2626]">
                  {loungeValidationError}
                </p>
              )}

              <a
                href={privateSpaceInquiryUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={handleLoungeInquiryClick}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#15803D] hover:bg-[#166534] text-white text-sm font-semibold transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Inquire on WhatsApp</span>
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Contact & Location Section */}
      <section
        id="contact"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 border-t border-[#E7E0D5]"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-6 bg-white border border-[#E7E0D5] rounded-2xl p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <p className="text-xs font-medium text-[#7C2D12]">
                Visit &amp; Contact Us
              </p>
              <h2 className="mt-1 font-display text-3xl sm:text-4xl font-semibold text-[#1C1917]">
                {settings.shopName}
              </h2>
              <p className="mt-1 text-lg font-semibold text-[#7C2D12]">
                {settings.shopNameHindi}
              </p>

              <div className="mt-6 space-y-4 text-sm text-[#57534E]">
                <div>
                  <p className="text-xs font-semibold text-[#78716C]">
                    Proprietor
                  </p>
                  <p className="mt-0.5 text-base font-semibold text-[#1C1917]">
                    {settings.proprietor}
                  </p>
                </div>

                <div>
                  <p className="text-xs font-semibold text-[#78716C]">
                    Business Location
                  </p>
                  <p className="mt-0.5 text-sm sm:text-base font-medium text-[#1C1917] leading-relaxed">
                    {settings.address}
                  </p>
                </div>

                <div>
                  <p className="text-xs font-semibold text-[#78716C]">
                    Opening Hours
                  </p>
                  <p className="mt-0.5 text-sm text-[#1C1917]">
                    {settings.hours}
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-6 pt-5 border-t border-[#E7E0D5] flex flex-wrap gap-3">
              <a
                href={buildGoogleMapsSearchUrl(BUSINESS_INFO.mapsQuery)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#7C2D12] hover:bg-[#9A3412] text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap"
              >
                <MapPin className="w-4 h-4 shrink-0" />
                <span>Open in Google Maps</span>
              </a>

              <a
                href={settings.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#D6CEC2] bg-[#FAF8F5] hover:bg-[#F3EFE8] text-[#1C1917] text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap"
              >
                <Instagram className="w-4 h-4 text-[#7C2D12] shrink-0" />
                <span>Instagram ({settings.instagramHandle})</span>
              </a>
            </div>
          </div>

          <div className="lg:col-span-6 bg-white border border-[#E7E0D5] rounded-2xl p-6 sm:p-8 flex flex-col justify-between space-y-5">
            <div>
              <p className="text-xs font-medium text-[#7C2D12]">
                Direct Phone &amp; WhatsApp Desk
              </p>
              <h3 className="mt-1 font-display text-2xl sm:text-3xl font-semibold text-[#1C1917]">
                Call or Order Directly
              </h3>
              <p className="mt-2 text-sm text-[#57534E] leading-relaxed">
                Reach us by phone for urgent custom cake inquiries, party
                bookings, or send your itemized order directly to our primary
                WhatsApp desk.
              </p>
            </div>

            {/* Primary WhatsApp & Phone */}
            <div className="p-4 rounded-xl bg-[#FAF8F5] border border-[#E7E0D5] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-[#78716C]">
                  Primary WhatsApp &amp; Phone
                </p>
                <p className="mt-0.5 text-base font-semibold text-[#1C1917] tabular-nums">
                  {settings.whatsappNumber}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={`tel:${settings.whatsappNumber}`}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#D6CEC2] bg-white hover:bg-[#F3EFE8] text-xs font-semibold text-[#1C1917] transition-colors whitespace-nowrap"
                >
                  <Phone className="w-3.5 h-3.5 text-[#7C2D12]" />
                  <span>Call Now</span>
                </a>
                <a
                  href={`https://wa.me/${settings.whatsappNumber.replace(/[^\d]/g, '')}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#15803D] hover:bg-[#166534] text-white text-xs font-semibold transition-colors whitespace-nowrap"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>WhatsApp Chat</span>
                </a>
              </div>
            </div>

            {/* Secondary Contact Number */}
            <div className="p-4 rounded-xl bg-[#FAF8F5] border border-[#E7E0D5] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-[#78716C]">
                  Secondary Contact Number
                </p>
                <p className="mt-0.5 text-base font-semibold text-[#1C1917] tabular-nums">
                  {settings.secondaryPhone}
                </p>
              </div>
              <a
                href={`tel:${settings.secondaryPhone}`}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#D6CEC2] bg-white hover:bg-[#F3EFE8] text-xs font-semibold text-[#1C1917] transition-colors whitespace-nowrap self-start sm:self-auto"
              >
                <Phone className="w-3.5 h-3.5 text-[#7C2D12]" />
                <span>Call Now</span>
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[#E7E0D5] bg-[#F3EFE8]/60 mt-4">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 grid grid-cols-1 md:grid-cols-3 gap-8 text-sm">
          <div>
            <p className="font-display text-2xl font-semibold text-[#1C1917]">
              {settings.shopName}
            </p>
            <p className="mt-0.5 text-sm font-semibold text-[#7C2D12]">
              {settings.shopNameHindi}
            </p>
            <p className="mt-2 text-xs font-medium text-[#57534E]">
              Proprietor: {settings.proprietor}
            </p>
            <p className="mt-1.5 text-[#57534E] leading-relaxed">
              {settings.address}
            </p>
            <p className="mt-1 text-[#78716C]">{settings.hours}</p>
          </div>

          <div>
            <p className="font-semibold text-[#1C1917]">Six Business Sections</p>
            <ul className="mt-2.5 space-y-1.5 text-[#57534E]">
              {PRODUCT_CATEGORIES.map((cat) => (
                <li key={cat}>
                  <button
                    type="button"
                    onClick={() => jumpToCategoryCatalog(cat)}
                    className="hover:text-[#7C2D12] transition-colors text-left cursor-pointer"
                  >
                    {cat}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-3">
            <p className="font-semibold text-[#1C1917]">
              Contact &amp; Directions
            </p>
            <div className="space-y-1 text-[#57534E] tabular-nums">
              <p>Primary WhatsApp: {settings.whatsappNumber}</p>
              <p>Secondary Phone: {settings.secondaryPhone}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <a
                href={`tel:${settings.whatsappNumber}`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D6CEC2] bg-white hover:bg-[#FAF8F5] text-xs font-semibold text-[#1C1917]"
              >
                <Phone className="w-3.5 h-3.5 text-[#7C2D12]" />
                <span>Call {settings.whatsappNumber}</span>
              </a>
              <a
                href={`tel:${settings.secondaryPhone}`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D6CEC2] bg-white hover:bg-[#FAF8F5] text-xs font-semibold text-[#1C1917]"
              >
                <Phone className="w-3.5 h-3.5 text-[#7C2D12]" />
                <span>Call {settings.secondaryPhone}</span>
              </a>
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              <a
                href={buildGoogleMapsSearchUrl(BUSINESS_INFO.mapsQuery)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D6CEC2] bg-white hover:bg-[#FAF8F5] text-xs font-semibold text-[#1C1917]"
              >
                <MapPin className="w-3.5 h-3.5 text-[#7C2D12]" />
                <span>Google Maps</span>
              </a>
              <a
                href={settings.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D6CEC2] bg-white hover:bg-[#FAF8F5] text-xs font-semibold text-[#1C1917]"
              >
                <Instagram className="w-3.5 h-3.5 text-[#7C2D12]" />
                <span>{settings.instagramHandle}</span>
              </a>
            </div>
          </div>
        </div>
        <div className="border-t border-[#E7E0D5] py-4 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#78716C]">
          <span>
            © {new Date().getFullYear()} {settings.shopName} ({settings.shopNameHindi}). All rights reserved.
          </span>
          <span>Sangat Mod, Rajoli, Bihar · Direct WhatsApp Ordering</span>
        </div>
      </footer>
    </main>
  );
};
