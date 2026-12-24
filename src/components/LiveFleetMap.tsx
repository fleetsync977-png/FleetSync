import React, {useMemo, useState} from 'react';
import {AdvancedMarker, InfoWindow, Map as GoogleMap, Pin} from '@vis.gl/react-google-maps';
import {MapPin, Navigation, Clock} from 'lucide-react';
import type {DriverLocationRecord} from '../types';

interface LiveFleetMapProps {
  locations: DriverLocationRecord[];
  focusUsername?: string | null;
  heightClass?: string;
}

const DEFAULT_CENTER = {lat: 39.8283, lng: -98.5795};

export const LiveFleetMap: React.FC<LiveFleetMapProps> = ({
  locations,
  focusUsername = null,
  heightClass = 'h-[360px]',
}) => {
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const mapsKeyPresent = Boolean((import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) || '');

  const validLocations = useMemo(
    () => locations.filter((l) => Number.isFinite(l.latitude) && Number.isFinite(l.longitude)),
    [locations]
  );

  const selectedLocation = useMemo(() => {
    if (!selectedKey) return null;
    return validLocations.find((l) => l.driverUsername.toLowerCase() === selectedKey.toLowerCase()) || null;
  }, [selectedKey, validLocations]);

  const focusedCenter = useMemo(() => {
    if (focusUsername) {
      const target = validLocations.find((l) => l.driverUsername.toLowerCase() === focusUsername.toLowerCase());
      if (target) return {lat: target.latitude, lng: target.longitude};
    }
    if (validLocations.length > 0) {
      return {lat: validLocations[0].latitude, lng: validLocations[0].longitude};
    }
    return DEFAULT_CENTER;
  }, [focusUsername, validLocations]);

  const defaultZoom = validLocations.length === 1 ? 14 : validLocations.length > 1 ? 6 : 4;

  if (!mapsKeyPresent) {
    return (
      <div className={`w-full ${heightClass} rounded-2xl bg-[#F1F5F2] border border-[#E2E8E4] flex flex-col items-center justify-center p-6 text-center`}>
        <MapPin className="w-8 h-8 text-[#14532D] mb-2" />
        <p className="text-sm font-semibold text-[#111C16]">Google Maps key not configured</p>
        <p className="text-xs text-[#526359] mt-1 max-w-xs">
          Set VITE_GOOGLE_MAPS_API_KEY in your environment to render live driver positions on the map.
        </p>
      </div>
    );
  }

  return (
    <div className={`relative w-full ${heightClass} rounded-2xl overflow-hidden border border-[#E2E8E4] bg-[#EBF1EC]`}>
      <GoogleMap
        mapId="DEMO_MAP_ID"
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        defaultCenter={focusedCenter}
        defaultZoom={defaultZoom}
        gestureHandling="greedy"
        disableDefaultUI={false}
        mapTypeControl={false}
        streetViewControl={false}
        fullscreenControl={true}
        style={{width: '100%', height: '100%'}}
      >
        {validLocations.map((loc) => {
          const isActive = loc.trackingStatus === 'Active';
          return (
            <AdvancedMarker
              key={loc.driverUsername}
              position={{lat: loc.latitude, lng: loc.longitude}}
              title={`${loc.driverName} (${loc.vehicleNumber})`}
              onClick={() => setSelectedKey(loc.driverUsername)}
            >
              <Pin
                background={isActive ? '#14532D' : '#64748B'}
                borderColor="#FFFFFF"
                glyphColor="#FFFFFF"
                glyphText={loc.vehicleNumber.slice(0, 2) || 'FS'}
              />
            </AdvancedMarker>
          );
        })}

        {selectedLocation && (
          <InfoWindow
            position={{lat: selectedLocation.latitude, lng: selectedLocation.longitude}}
            onCloseClick={() => setSelectedKey(null)}
          >
            <div className="p-1 min-w-[180px] text-[#111C16]">
              <p className="text-sm font-bold leading-snug">{selectedLocation.driverName}</p>
              <p className="text-xs text-[#526359] mt-0.5">
                {selectedLocation.driverId} · Truck {selectedLocation.vehicleNumber || 'Unassigned'}
              </p>
              <div className="mt-2 space-y-1 text-xs text-[#35463D]">
                <p className="font-mono tabular-nums flex items-center gap-1.5">
                  <Navigation className="w-3 h-3 text-[#14532D]" />
                  {selectedLocation.latitude.toFixed(5)}, {selectedLocation.longitude.toFixed(5)}
                </p>
                <p className="flex items-center gap-1.5 tabular-nums">
                  <Clock className="w-3 h-3 text-[#526359]" />
                  {new Date(selectedLocation.timestamp).toLocaleTimeString()} · ±{selectedLocation.accuracy}m
                </p>
                <p className="font-semibold text-[#14532D] pt-0.5">
                  Status: {selectedLocation.trackingStatus}
                </p>
              </div>
            </div>
          </InfoWindow>
        )}
      </GoogleMap>

      {validLocations.length === 0 && (
        <div className="pointer-events-none absolute inset-x-4 bottom-4 flex justify-center">
          <div className="rounded-xl bg-white/95 backdrop-blur-sm border border-[#E2E8E4] px-4 py-2.5 text-center shadow-sm">
            <p className="text-xs font-semibold text-[#111C16]">Waiting for active GPS coordinates</p>
            <p className="text-[11px] text-[#526359] mt-0.5">
              Markers appear automatically when drivers start location tracking.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
