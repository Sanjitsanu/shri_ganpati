import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Eye,
  EyeOff,
  Lock,
  Moon,
  ShieldCheck,
  Sun,
  UserCheck,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';

interface AdminLoginProps {
  onLoginSuccess: () => void;
  onBackToStorefront: () => void;
}

interface SetupAccountDraft {
  username: string;
  password: string;
  confirmPassword: string;
}

const EMPTY_SETUP_ACCOUNTS: SetupAccountDraft[] = [
  { username: '', password: '', confirmPassword: '' },
  { username: '', password: '', confirmPassword: '' },
  { username: '', password: '', confirmPassword: '' },
  { username: '', password: '', confirmPassword: '' },
];

export const AdminLogin: React.FC<AdminLoginProps> = ({
  onLoginSuccess,
  onBackToStorefront,
}) => {
  const {
    authLoading,
    storageConfigured,
    storageError,
    authConfigured,
    refreshAuthStatus,
    sessionExpiredNotice,
    clearSessionExpiredNotice,
    loginAdmin,
    setupAdminAccounts,
    theme,
    toggleTheme,
  } = useStore();

  useEffect(() => {
    void refreshAuthStatus();
  }, []);

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // First-run 4-account private setup state (shown ONLY if neither .env nor server store has 4 accounts yet)
  const [setupAccounts, setSetupAccounts] = useState<SetupAccountDraft[]>(
    EMPTY_SETUP_ACCOUNTS
  );
  const [setupError, setSetupError] = useState('');
  const [setupSuccess, setSetupSuccess] = useState('');

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearSessionExpiredNotice();
    if (!username.trim() || !password) {
      setError('Invalid Username or Password');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      await loginAdmin(username.trim(), password);
      setPassword('');
      onLoginSuccess();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Invalid Username or Password'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleSetupChange = (
    index: number,
    field: keyof SetupAccountDraft,
    value: string
  ) => {
    setSetupError('');
    setSetupAccounts((prev) =>
      prev.map((item, idx) =>
        idx === index ? { ...item, [field]: value } : item
      )
    );
  };

  const handleSetupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSetupError('');

    for (let i = 0; i < 4; i++) {
      const acc = setupAccounts[i];
      if (acc.username.trim().length < 3) {
        setSetupError(
          `Admin ${i + 1} username must be at least 3 characters.`
        );
        return;
      }
      if (acc.password.length < 8) {
        setSetupError(
          `Admin ${i + 1} password must be at least 8 characters.`
        );
        return;
      }
      if (acc.password !== acc.confirmPassword) {
        setSetupError(`Admin ${i + 1} password confirmation does not match.`);
        return;
      }
    }

    const uniqueNames = new Set(
      setupAccounts.map((a) => a.username.trim().toLowerCase())
    );
    if (uniqueNames.size !== 4) {
      setSetupError('All 4 admin usernames must be different.');
      return;
    }

    setSubmitting(true);
    try {
      await setupAdminAccounts(
        setupAccounts.map((a) => ({
          username: a.username.trim(),
          password: a.password,
        }))
      );
      setSetupAccounts(EMPTY_SETUP_ACCOUNTS);
      setSetupSuccess(
        'All 4 authorized admin accounts have been securely configured. Please log in below.'
      );
    } catch (err) {
      setSetupError(
        err instanceof Error
          ? err.message
          : 'Could not save admin accounts.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4 bg-[#FAF8F5]">
        <div className="w-full max-w-md bg-white border border-[#E7E0D5] rounded-2xl p-8 text-center">
          <p className="text-sm font-medium text-[#57534E]">
            Verifying private access...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-12 bg-[#FAF8F5]">
      <div
        className={`w-full ${
          storageConfigured && !authConfigured ? 'max-w-3xl' : 'max-w-md'
        } bg-white border border-[#E7E0D5] rounded-2xl p-6 sm:p-8 shadow-sm`}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#7C2D12]/10 text-[#7C2D12] flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#1C1917]">
                {!storageConfigured
                  ? 'Deployment Configuration Required'
                  : !authConfigured
                    ? 'Private 4-Admin Setup'
                    : 'Authorized Admin Access'}
              </h1>
              <p className="text-xs text-[#78716C]">
                SHRI GANPATI CAKE PALACE · Private Management Portal
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              className="w-8 h-8 inline-flex items-center justify-center rounded-lg border border-[#E7E0D5] text-[#57534E] hover:text-[#1C1917] cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-[#F59E0B]" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>
            <button
              type="button"
              onClick={onBackToStorefront}
              className="text-xs font-medium text-[#78716C] hover:text-[#1C1917] underline underline-offset-2 cursor-pointer shrink-0"
            >
              Storefront
            </button>
          </div>
        </div>

        {!storageConfigured ? (
          <div
            role="alert"
            className="mt-6 p-4 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs sm:text-sm text-[#991B1B] space-y-2.5 leading-relaxed"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">
                  Persistent Session Storage Not Configured
                </p>
                <p className="mt-1 text-xs">
                  {storageError ||
                    'Upstash Redis credentials are required for serverless sessions, rate limiting, and session revocation. In-memory fallback is disabled for security.'}
                </p>
              </div>
            </div>
            <div className="pt-2 border-t border-[#FECACA] text-xs space-y-1">
              <p className="font-semibold">
                Configure these Environment Variables in Vercel Project Settings (Production):
              </p>
              <p className="font-mono">
                UPSTASH_REDIS_REST_URL &amp; UPSTASH_REDIS_REST_TOKEN
              </p>
              <p className="font-mono">
                ADMIN_1_USERNAME / ADMIN_1_PASSWORD ... ADMIN_4_USERNAME / ADMIN_4_PASSWORD
              </p>
            </div>
          </div>
        ) : !authConfigured ? (
          <form onSubmit={handleSetupSubmit} className="mt-6 space-y-5">
            <div className="p-4 rounded-xl bg-[#FAF8F5] border border-[#E7E0D5] flex gap-3 text-xs sm:text-sm text-[#57534E] leading-relaxed">
              <ShieldCheck className="w-5 h-5 text-[#7C2D12] shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-[#1C1917]">
                  One-Time Private Configuration (4 Fixed Accounts)
                </p>
                <p className="mt-1">
                  Configure the 4 authorized admin usernames and passwords
                  privately now (or set{' '}
                  <code className="font-mono text-xs">
                    ADMIN_1_USERNAME / ADMIN_1_PASSWORD
                  </code>{' '}
                  through{' '}
                  <code className="font-mono text-xs">
                    ADMIN_4_USERNAME / ADMIN_4_PASSWORD
                  </code>{' '}
                  in Secrets). Passwords are hashed on the server using{' '}
                  <code className="font-mono text-xs">scrypt</code> and setup
                  locks permanently once saved.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {setupAccounts.map((acc, idx) => (
                <div
                  key={idx}
                  className="p-4 rounded-xl border border-[#E7E0D5] bg-[#FAF8F5] space-y-3"
                >
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#7C2D12]">
                    <UserCheck className="w-4 h-4" />
                    <span>Authorized Admin {idx + 1}</span>
                  </div>

                  <div>
                    <label
                      htmlFor={`setup-user-${idx}`}
                      className="block text-xs font-medium text-[#57534E] mb-1"
                    >
                      Username
                    </label>
                    <input
                      id={`setup-user-${idx}`}
                      type="text"
                      value={acc.username}
                      onChange={(e) =>
                        handleSetupChange(idx, 'username', e.target.value)
                      }
                      placeholder={`Admin ${idx + 1} username`}
                      autoComplete="off"
                      className="w-full px-3 py-2 text-sm bg-white border border-[#E7E0D5] rounded-lg focus:outline-none focus:border-[#7C2D12]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor={`setup-pass-${idx}`}
                      className="block text-xs font-medium text-[#57534E] mb-1"
                    >
                      Password (min 8 chars)
                    </label>
                    <input
                      id={`setup-pass-${idx}`}
                      type="password"
                      value={acc.password}
                      onChange={(e) =>
                        handleSetupChange(idx, 'password', e.target.value)
                      }
                      placeholder="Enter strong password"
                      autoComplete="new-password"
                      className="w-full px-3 py-2 text-sm bg-white border border-[#E7E0D5] rounded-lg focus:outline-none focus:border-[#7C2D12]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor={`setup-confirm-${idx}`}
                      className="block text-xs font-medium text-[#57534E] mb-1"
                    >
                      Confirm Password
                    </label>
                    <input
                      id={`setup-confirm-${idx}`}
                      type="password"
                      value={acc.confirmPassword}
                      onChange={(e) =>
                        handleSetupChange(
                          idx,
                          'confirmPassword',
                          e.target.value
                        )
                      }
                      placeholder="Re-enter password"
                      autoComplete="new-password"
                      className="w-full px-3 py-2 text-sm bg-white border border-[#E7E0D5] rounded-lg focus:outline-none focus:border-[#7C2D12]"
                    />
                  </div>
                </div>
              ))}
            </div>

            {setupError && (
              <p className="text-xs font-semibold text-[#DC2626]">
                {setupError}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 px-4 rounded-lg bg-[#7C2D12] hover:bg-[#9A3412] disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              {submitting
                ? 'Configuring Accounts...'
                : 'Save & Lock 4 Authorized Admin Accounts'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleLoginSubmit} className="mt-6 space-y-4">
            {sessionExpiredNotice && (
              <div className="p-3 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] text-xs font-medium text-[#92400E]">
                {sessionExpiredNotice}
              </div>
            )}

            {setupSuccess && (
              <div className="p-3 rounded-xl bg-[#F0FDF4] border border-[#BBF7D0] text-xs font-medium text-[#166534]">
                {setupSuccess}
              </div>
            )}

            <div>
              <label
                htmlFor="admin-username"
                className="block text-xs font-medium text-[#57534E] mb-1.5"
              >
                Username
              </label>
              <input
                id="admin-username"
                type="text"
                value={username}
                onChange={(e) => {
                  setError('');
                  setUsername(e.target.value);
                }}
                placeholder="Enter authorized username"
                autoComplete="username"
                autoFocus
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F5] border border-[#E7E0D5] rounded-lg focus:outline-none focus:border-[#7C2D12]"
              />
            </div>

            <div>
              <label
                htmlFor="admin-password"
                className="block text-xs font-medium text-[#57534E] mb-1.5"
              >
                Password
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
                  placeholder="Enter password"
                  autoComplete="current-password"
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
              <p className="text-xs font-semibold text-[#DC2626]" role="alert">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 rounded-lg bg-[#7C2D12] hover:bg-[#9A3412] disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              {submitting ? 'Verifying...' : 'Login'}
            </button>

            <p className="text-[11px] text-[#78716C] leading-relaxed pt-1">
              Restricted to the 4 authorized administrators. Sessions expire
              automatically after 15 minutes of inactivity.
            </p>
          </form>
        )}
      </div>
    </div>
  );
};
