/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { CartDrawer } from './components/CartDrawer';
import { Header } from './components/Header';
import { QuickWhatsAppModal } from './components/QuickWhatsAppModal';
import { Storefront } from './components/Storefront';
import { AdminDashboard } from './components/admin/AdminDashboard';
import { AdminLogin } from './components/admin/AdminLogin';
import { StoreProvider, useStore } from './context/StoreContext';
import { Product } from './types/catalog';

function AppShell() {
  const { isAdminUnlocked } = useStore();
  const [activeView, setActiveView] = useState<'storefront' | 'admin'>(
    'storefront'
  );
  const [cartOpen, setCartOpen] = useState(false);
  const [quickOrderTarget, setQuickOrderTarget] = useState<{
    product: Product;
    quantity: number;
  } | null>(null);

  const handleJumpToSection = (sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#1C1917]">
      <Header
        activeView={activeView}
        onNavigateView={setActiveView}
        onOpenCart={() => setCartOpen(true)}
        onJumpToSection={handleJumpToSection}
      />

      {activeView === 'storefront' ? (
        <Storefront
          onOpenAdmin={() => {
            setActiveView('admin');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onQuickWhatsApp={(product, quantity) =>
            setQuickOrderTarget({ product, quantity })
          }
        />
      ) : isAdminUnlocked ? (
        <AdminDashboard
          onBackToStorefront={() => {
            setActiveView('storefront');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        />
      ) : (
        <AdminLogin onBackToStorefront={() => setActiveView('storefront')} />
      )}

      <CartDrawer open={cartOpen} onClose={() => setCartOpen(false)} />

      {quickOrderTarget && (
        <QuickWhatsAppModal
          key={`${quickOrderTarget.product.id}_${quickOrderTarget.quantity}`}
          product={quickOrderTarget.product}
          initialQuantity={quickOrderTarget.quantity}
          onClose={() => setQuickOrderTarget(null)}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <AppShell />
    </StoreProvider>
  );
}
