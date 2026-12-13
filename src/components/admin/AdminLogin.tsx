import React, { useState } from 'react';
import { ArrowLeft, Eye, EyeOff, Lock, ShieldAlert } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { DEFAULT_ADMIN_PASSWORD } from '../../services/localStore';

interface AdminLoginProps {
  onBackToStorefront: () => void;
}

export const AdminLogin: React.FC<AdminLoginProps> = ({
  onBackToStorefront,
}) => {
  const { unlockAdmin, settings } = useStore();
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');

  const isUsingDefault = settings.adminPassword === DEFAULT_ADMIN_PASSWORD;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!password.trim()) {
      setError('Please enter the admin password.');
      return;
    }
    const ok = unlockAdmin(password);
    if (!ok) {
      setError('Incorrect password. Please try again.');
      return;
    }
    setError('');
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 py-12 bg-[#FAF8F5]">
      <div className="w-full max-w-md bg-white border border-[#E7E0D5] rounded-2xl p-6 sm:p-8 shadow-sm">
        <button
          type="button"
          onClick={onBackToStorefront}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#57534E] hover:text-[#1C1917] cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Customer Storefront</span>
        </button>

        <div className="mt-5 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#7C2D12]/10 text-[#7C2D12] flex items-center justify-center shrink-0">
            <Lock className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#1C1917]">
              Admin Dashboard Access
            </h1>
            <p className="text-xs text-[#78716C]">
              Manage local products, photos, prices &amp; backups
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="admin-password"
              className="block text-xs font-medium text-[#57534E] mb-1.5"
            >
              Local Admin Password
            </label>
            <div className="relative">
              <input
                id="admin-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => {
                  setError('');
                  setPassword(e.target.value);
                }}
                placeholder="Enter admin password"
                autoFocus
                className="w-full pl-3.5 pr-10 py-2.5 text-sm bg-[#FAF8F5] border border-[#E7E0D5] rounded-lg focus:outline-none focus:border-[#7C2D12]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#78716C] hover:text-[#1C1917] cursor-pointer"
              >
                {showPassword ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          {error && (
            <p className="text-xs font-medium text-[#DC2626]">{error}</p>
          )}

          <button
            type="submit"
            className="w-full py-2.5 px-4 rounded-lg bg-[#7C2D12] hover:bg-[#9A3412] text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            Unlock Admin Dashboard
          </button>
        </form>

        {isUsingDefault && (
          <div className="mt-4 p-3 rounded-xl bg-[#F3EFE8] border border-[#E7E0D5] text-xs text-[#57534E]">
            Default first-time password:{' '}
            <code className="font-mono font-semibold text-[#1C1917]">
              {DEFAULT_ADMIN_PASSWORD}
            </code>{' '}
            (you can change this anytime in Admin Settings).
          </div>
        )}

        {/* Required Browser-Only Security Disclosure */}
        <div className="mt-5 p-3.5 rounded-xl bg-[#FAF8F5] border border-[#E7E0D5] flex gap-2.5 text-xs text-[#57534E] leading-relaxed">
          <ShieldAlert className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold text-[#1C1917]">
              Single-Device Browser Login Notice
            </p>
            <p className="mt-0.5">
              This browser-only login uses a locally configured password stored on
              this device. It is not secure against someone who can access or
              modify the website files or inspect browser data. Customers never
              need to log in to browse or order.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
