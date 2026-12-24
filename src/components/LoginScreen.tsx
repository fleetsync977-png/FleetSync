import React, {useEffect, useState} from 'react';
import {
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle2,
  X,
} from 'lucide-react';
import {FleetSyncLogo} from './FleetSyncLogo';
import {PWAInstallButton} from './PWAInstallButton';
import type {AuthSession} from '../types';

const REMEMBER_USER_KEY = 'fleetsync_remembered_username';
const REMEMBER_TRUCK_KEY = 'fleetsync_remembered_vehicle';

interface LoginScreenProps {
  onAuthenticated: (session: AuthSession) => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({onAuthenticated}) => {
  const [authTab, setAuthTab] = useState<'login' | 'signup'>('login');

  // Shared / Login fields
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [vehicleNumber, setVehicleNumber] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  // Signup-only fields
  const [driverName, setDriverName] = useState('');
  const [contact, setContact] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Forgot password modal
  const [showForgot, setShowForgot] = useState(false);
  const [forgotUser, setForgotUser] = useState('');
  const [forgotContact, setForgotContact] = useState('');
  const [forgotMsg, setForgotMsg] = useState<string | null>(null);
  const [forgotErr, setForgotErr] = useState<string | null>(null);
  const [forgotLoading, setForgotLoading] = useState(false);

  useEffect(() => {
    try {
      const savedUser = localStorage.getItem(REMEMBER_USER_KEY);
      const savedTruck = localStorage.getItem(REMEMBER_TRUCK_KEY);
      if (savedUser) setUsername(savedUser);
      if (savedTruck) setVehicleNumber(savedTruck);
    } catch {
      // Storage unavailable
    }
  }, []);

  const persistRemembered = (u: string, v: string) => {
    try {
      if (rememberMe) {
        localStorage.setItem(REMEMBER_USER_KEY, u);
        if (v) localStorage.setItem(REMEMBER_TRUCK_KEY, v);
      } else {
        localStorage.removeItem(REMEMBER_USER_KEY);
        localStorage.removeItem(REMEMBER_TRUCK_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!username.trim() || !password) {
      setError('Please enter your username and password.');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          username: username.trim(),
          password,
          vehicleNumber: vehicleNumber.trim().toUpperCase(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Invalid username or password.');
        return;
      }
      persistRemembered(username.trim(), vehicleNumber.trim().toUpperCase());
      setPassword('');
      onAuthenticated(data.session as AuthSession);
    } catch {
      setError('Network error. Check your internet connection and try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (driverName.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (username.trim().length < 3) {
      setError('Username must be at least 3 characters.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/signup', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          driverName: driverName.trim(),
          username: username.trim(),
          vehicleNumber: vehicleNumber.trim().toUpperCase(),
          contact: contact.trim(),
          password,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not create driver account.');
        return;
      }
      persistRemembered(username.trim(), vehicleNumber.trim().toUpperCase());
      setPassword('');
      setConfirmPassword('');
      onAuthenticated(data.session as AuthSession);
    } catch {
      setError('Network error. Check your internet connection and try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotErr(null);
    setForgotMsg(null);
    if (!forgotUser.trim() || !forgotContact.trim()) {
      setForgotErr('Please enter your username and phone or email.');
      return;
    }
    setForgotLoading(true);
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({username: forgotUser.trim(), contact: forgotContact.trim()}),
      });
      const data = await res.json();
      if (!res.ok) {
        setForgotErr(data.error || 'Could not submit reset request.');
        return;
      }
      setForgotMsg(data.message);
      setForgotUser('');
      setForgotContact('');
    } catch {
      setForgotErr('Network error. Please contact your fleet administrator directly.');
    } finally {
      setForgotLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#F8FAF9] lg:grid lg:grid-cols-12">
      {/* Desktop editorial left visual column */}
      <div className="hidden lg:flex lg:col-span-6 xl:col-span-7 relative overflow-hidden bg-[#0A2A17] flex-col justify-between p-12 text-white">
        <img
          src="/src/assets/images/fleetsync_highway_hero_1798101701422.jpg"
          alt="FleetSync freight trucks traveling on a misty interstate at dawn"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0A2A17]/95 via-[#0A2A17]/55 to-[#0A2A17]/40" />

        <div className="relative z-10">
          <FleetSyncLogo size="md" showWordmark tone="light" />
        </div>

        <div className="relative z-10 max-w-xl">
          <h1 className="text-4xl font-bold tracking-tight leading-tight text-balance">
            Built for drivers on the road.
          </h1>
          <p className="mt-4 text-base text-white/85 leading-relaxed max-w-lg">
            Create your dedicated driver account to submit field reports with photos, log feedback,
            track your report history, and share foreground GPS coordinates while on duty.
          </p>
          <div className="mt-8 pt-6 border-t border-white/15 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-white/80">
            <span>Dedicated FleetSync Driver database</span>
            <span aria-hidden="true">·</span>
            <span>Consent-first foreground GPS</span>
            <span aria-hidden="true">·</span>
            <span>Android &amp; iOS ready</span>
          </div>
        </div>
      </div>

      {/* Auth form column */}
      <div className="lg:col-span-6 xl:col-span-5 flex flex-col justify-center px-5 py-8 sm:px-10 lg:px-12 xl:px-16 min-h-screen lg:min-h-0">
        <div className="w-full max-w-md mx-auto">
          {/* Mobile brand header */}
          <div className="flex flex-col items-center text-center lg:items-start lg:text-left mb-7">
            <div className="lg:hidden mb-4">
              <FleetSyncLogo size="lg" />
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#111C16]">
              FleetSync Driver App
            </h2>
            <p className="mt-1.5 text-sm text-[#526359]">
              {authTab === 'login'
                ? 'Sign in with your FleetSync driver account.'
                : 'Register a new driver account stored exclusively in this app.'}
            </p>
          </div>

          {/* Sign In / Create Account tabs */}
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#EBF1EC] mb-6" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={authTab === 'login'}
              onClick={() => {
                setAuthTab('login');
                setError(null);
              }}
              className={`min-h-[44px] rounded-lg text-sm font-semibold transition cursor-pointer whitespace-nowrap ${
                authTab === 'login'
                  ? 'bg-white text-[#14532D] shadow-sm'
                  : 'text-[#526359] hover:text-[#111C16]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={authTab === 'signup'}
              onClick={() => {
                setAuthTab('signup');
                setError(null);
              }}
              className={`min-h-[44px] rounded-lg text-sm font-semibold transition cursor-pointer whitespace-nowrap ${
                authTab === 'signup'
                  ? 'bg-white text-[#14532D] shadow-sm'
                  : 'text-[#526359] hover:text-[#111C16]'
              }`}
            >
              Create Account
            </button>
          </div>

          {error && (
            <div
              className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
              role="alert"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {authTab === 'login' ? (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label htmlFor="driver-username" className="block text-sm font-semibold text-[#111C16] mb-1.5">
                  Username
                </label>
                <input
                  id="driver-username"
                  type="text"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Enter your driver username"
                  className="w-full min-h-[48px] rounded-xl border border-[#D4DFD7] bg-white px-4 text-base text-[#111C16] placeholder:text-[#86998E] focus:outline-none focus:border-[#14532D] focus:ring-2 focus:ring-[#14532D]/15"
                  required
                />
              </div>

              <div>
                <label htmlFor="driver-password" className="block text-sm font-semibold text-[#111C16] mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="driver-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    className="w-full min-h-[48px] rounded-xl border border-[#D4DFD7] bg-white pl-4 pr-12 text-base text-[#111C16] placeholder:text-[#86998E] focus:outline-none focus:border-[#14532D] focus:ring-2 focus:ring-[#14532D]/15"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-1 top-1 min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-[#526359] hover:bg-[#F1F5F2] cursor-pointer"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="driver-vehicle" className="block text-sm font-semibold text-[#111C16] mb-1.5">
                  Truck / Vehicle Number <span className="font-normal text-[#526359]">(optional)</span>
                </label>
                <input
                  id="driver-vehicle"
                  type="text"
                  value={vehicleNumber}
                  onChange={(e) => setVehicleNumber(e.target.value.toUpperCase())}
                  placeholder="e.g. FS-204"
                  maxLength={32}
                  className="w-full min-h-[48px] rounded-xl border border-[#D4DFD7] bg-white px-4 text-base text-[#111C16] placeholder:text-[#86998E] focus:outline-none focus:border-[#14532D] focus:ring-2 focus:ring-[#14532D]/15 uppercase"
                />
              </div>

              <div className="flex items-center justify-between pt-1">
                <label className="inline-flex items-center gap-2.5 text-sm text-[#35463D] min-h-[40px] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-4 h-4 rounded border-[#B7C7BC] text-[#14532D] focus:ring-[#14532D] accent-[#14532D]"
                  />
                  <span>Remember username</span>
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setForgotUser(username);
                    setForgotMsg(null);
                    setForgotErr(null);
                    setShowForgot(true);
                  }}
                  className="text-sm font-semibold text-[#14532D] hover:underline min-h-[40px] px-1 cursor-pointer"
                >
                  Forgot password?
                </button>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full min-h-[52px] rounded-xl bg-[#14532D] text-white text-base font-semibold hover:bg-[#0F3F22] active:scale-[0.99] transition disabled:opacity-60 cursor-pointer"
              >
                {loading ? 'Signing in...' : 'Login'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleSignup} className="space-y-4">
              <div>
                <label htmlFor="signup-name" className="block text-sm font-semibold text-[#111C16] mb-1.5">
                  Full Name *
                </label>
                <input
                  id="signup-name"
                  type="text"
                  autoComplete="name"
                  value={driverName}
                  onChange={(e) => setDriverName(e.target.value)}
                  placeholder="e.g. Jordan Reyes"
                  maxLength={80}
                  className="w-full min-h-[48px] rounded-xl border border-[#D4DFD7] bg-white px-4 text-base text-[#111C16] placeholder:text-[#86998E] focus:outline-none focus:border-[#14532D] focus:ring-2 focus:ring-[#14532D]/15"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="signup-username" className="block text-sm font-semibold text-[#111C16] mb-1.5">
                    Username *
                  </label>
                  <input
                    id="signup-username"
                    type="text"
                    autoComplete="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="driver_01"
                    maxLength={40}
                    className="w-full min-h-[48px] rounded-xl border border-[#D4DFD7] bg-white px-4 text-base text-[#111C16] placeholder:text-[#86998E] focus:outline-none focus:border-[#14532D] focus:ring-2 focus:ring-[#14532D]/15"
                    required
                  />
                </div>

                <div>
                  <label htmlFor="signup-vehicle" className="block text-sm font-semibold text-[#111C16] mb-1.5">
                    Truck Number
                  </label>
                  <input
                    id="signup-vehicle"
                    type="text"
                    value={vehicleNumber}
                    onChange={(e) => setVehicleNumber(e.target.value.toUpperCase())}
                    placeholder="FS-204"
                    maxLength={32}
                    className="w-full min-h-[48px] rounded-xl border border-[#D4DFD7] bg-white px-4 text-base text-[#111C16] placeholder:text-[#86998E] focus:outline-none focus:border-[#14532D] focus:ring-2 focus:ring-[#14532D]/15 uppercase"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="signup-contact" className="block text-sm font-semibold text-[#111C16] mb-1.5">
                  Phone or Email <span className="font-normal text-[#526359]">(optional)</span>
                </label>
                <input
                  id="signup-contact"
                  type="text"
                  value={contact}
                  onChange={(e) => setContact(e.target.value)}
                  placeholder="For account recovery"
                  maxLength={120}
                  className="w-full min-h-[48px] rounded-xl border border-[#D4DFD7] bg-white px-4 text-base text-[#111C16] placeholder:text-[#86998E] focus:outline-none focus:border-[#14532D] focus:ring-2 focus:ring-[#14532D]/15"
                />
              </div>

              <div>
                <label htmlFor="signup-password" className="block text-sm font-semibold text-[#111C16] mb-1.5">
                  Password * <span className="font-normal text-[#526359]">(min 6 characters)</span>
                </label>
                <div className="relative">
                  <input
                    id="signup-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Create a strong password"
                    minLength={6}
                    className="w-full min-h-[48px] rounded-xl border border-[#D4DFD7] bg-white pl-4 pr-12 text-base text-[#111C16] placeholder:text-[#86998E] focus:outline-none focus:border-[#14532D] focus:ring-2 focus:ring-[#14532D]/15"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-1 top-1 min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-[#526359] hover:bg-[#F1F5F2] cursor-pointer"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="signup-confirm" className="block text-sm font-semibold text-[#111C16] mb-1.5">
                  Confirm Password *
                </label>
                <input
                  id="signup-confirm"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repeat password"
                  minLength={6}
                  className="w-full min-h-[48px] rounded-xl border border-[#D4DFD7] bg-white px-4 text-base text-[#111C16] placeholder:text-[#86998E] focus:outline-none focus:border-[#14532D] focus:ring-2 focus:ring-[#14532D]/15"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full min-h-[52px] rounded-xl bg-[#14532D] text-white text-base font-semibold hover:bg-[#0F3F22] active:scale-[0.99] transition disabled:opacity-60 cursor-pointer"
              >
                {loading ? 'Creating account...' : 'Create Driver Account'}
              </button>
            </form>
          )}

          <div className="mt-6">
            <PWAInstallButton />
          </div>
        </div>
      </div>

      {/* Forgot password modal */}
      {showForgot && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="forgot-title"
        >
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl border border-[#E2E8E4]">
            <div className="flex items-start justify-between gap-3">
              <h3 id="forgot-title" className="text-lg font-bold text-[#111C16]">
                Password Recovery
              </h3>
              <button
                type="button"
                onClick={() => setShowForgot(false)}
                className="min-w-[40px] min-h-[40px] -mt-2 -mr-2 flex items-center justify-center rounded-lg text-[#526359] hover:bg-[#F1F5F2] cursor-pointer"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="mt-2 text-sm text-[#526359] leading-relaxed">
              Enter your driver username and contact details so your fleet administrator can help reset your
              app password.
            </p>

            {forgotMsg ? (
              <div className="mt-4 rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] p-3.5 text-sm text-[#14532D] flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{forgotMsg}</span>
              </div>
            ) : (
              <form onSubmit={handleForgotSubmit} className="mt-4 space-y-3">
                {forgotErr && (
                  <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                    {forgotErr}
                  </p>
                )}
                <input
                  type="text"
                  value={forgotUser}
                  onChange={(e) => setForgotUser(e.target.value)}
                  placeholder="Your username"
                  className="w-full min-h-[44px] rounded-xl border border-[#D4DFD7] px-3.5 text-sm text-[#111C16] focus:outline-none focus:border-[#14532D]"
                  required
                />
                <input
                  type="text"
                  value={forgotContact}
                  onChange={(e) => setForgotContact(e.target.value)}
                  placeholder="Phone number or email"
                  className="w-full min-h-[44px] rounded-xl border border-[#D4DFD7] px-3.5 text-sm text-[#111C16] focus:outline-none focus:border-[#14532D]"
                  required
                />
                <button
                  type="submit"
                  disabled={forgotLoading}
                  className="w-full min-h-[44px] rounded-xl bg-[#14532D] text-white text-sm font-semibold hover:bg-[#0F3F22] disabled:opacity-60 cursor-pointer"
                >
                  {forgotLoading ? 'Submitting...' : 'Request Password Reset'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
