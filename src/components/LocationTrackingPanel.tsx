import React from 'react';
import {
  MapPin,
  ShieldCheck,
  Play,
  Square,
  WifiOff,
  Clock,
  Navigation,
  AlertCircle,
} from 'lucide-react';
import {LiveFleetMap} from './LiveFleetMap';
import type {AuthSession, DriverLocationRecord, GpsPoint} from '../types';

interface LocationTrackingPanelProps {
  session: AuthSession;
  trackingActive: boolean;
  trackingIntervalSec: 15 | 20 | 30;
  onIntervalChange: (sec: 15 | 20 | 30) => void;
  currentLocation: GpsPoint | null;
  lastSentAt: string | null;
  queuedUpdatesCount: number;
  gpsError: string | null;
  isOnline: boolean;
  onStartTracking: () => void;
  onStopTracking: () => void;
}

export const LocationTrackingPanel: React.FC<LocationTrackingPanelProps> = ({
  session,
  trackingActive,
  trackingIntervalSec,
  onIntervalChange,
  currentLocation,
  lastSentAt,
  queuedUpdatesCount,
  gpsError,
  isOnline,
  onStartTracking,
  onStopTracking,
}) => {
  const mapRecords: DriverLocationRecord[] = currentLocation
    ? [
        {
          driverUsername: session.username,
          driverId: session.driverId,
          driverName: session.driverName,
          vehicleNumber: session.vehicleNumber || 'UNASSIGNED',
          latitude: currentLocation.latitude,
          longitude: currentLocation.longitude,
          accuracy: currentLocation.accuracy,
          timestamp: currentLocation.timestamp,
          trackingStatus: trackingActive ? 'Active' : 'Offline',
          receivedAt: lastSentAt || currentLocation.timestamp,
        },
      ]
    : [];

  return (
    <div className="space-y-5 max-w-4xl">
      <div className="bg-white rounded-2xl border border-[#E2E8E4] p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-[#111C16]">Location Tracking</h2>
            <p className="text-sm text-[#526359] mt-0.5">
              Shares your GPS position with FleetSync dispatch only while this app is open and you are signed in.
            </p>
          </div>
          {trackingActive ? (
            <button
              type="button"
              onClick={onStopTracking}
              className="inline-flex items-center justify-center gap-2 min-h-[48px] px-5 rounded-xl border border-red-200 bg-red-50 text-red-800 text-sm font-semibold hover:bg-red-100 transition shrink-0 whitespace-nowrap cursor-pointer"
            >
              <Square className="w-4 h-4 fill-current" />
              <span>Stop Tracking</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onStartTracking}
              className="inline-flex items-center justify-center gap-2 min-h-[48px] px-5 rounded-xl bg-[#14532D] text-white text-sm font-semibold hover:bg-[#0F3F22] transition shrink-0 whitespace-nowrap cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Enable GPS Tracking</span>
            </button>
          )}
        </div>

        {gpsError && (
          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{gpsError}</span>
          </div>
        )}

        {!isOnline && (
          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <WifiOff className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              Offline mode active. {queuedUpdatesCount > 0 ? `${queuedUpdatesCount} latest location update queued and will sync when connectivity returns.` : 'Location updates will queue while you remain signed in.'}
            </span>
          </div>
        )}

        {/* Current metrics */}
        <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-4 pt-5 border-t border-[#E2E8E4]">
          <div>
            <p className="text-xs text-[#526359]">Tracking Status</p>
            <p className={`mt-1 text-sm font-bold flex items-center gap-2 ${trackingActive ? 'text-[#14532D]' : 'text-[#526359]'}`}>
              <span
                className={`inline-block w-2 h-2 rounded-full ${
                  trackingActive ? 'bg-[#16A34A] animate-pulse' : 'bg-[#94A3B8]'
                }`}
              />
              <span>{trackingActive ? 'Active (Foreground)' : 'Paused / Off'}</span>
            </p>
          </div>
          <div>
            <p className="text-xs text-[#526359]">Current Coordinates</p>
            <p className="mt-1 text-sm font-mono font-semibold text-[#111C16] tabular-nums flex items-center gap-1.5">
              <Navigation className="w-3.5 h-3.5 text-[#14532D] shrink-0" />
              {currentLocation
                ? `${currentLocation.latitude.toFixed(5)}, ${currentLocation.longitude.toFixed(5)}`
                : 'Waiting for fix'}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#526359]">Last Update &amp; Accuracy</p>
            <p className="mt-1 text-sm text-[#111C16] tabular-nums flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#526359] shrink-0" />
              {lastSentAt
                ? `${new Date(lastSentAt).toLocaleTimeString()} · ±${currentLocation?.accuracy ?? 0}m`
                : 'Not sent yet'}
            </p>
          </div>
        </div>

        {/* Interval selector */}
        <div className="mt-5 pt-5 border-t border-[#E2E8E4] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-[#111C16]">Update Interval</p>
            <p className="text-xs text-[#526359]">Balances dispatch visibility with battery usage.</p>
          </div>
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#EBF1EC] self-start sm:self-auto">
            {([15, 20, 30] as const).map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => onIntervalChange(sec)}
                className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold tabular-nums transition cursor-pointer ${
                  trackingIntervalSec === sec
                    ? 'bg-white text-[#14532D] shadow-sm'
                    : 'text-[#526359] hover:text-[#111C16]'
                }`}
              >
                Every {sec}s
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Live Google Map */}
      <LiveFleetMap
        locations={mapRecords}
        focusUsername={session.username}
        heightClass="h-[340px] sm:h-[400px]"
      />

      {/* Explicit Privacy Disclosure */}
      <div className="rounded-2xl border border-[#E2E8E4] bg-[#F8FAF9] p-5 flex items-start gap-3">
        <ShieldCheck className="w-5 h-5 text-[#14532D] shrink-0 mt-0.5" />
        <div className="text-xs text-[#35463D] leading-relaxed space-y-1">
          <p className="text-sm font-semibold text-[#111C16]">Location Privacy Guarantee</p>
          <p>
            FleetSync never tracks your device without permission and does not run hidden background
            tracking after you close the app or log out. GPS updates are sent only during an active,
            authenticated session with the tracking indicator visible above.
          </p>
          <p className="text-[#526359] pt-0.5 flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 shrink-0" />
            <span>Vehicle attached to pings: {session.vehicleNumber || 'Set your truck number in Profile'}</span>
          </p>
        </div>
      </div>
    </div>
  );
};
