/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { CartDrawer } from './components/CartDrawer';
import { Header } from './components/Header';
import { QuickWhatsAppModal } from './components/QuickWhatsAppModal';
import { Storefront } from './components/Storefront';
import { AdminDashboard } from './components/admin/AdminDashboard';
import { AdminLogin } from './components/admin/AdminLogin';
import { StoreProvider, useStore } from './context/StoreContext';
import { Product } from './types/catalog';

const PRIVATE_LOGIN_PATH = '/owner-access';
const PRIVATE_DASHBOARD_PATH = '/owner-dashboard';

function isLoginRoute(pathname: string): boolean {
  const clean = pathname.replace(/\/+$/, '') || '/';
  return clean === PRIVATE_LOGIN_PATH;
}

function isProtectedAdminRoute(pathname: string): boolean {
  const clean = pathname.replace(/\/+$/, '') || '/';
  return (
    clean === PRIVATE_DASHBOARD_PATH ||
    clean.startsWith(`${PRIVATE_DASHBOARD_PATH}/`) ||
    clean === '/admin' ||
    clean.startsWith('/admin/')
  );
}

function AppShell() {
  const { adminUser, authLoading } = useStore();
  const [pathname, setPathname] = useState<string>(() =>
    window.location.pathname || '/'
  );
  const [cartOpen, setCartOpen] = useState(false);
  const [quickOrderTarget, setQuickOrderTarget] = useState<{
    product: Product;
    quantity: number;
  } | null>(null);

  const navigate = useCallback((to: string, replace = false) => {
    if (window.location.pathname !== to) {
      if (replace) {
        window.history.replaceState({}, '', to);
      } else {
        window.history.pushState({}, '', to);
      }
    }
    setPathname(to);
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setPathname(window.location.pathname || '/');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Route guard: unauthorized visitors hitting dashboard routes are redirected to private login
  useEffect(() => {
    if (authLoading) return;

    if (isProtectedAdminRoute(pathname) && !adminUser) {
      navigate(PRIVATE_LOGIN_PATH, true);
    } else if (isLoginRoute(pathname) && adminUser) {
      navigate(PRIVATE_DASHBOARD_PATH, true);
    }
  }, [pathname, adminUser, authLoading, navigate]);

  const handleJumpToSection = (sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  // Private Admin Login Page (separate from customer website)
  if (isLoginRoute(pathname)) {
    return (
      <AdminLogin
        onLoginSuccess={() => navigate(PRIVATE_DASHBOARD_PATH, true)}
        onBackToStorefront={() => navigate('/')}
      />
    );
  }

  // Protected Admin Dashboard (never accessible without valid server session)
  if (isProtectedAdminRoute(pathname)) {
    if (authLoading || !adminUser) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#FAF8F5] text-sm text-[#57534E]">
          Verifying admin access...
        </div>
      );
    }

    return (
      <AdminDashboard
        onBackToStorefront={() => navigate('/')}
        onLoggedOut={() => navigate(PRIVATE_LOGIN_PATH, true)}
      />
    );
  }

  // Public Customer Storefront (Zero Admin links, buttons, icons, or private route hints)
  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#1C1917]">
      <Header
        onOpenCart={() => setCartOpen(true)}
        onJumpToSection={handleJumpToSection}
      />

      <Storefront
        onQuickWhatsApp={(product, quantity) =>
          setQuickOrderTarget({ product, quantity })
        }
      />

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
