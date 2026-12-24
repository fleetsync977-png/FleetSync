import React, {useState} from 'react';
import {
  LogOut,
  CheckCircle2,
  ShieldCheck,
  User,
} from 'lucide-react';
import {PWAInstallButton} from './PWAInstallButton';
import type {AuthSession} from '../types';

interface ProfileViewProps {
  session: AuthSession;
  onProfileSaved: (driverName: string, vehicleNumber: string, contact: string) => void;
  onLogout: () => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  session,
  onProfileSaved,
  onLogout,
}) => {
  const [driverName, setDriverName] = useState(session.driverName);
  const [vehicleNumber, setVehicleNumber] = useState(session.vehicleNumber);
  const [contact, setContact] = useState(session.contact || '');
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedNotice(false);
    setError(null);
    try {
      const res = await fetch('/api/profile', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.token}`,
        },
        body: JSON.stringify({
          driverName: driverName.trim() || session.username,
          vehicleNumber: vehicleNumber.trim().toUpperCase(),
          contact: contact.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not update profile.');
        return;
      }
      onProfileSaved(data.driverName, data.vehicleNumber, data.contact || '');
      setSavedNotice(true);
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5 max-w-2xl">
      <div className="bg-white rounded-2xl border border-[#E2E8E4] p-5 sm:p-6">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-[#14532D] text-white flex items-center justify-center shrink-0">
            <User className="w-7 h-7" />
          </div>
          <div className="min-w-0">
            <h2 className="text-xl font-bold text-[#111C16] truncate">{session.driverName}</h2>
            <p className="text-xs text-[#526359] mt-0.5 tabular-nums">
              {session.driverId} · @{session.username} · {session.accountStatus}
            </p>
          </div>
        </div>

        <form onSubmit={handleSave} className="mt-6 pt-5 border-t border-[#E2E8E4] space-y-4">
          <div>
            <label htmlFor="profile-name" className="block text-sm font-semibold text-[#111C16] mb-1.5">
              Full Name
            </label>
            <input
              id="profile-name"
              type="text"
              value={driverName}
              onChange={(e) => setDriverName(e.target.value)}
              maxLength={80}
              className="w-full min-h-[48px] rounded-xl border border-[#D4DFD7] px-4 text-base text-[#111C16] focus:outline-none focus:border-[#14532D]"
            />
          </div>

          <div>
            <label htmlFor="profile-vehicle" className="block text-sm font-semibold text-[#111C16] mb-1.5">
              Assigned Truck / Vehicle Number
            </label>
            <input
              id="profile-vehicle"
              type="text"
              value={vehicleNumber}
              onChange={(e) => setVehicleNumber(e.target.value.toUpperCase())}
              placeholder="e.g. FS-204"
              maxLength={32}
              className="w-full min-h-[48px] rounded-xl border border-[#D4DFD7] px-4 text-base text-[#111C16] focus:outline-none focus:border-[#14532D] uppercase"
            />
          </div>

          <div>
            <label htmlFor="profile-contact" className="block text-sm font-semibold text-[#111C16] mb-1.5">
              Phone or Email
            </label>
            <input
              id="profile-contact"
              type="text"
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              placeholder="For account recovery"
              maxLength={120}
              className="w-full min-h-[48px] rounded-xl border border-[#D4DFD7] px-4 text-base text-[#111C16] focus:outline-none focus:border-[#14532D]"
            />
          </div>

          {error && <p className="text-xs text-red-700">{error}</p>}
          {savedNotice && (
            <p className="text-xs text-[#14532D] font-semibold flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" />
              <span>Driver profile saved.</span>
            </p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="min-h-[48px] px-5 rounded-xl bg-[#14532D] text-white text-sm font-semibold hover:bg-[#0F3F22] transition disabled:opacity-60 cursor-pointer"
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </form>
      </div>

      <div className="bg-white rounded-2xl border border-[#E2E8E4] p-5 sm:p-6 space-y-4">
        <div className="flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-[#14532D] shrink-0 mt-0.5" />
          <div className="text-sm text-[#35463D] space-y-1">
            <p className="font-semibold text-[#111C16]">Driver Account &amp; Privacy</p>
            <p className="text-xs text-[#526359] leading-relaxed">
              Your driver profile, reports, photos, and GPS history belong exclusively to your FleetSync Driver App account.
              Passwords are stored securely using salted encryption on the app server.
            </p>
          </div>
        </div>

        <PWAInstallButton />

        <button
          type="button"
          onClick={onLogout}
          className="w-full min-h-[48px] rounded-xl border border-red-200 bg-red-50 text-red-800 text-sm font-semibold hover:bg-red-100 transition inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>Logout &amp; Stop GPS Tracking</span>
        </button>
      </div>
    </div>
  );
};
