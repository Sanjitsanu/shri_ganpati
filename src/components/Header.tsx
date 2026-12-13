import React, { useState } from 'react';
import { Menu, ShoppingBag, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatINR } from '../services/whatsapp';

interface HeaderProps {
  activeView: 'storefront' | 'admin';
  onNavigateView: (view: 'storefront' | 'admin') => void;
  onOpenCart: () => void;
  onJumpToSection: (sectionId: string) => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeView,
  onNavigateView,
  onOpenCart,
  onJumpToSection,
}) => {
  const { settings, cart, availableProducts } = useStore();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const totalCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const totalAmount = cart.reduce((sum, item) => {
    const product = availableProducts.find((p) => p.id === item.productId);
    return sum + (product ? product.price * item.quantity : 0);
  }, 0);

  const handleSectionLink = (sectionId: string) => {
    setMobileMenuOpen(false);
    if (activeView !== 'storefront') {
      onNavigateView('storefront');
      setTimeout(() => onJumpToSection(sectionId), 60);
    } else {
      onJumpToSection(sectionId);
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-[#FAF8F5]/95 backdrop-blur-sm border-b border-[#E7E0D5]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 sm:gap-8">
        {/* Zone 1: Brand Wordmark */}
        <button
          type="button"
          onClick={() => {
            setMobileMenuOpen(false);
            onNavigateView('storefront');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="text-left font-display text-base sm:text-xl font-semibold tracking-tight text-[#1C1917] whitespace-nowrap truncate max-w-[215px] sm:max-w-[360px] lg:max-w-none shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9A3412] rounded cursor-pointer"
        >
          <span className="hidden sm:inline">{settings.shopNameHindi} · </span>
          <span>{settings.shopName}</span>
        </button>

        {/* Zone 2: 5 Single-Line Navigation Links */}
        <nav
          aria-label="Primary Navigation"
          className="hidden lg:flex items-center gap-6 text-sm font-medium text-[#57534E]"
        >
          <button
            type="button"
            onClick={() => handleSectionLink('catalog')}
            className="hover:text-[#1C1917] transition-colors whitespace-nowrap shrink-0 py-1 border-b border-transparent hover:border-[#9A3412] cursor-pointer"
          >
            Catalog
          </button>
          <button
            type="button"
            onClick={() => handleSectionLink('categories')}
            className="hover:text-[#1C1917] transition-colors whitespace-nowrap shrink-0 py-1 border-b border-transparent hover:border-[#9A3412] cursor-pointer"
          >
            Categories
          </button>
          <button
            type="button"
            onClick={() => handleSectionLink('private-space')}
            className="hover:text-[#1C1917] transition-colors whitespace-nowrap shrink-0 py-1 border-b border-transparent hover:border-[#9A3412] cursor-pointer"
          >
            Private Space
          </button>
          <button
            type="button"
            onClick={() => handleSectionLink('contact')}
            className="hover:text-[#1C1917] transition-colors whitespace-nowrap shrink-0 py-1 border-b border-transparent hover:border-[#9A3412] cursor-pointer"
          >
            Contact
          </button>
          <button
            type="button"
            onClick={() => onNavigateView('admin')}
            className={`transition-colors whitespace-nowrap shrink-0 py-1 border-b cursor-pointer ${
              activeView === 'admin'
                ? 'text-[#7C2D12] border-[#7C2D12] font-semibold'
                : 'border-transparent hover:text-[#1C1917] hover:border-[#9A3412]'
            }`}
          >
            Admin
          </button>
        </nav>

        {/* Zone 3: 1 Primary Action + Mobile Menu Trigger */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenCart}
            className="inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-lg bg-[#7C2D12] hover:bg-[#9A3412] text-white text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#7C2D12]"
          >
            <ShoppingBag className="w-4 h-4 shrink-0" strokeWidth={1.75} />
            <span className="tabular-nums">
              {totalCount > 0
                ? `Bag (${totalCount}) · ${formatINR(totalAmount)}`
                : 'Order Bag'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border border-[#E7E0D5] bg-white text-[#1C1917] hover:bg-[#F3EFE8] transition-colors shrink-0"
          >
            {mobileMenuOpen ? (
              <X className="w-5 h-5" />
            ) : (
              <Menu className="w-5 h-5" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-[#E7E0D5] bg-[#FAF8F5] px-4 py-3 space-y-1">
          <div className="px-3 py-1.5 text-xs font-medium text-[#7C2D12]">
            {settings.shopNameHindi}
          </div>
          <button
            type="button"
            onClick={() => handleSectionLink('catalog')}
            className="block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-[#1C1917] hover:bg-[#F3EFE8]"
          >
            Catalog
          </button>
          <button
            type="button"
            onClick={() => handleSectionLink('categories')}
            className="block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-[#1C1917] hover:bg-[#F3EFE8]"
          >
            All 6 Categories
          </button>
          <button
            type="button"
            onClick={() => handleSectionLink('private-space')}
            className="block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-[#1C1917] hover:bg-[#F3EFE8]"
          >
            Private Space Booking
          </button>
          <button
            type="button"
            onClick={() => handleSectionLink('contact')}
            className="block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-[#1C1917] hover:bg-[#F3EFE8]"
          >
            Contact &amp; Location
          </button>
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              onNavigateView('admin');
            }}
            className="block w-full text-left px-3 py-2.5 rounded-lg text-sm font-semibold text-[#7C2D12] hover:bg-[#F3EFE8]"
          >
            Admin Dashboard
          </button>
        </div>
      )}
    </header>
  );
};
