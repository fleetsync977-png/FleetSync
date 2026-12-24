import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  Home,
  FileText,
  MessageSquarePlus,
  Bell,
  User,
  MapPin,
  LogOut,
  WifiOff,
  ChevronRight,
  ShieldCheck,
  X,
} from 'lucide-react';
import {FleetSyncLogo} from './components/FleetSyncLogo';
import {LoginScreen} from './components/LoginScreen';
import {ReportForm} from './components/ReportForm';
import {ReportsView, statusIconAndColor} from './components/ReportsView';
import {LocationTrackingPanel} from './components/LocationTrackingPanel';
import {NotificationsView} from './components/NotificationsView';
import {ProfileView} from './components/ProfileView';
import {useOnlineStatus} from './hooks/useOnlineStatus';
import type {
  AuthSession,
  DriverTab,
  FieldReport,
  FleetNotification,
  GpsPoint,
  ReportCategory,
} from './types';

export default function App() {
  const isOnline = useOnlineStatus();
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  const [session, setSession] = useState<AuthSession | null>(null);
  const [driverTab, setDriverTab] = useState<DriverTab>('home');
  const [showLocationPanel, setShowLocationPanel] = useState(false);
  const [reportFormCategory, setReportFormCategory] = useState<ReportCategory>('Vehicle Breakdown');

  const [reports, setReports] = useState<FieldReport[]>([]);
  const [notifications, setNotifications] = useState<FleetNotification[]>([]);
  const [nowClock, setNowClock] = useState(() => new Date());

  // GPS Tracking state
  const [trackingActive, setTrackingActive] = useState(false);
  const [trackingConsentPrompt, setTrackingConsentPrompt] = useState(false);
  const [trackingIntervalSec, setTrackingIntervalSec] = useState<15 | 20 | 30>(20);
  const [currentLocation, setCurrentLocation] = useState<GpsPoint | null>(null);
  const [lastSentAt, setLastSentAt] = useState<string | null>(null);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [queuedUpdate, setQueuedUpdate] = useState<GpsPoint | null>(null);

  const watchIdRef = useRef<number | null>(null);
  const lastSendTsRef = useRef<number>(0);
  const wsRef = useRef<WebSocket | null>(null);
  const sessionRef = useRef<AuthSession | null>(null);
  const trackingIntervalRef = useRef<number>(20);
  const trackingActiveRef = useRef<boolean>(false);

  sessionRef.current = session;
  trackingIntervalRef.current = trackingIntervalSec;
  trackingActiveRef.current = trackingActive;

  // Listen for Google Maps Platform quota exhaustion event
  useEffect(() => {
    const onQuota = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  // Clock update every 30s for dashboard
  useEffect(() => {
    const id = window.setInterval(() => setNowClock(new Date()), 30000);
    return () => window.clearInterval(id);
  }, []);

  const authHeaders = useCallback(
    (token: string) => ({
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    }),
    []
  );

  const refreshData = useCallback(
    async (activeSession: AuthSession) => {
      try {
        const [repRes, notifRes] = await Promise.all([
          fetch('/api/reports', {headers: {Authorization: `Bearer ${activeSession.token}`}}),
          fetch('/api/notifications', {headers: {Authorization: `Bearer ${activeSession.token}`}}),
        ]);
        if (repRes.ok) {
          const d = await repRes.json();
          setReports(Array.isArray(d.reports) ? d.reports : []);
        }
        if (notifRes.ok) {
          const d = await notifRes.json();
          setNotifications(Array.isArray(d.notifications) ? d.notifications : []);
        }
      } catch {
        // Offline or transient error
      }
    },
    []
  );

  const sendLocationPoint = useCallback(
    async (pt: GpsPoint) => {
      const s = sessionRef.current;
      if (!s || s.role !== 'driver') return;
      if (!navigator.onLine) {
        setQueuedUpdate(pt);
        return;
      }
      try {
        const res = await fetch('/api/location', {
          method: 'POST',
          headers: authHeaders(s.token),
          body: JSON.stringify({
            latitude: pt.latitude,
            longitude: pt.longitude,
            accuracy: pt.accuracy,
            timestamp: pt.timestamp,
            vehicleNumber: s.vehicleNumber || 'UNASSIGNED',
            trackingStatus: 'Active',
          }),
        });
        if (res.ok) {
          setLastSentAt(new Date().toISOString());
          setQueuedUpdate(null);
          lastSendTsRef.current = Date.now();
        } else {
          setQueuedUpdate(pt);
        }
      } catch {
        setQueuedUpdate(pt);
      }
    },
    [authHeaders]
  );

  // Flush queued GPS update when back online
  useEffect(() => {
    if (isOnline && queuedUpdate && trackingActive && session?.role === 'driver') {
      void sendLocationPoint(queuedUpdate);
    }
  }, [isOnline, queuedUpdate, trackingActive, session, sendLocationPoint]);

  const stopGpsTracking = useCallback(async (notifyServer = true) => {
    if (watchIdRef.current !== null && 'geolocation' in navigator) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setTrackingActive(false);
    setQueuedUpdate(null);
    const s = sessionRef.current;
    if (notifyServer && s && s.role === 'driver') {
      try {
        await fetch('/api/location/stop', {
          method: 'POST',
          headers: {Authorization: `Bearer ${s.token}`},
        });
      } catch {
        // Ignore network errors during stop
      }
    }
  }, []);

  const beginGpsWatch = useCallback(() => {
    setGpsError(null);
    if (!('geolocation' in navigator)) {
      setGpsError('GPS geolocation is not supported on this device or browser.');
      return;
    }
    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
    }
    setTrackingActive(true);
    lastSendTsRef.current = 0;

    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const pt: GpsPoint = {
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracy: Math.round(pos.coords.accuracy || 0),
          timestamp: new Date(pos.timestamp || Date.now()).toISOString(),
        };
        setCurrentLocation(pt);
        setGpsError(null);
        const nowMs = Date.now();
        const intervalMs = trackingIntervalRef.current * 1000;
        if (document.visibilityState === 'visible' && nowMs - lastSendTsRef.current >= intervalMs) {
          void sendLocationPoint(pt);
        }
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          setGpsError('Location permission denied. Enable GPS access in your browser settings to share your location.');
          void stopGpsTracking(true);
        } else {
          setGpsError('Waiting for a clear GPS signal...');
        }
      },
      {enableHighAccuracy: true, maximumAge: 10000, timeout: 15000}
    );
  }, [sendLocationPoint, stopGpsTracking]);

  const requestOneShotGps = useCallback((): Promise<GpsPoint | null> => {
    return new Promise((resolve) => {
      if (!('geolocation' in navigator)) {
        resolve(null);
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const pt: GpsPoint = {
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
            accuracy: Math.round(pos.coords.accuracy || 0),
            timestamp: new Date(pos.timestamp || Date.now()).toISOString(),
          };
          setCurrentLocation(pt);
          resolve(pt);
        },
        () => resolve(null),
        {enableHighAccuracy: true, timeout: 12000}
      );
    });
  }, []);

  // Stop tracking if tab closes
  useEffect(() => {
    const onUnload = () => {
      if (watchIdRef.current !== null && 'geolocation' in navigator) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
    };
    window.addEventListener('pagehide', onUnload);
    window.addEventListener('beforeunload', onUnload);
    return () => {
      window.removeEventListener('pagehide', onUnload);
      window.removeEventListener('beforeunload', onUnload);
    };
  }, []);

  // Real-time WebSocket connection authenticated after connect
  useEffect(() => {
    if (!session) return;
    void refreshData(session);

    let closedByUser = false;
    let reconnectTimer: number | null = null;

    const connect = () => {
      if (closedByUser) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
      wsRef.current = ws;

      ws.onopen = () => {
        ws.send(JSON.stringify({type: 'auth', token: session.token}));
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(String(event.data)) as {
            type?: string;
            report?: FieldReport;
            notification?: FleetNotification;
          };
          if (msg.type === 'report:updated' && msg.report) {
            const updated = msg.report;
            setReports((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
          } else if (msg.type === 'notification:new' && msg.notification) {
            const notif = msg.notification;
            setNotifications((prev) => (prev.some((n) => n.id === notif.id) ? prev : [notif, ...prev]));
          }
        } catch {
          // Ignore malformed packet
        }
      };

      ws.onclose = () => {
        if (!closedByUser) {
          reconnectTimer = window.setTimeout(connect, 3500);
        }
      };
    };

    connect();

    return () => {
      closedByUser = true;
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [session, refreshData]);

  const handleAuthenticated = (newSession: AuthSession) => {
    setSession(newSession);
    setDriverTab('home');
    setShowLocationPanel(false);
    if (newSession.role === 'driver') {
      // Prompt clearly for GPS consent after driver logs in
      setTrackingConsentPrompt(true);
    }
  };

  const handleLogout = async () => {
    await stopGpsTracking(true);
    if (session) {
      try {
        await fetch('/api/auth/logout', {
          method: 'POST',
          headers: {Authorization: `Bearer ${session.token}`},
        });
      } catch {
        // Proceed with client logout
      }
    }
    setSession(null);
    setReports([]);
    setNotifications([]);
    setCurrentLocation(null);
    setLastSentAt(null);
    setGpsError(null);
    setTrackingConsentPrompt(false);
  };

  const unreadCount = useMemo(() => {
    if (!session) return 0;
    const uname = session.username.toLowerCase();
    return notifications.filter((n) => !n.readBy.includes(uname)).length;
  }, [notifications, session]);

  const handleMarkRead = async (id: string) => {
    if (!session) return;
    const uname = session.username.toLowerCase();
    setNotifications((prev) =>
      prev.map((n) => (n.id === id && !n.readBy.includes(uname) ? {...n, readBy: [...n.readBy, uname]} : n))
    );
    await fetch(`/api/notifications/${encodeURIComponent(id)}/read`, {
      method: 'POST',
      headers: {Authorization: `Bearer ${session.token}`},
    });
  };

  const handleMarkAllRead = async () => {
    if (!session) return;
    const uname = session.username.toLowerCase();
    setNotifications((prev) =>
      prev.map((n) => (n.readBy.includes(uname) ? n : {...n, readBy: [...n.readBy, uname]}))
    );
    await fetch('/api/notifications/read-all', {
      method: 'POST',
      headers: {Authorization: `Bearer ${session.token}`},
    });
  };

  const quotaBanner = mapsQuotaExceeded ? (
    <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
      <span>
        Google Maps Platform quota reached. If you are the app owner, visit{' '}
        <a
          href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
          target="_blank"
          rel="noopener noreferrer"
          className="underline font-semibold text-amber-950 hover:text-amber-800"
        >
          maps developer site
        </a>{' '}
        for instructions to update your account.
      </span>
    </div>
  ) : null;

  if (!session) {
    return (
      <>
        {quotaBanner}
        <LoginScreen onAuthenticated={handleAuthenticated} />
      </>
    );
  }

  const navigateTab = (tab: DriverTab, category?: ReportCategory) => {
    setShowLocationPanel(false);
    if (category) setReportFormCategory(category);
    setDriverTab(tab);
  };

  const openTracking = () => {
    setShowLocationPanel(true);
  };

  const navItems: {id: DriverTab; label: string; icon: React.ReactNode; badge?: number}[] = [
    {id: 'home', label: 'Home', icon: <Home className="w-5 h-5" />},
    {id: 'reports', label: 'Reports', icon: <FileText className="w-5 h-5" />},
    {id: 'feedback', label: 'Feedback', icon: <MessageSquarePlus className="w-5 h-5" />},
    {id: 'notifications', label: 'Notifications', icon: <Bell className="w-5 h-5" />, badge: unreadCount},
    {id: 'profile', label: 'Profile', icon: <User className="w-5 h-5" />},
  ];

  const recentReports = reports.slice(0, 3);
  const recentNotifs = notifications.slice(0, 2);

  return (
    <div className="min-h-screen bg-[#F8FAF9] flex flex-col lg:flex-row">
      {quotaBanner}

      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col bg-white border-r border-[#E2E8E4] p-5 justify-between sticky top-0 h-screen">
        <div className="space-y-6">
          <FleetSyncLogo size="sm" showWordmark />
          <nav className="space-y-1">
            {navItems.map((item) => {
              const active = !showLocationPanel && driverTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTab(item.id, item.id === 'feedback' ? 'Driver Feedback' : 'Vehicle Breakdown')}
                  className={`w-full min-h-[44px] px-3.5 rounded-xl flex items-center justify-between text-sm font-semibold transition cursor-pointer ${
                    active ? 'bg-[#14532D] text-white' : 'text-[#35463D] hover:bg-[#F1F5F2]'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    {item.icon}
                    <span>{item.label}</span>
                  </span>
                  {item.badge && item.badge > 0 ? (
                    <span className={`text-xs font-bold tabular-nums px-2 py-0.5 rounded-full ${active ? 'bg-white text-[#14532D]' : 'bg-[#14532D] text-white'}`}>
                      {item.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
            <button
              type="button"
              onClick={openTracking}
              className={`w-full min-h-[44px] px-3.5 rounded-xl flex items-center gap-3 text-sm font-semibold transition cursor-pointer ${
                showLocationPanel ? 'bg-[#14532D] text-white' : 'text-[#35463D] hover:bg-[#F1F5F2]'
              }`}
            >
              <MapPin className="w-5 h-5" />
              <span>Location Tracking</span>
            </button>
          </nav>
        </div>

        <div className="pt-4 border-t border-[#E2E8E4] space-y-3">
          <div className="text-xs">
            <p className="font-semibold text-[#111C16] truncate">{session.driverName}</p>
            <p className="text-[#526359] tabular-nums">{session.driverId} · {session.vehicleNumber || 'No truck set'}</p>
          </div>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4DFD7] text-sm font-semibold text-[#111C16] hover:bg-[#F1F5F2] flex items-center justify-center gap-2 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Compact Mobile Top Bar (52px) */}
        <header className="lg:hidden sticky top-0 z-30 h-[52px] bg-[#14532D] text-white px-4 flex items-center justify-between gap-3">
          <FleetSyncLogo size="sm" showWordmark tone="light" />
          <button
            type="button"
            onClick={openTracking}
            className="min-h-[36px] px-3 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <span
              className={`w-2 h-2 rounded-full ${
                trackingActive ? 'bg-[#4ADE80] animate-pulse' : 'bg-white/50'
              }`}
            />
            <span>{trackingActive ? 'GPS Active' : 'GPS Off'}</span>
          </button>
        </header>

        {!isOnline && (
          <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 text-xs text-amber-900 flex items-center justify-center gap-2">
            <WifiOff className="w-3.5 h-3.5 shrink-0" />
            <span>Offline — location updates will queue until connection returns.</span>
          </div>
        )}

        <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 py-5 sm:py-7 pb-24 lg:pb-10">
          {showLocationPanel ? (
            <LocationTrackingPanel
              session={session}
              trackingActive={trackingActive}
              trackingIntervalSec={trackingIntervalSec}
              onIntervalChange={(sec) => setTrackingIntervalSec(sec)}
              currentLocation={currentLocation}
              lastSentAt={lastSentAt}
              queuedUpdatesCount={queuedUpdate ? 1 : 0}
              gpsError={gpsError}
              isOnline={isOnline}
              onStartTracking={() => setTrackingConsentPrompt(true)}
              onStopTracking={() => void stopGpsTracking(true)}
            />
          ) : driverTab === 'home' ? (
            <div className="space-y-6">
              {/* Driver Welcome Header */}
              <section className="bg-white rounded-2xl border border-[#E2E8E4] p-5 sm:p-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h1 className="text-2xl font-bold text-[#111C16] tracking-tight">
                      Welcome, {session.driverName}
                    </h1>
                    <p className="mt-1 text-sm text-[#526359] tabular-nums">
                      {session.accountStatus} · {session.driverId}
                      {session.vehicleNumber ? ` · Truck ${session.vehicleNumber}` : ''} ·{' '}
                      {nowClock.toLocaleDateString([], {weekday: 'short', month: 'short', day: 'numeric'})}{' '}
                      {nowClock.toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'})}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={openTracking}
                    className={`min-h-[44px] px-4 rounded-xl text-sm font-semibold inline-flex items-center gap-2 transition whitespace-nowrap shrink-0 cursor-pointer ${
                      trackingActive
                        ? 'bg-[#F0FDF4] text-[#14532D] border border-[#BBF7D0]'
                        : 'bg-[#F1F5F2] text-[#35463D] border border-[#D4DFD7]'
                    }`}
                  >
                    <span
                      className={`w-2 h-2 rounded-full ${
                        trackingActive ? 'bg-[#16A34A] animate-pulse' : 'bg-[#94A3B8]'
                      }`}
                    />
                    <span>{trackingActive ? 'Location Tracking Active' : 'Location Tracking Off'}</span>
                  </button>
                </div>
              </section>

              {/* 6 Large Easy-to-Tap Dashboard Buttons */}
              <section className="grid grid-cols-2 md:grid-cols-3 gap-3 sm:gap-4">
                <button
                  type="button"
                  onClick={() => navigateTab('feedback', 'Vehicle Breakdown')}
                  className="min-h-[112px] rounded-2xl bg-[#14532D] text-white p-5 text-left hover:bg-[#0F3F22] active:scale-[0.98] transition flex flex-col justify-between cursor-pointer"
                >
                  <FileText className="w-6 h-6" />
                  <span className="text-base font-bold leading-snug">Submit Field Report</span>
                </button>

                <button
                  type="button"
                  onClick={() => navigateTab('feedback', 'Driver Feedback')}
                  className="min-h-[112px] rounded-2xl bg-white border border-[#E2E8E4] text-[#111C16] p-5 text-left hover:bg-[#F0FDF4] hover:border-[#BBF7D0] active:scale-[0.98] transition flex flex-col justify-between cursor-pointer"
                >
                  <MessageSquarePlus className="w-6 h-6 text-[#14532D]" />
                  <span className="text-base font-bold leading-snug">Driver Feedback</span>
                </button>

                <button
                  type="button"
                  onClick={() => navigateTab('reports')}
                  className="min-h-[112px] rounded-2xl bg-white border border-[#E2E8E4] text-[#111C16] p-5 text-left hover:bg-[#F0FDF4] hover:border-[#BBF7D0] active:scale-[0.98] transition flex flex-col justify-between cursor-pointer"
                >
                  <FileText className="w-6 h-6 text-[#14532D]" />
                  <div>
                    <span className="text-base font-bold leading-snug block">View My Reports</span>
                    <span className="text-xs text-[#526359] tabular-nums">{reports.length} submitted</span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={openTracking}
                  className="min-h-[112px] rounded-2xl bg-white border border-[#E2E8E4] text-[#111C16] p-5 text-left hover:bg-[#F0FDF4] hover:border-[#BBF7D0] active:scale-[0.98] transition flex flex-col justify-between cursor-pointer"
                >
                  <MapPin className="w-6 h-6 text-[#14532D]" />
                  <div>
                    <span className="text-base font-bold leading-snug block">Location Tracking</span>
                    <span className="text-xs text-[#526359]">
                      {trackingActive ? 'Active foreground' : 'Tap to enable'}
                    </span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => navigateTab('notifications')}
                  className="min-h-[112px] rounded-2xl bg-white border border-[#E2E8E4] text-[#111C16] p-5 text-left hover:bg-[#F0FDF4] hover:border-[#BBF7D0] active:scale-[0.98] transition flex flex-col justify-between cursor-pointer"
                >
                  <Bell className="w-6 h-6 text-[#14532D]" />
                  <div>
                    <span className="text-base font-bold leading-snug block">Notifications</span>
                    <span className="text-xs text-[#526359] tabular-nums">
                      {unreadCount > 0 ? `${unreadCount} unread` : 'All caught up'}
                    </span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  className="min-h-[112px] rounded-2xl bg-white border border-[#E2E8E4] text-[#111C16] p-5 text-left hover:bg-red-50 hover:border-red-200 active:scale-[0.98] transition flex flex-col justify-between cursor-pointer"
                >
                  <LogOut className="w-6 h-6 text-[#526359]" />
                  <span className="text-base font-bold leading-snug">Logout</span>
                </button>
              </section>

              {/* Recent Reports & Notifications */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <section className="bg-white rounded-2xl border border-[#E2E8E4] overflow-hidden">
                  <div className="px-5 py-4 border-b border-[#E2E8E4] flex items-center justify-between">
                    <h2 className="text-sm font-bold text-[#111C16]">Recent Submitted Reports</h2>
                    <button
                      type="button"
                      onClick={() => navigateTab('reports')}
                      className="text-xs font-semibold text-[#14532D] hover:underline cursor-pointer"
                    >
                      View all
                    </button>
                  </div>
                  {recentReports.length === 0 ? (
                    <div className="p-6 text-sm text-[#526359]">
                      No field reports submitted yet. Use Submit Field Report when you encounter an issue.
                    </div>
                  ) : (
                    <div className="divide-y divide-[#E2E8E4]">
                      {recentReports.map((r) => {
                        const st = statusIconAndColor(r.status);
                        return (
                          <button
                            key={r.id}
                            type="button"
                            onClick={() => navigateTab('reports')}
                            className="w-full text-left px-5 py-3.5 hover:bg-[#F8FAF9] flex items-center justify-between gap-3 cursor-pointer"
                          >
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-[#111C16] truncate">{r.title}</p>
                              <p className="text-xs text-[#526359] mt-0.5 tabular-nums">
                                {r.referenceNumber} · {r.category} ·{' '}
                                <span className={`font-semibold ${st.color}`}>{r.status}</span>
                              </p>
                            </div>
                            <ChevronRight className="w-4 h-4 text-[#86998E] shrink-0" />
                          </button>
                        );
                      })}
                    </div>
                  )}
                </section>

                <section className="bg-white rounded-2xl border border-[#E2E8E4] overflow-hidden">
                  <div className="px-5 py-4 border-b border-[#E2E8E4] flex items-center justify-between">
                    <h2 className="text-sm font-bold text-[#111C16]">Dispatch Notifications</h2>
                    <button
                      type="button"
                      onClick={() => navigateTab('notifications')}
                      className="text-xs font-semibold text-[#14532D] hover:underline cursor-pointer"
                    >
                      Open inbox
                    </button>
                  </div>
                  {recentNotifs.length === 0 ? (
                    <div className="p-6 text-sm text-[#526359]">
                      No notifications yet. Management replies and announcements appear here.
                    </div>
                  ) : (
                    <div className="divide-y divide-[#E2E8E4]">
                      {recentNotifs.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => navigateTab('notifications')}
                          className="w-full text-left px-5 py-3.5 hover:bg-[#F8FAF9] cursor-pointer"
                        >
                          <p className="text-sm font-semibold text-[#111C16] truncate">{n.title}</p>
                          <p className="text-xs text-[#526359] mt-0.5 line-clamp-2">{n.message}</p>
                        </button>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            </div>
          ) : driverTab === 'reports' ? (
            <ReportsView
              reports={reports}
              token={session.token}
              onNewReport={() => navigateTab('feedback', 'Vehicle Breakdown')}
            />
          ) : driverTab === 'feedback' ? (
            <ReportForm
              key={reportFormCategory}
              session={session}
              initialCategory={reportFormCategory}
              currentLocation={currentLocation}
              onRequestLocation={requestOneShotGps}
              onSubmitted={(created) => {
                setReports((prev) => (prev.some((r) => r.id === created.id) ? prev : [created, ...prev]));
              }}
              onUpdateVehicle={(veh) =>
                setSession((prev) => (prev ? {...prev, vehicleNumber: veh} : prev))
              }
            />
          ) : driverTab === 'notifications' ? (
            <NotificationsView
              notifications={notifications}
              username={session.username}
              onMarkRead={(id) => void handleMarkRead(id)}
              onMarkAllRead={() => void handleMarkAllRead()}
            />
          ) : (
            <ProfileView
              session={session}
              onProfileSaved={(driverName, vehicleNumber, contact) =>
                setSession((prev) => (prev ? {...prev, driverName, vehicleNumber, contact} : prev))
              }
              onLogout={() => void handleLogout()}
            />
          )}
        </main>

        {/* Mobile Fixed Bottom Navigation Bar (64px) */}
        <nav
          aria-label="Driver navigation"
          className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-16 pb-safe bg-white/95 backdrop-blur-md border-t border-[#E2E8E4] grid grid-cols-5 items-center"
        >
          {navItems.map((item) => {
            const active = !showLocationPanel && driverTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTab(item.id, item.id === 'feedback' ? 'Driver Feedback' : 'Vehicle Breakdown')}
                className={`relative h-full min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition cursor-pointer ${
                  active ? 'text-[#14532D]' : 'text-[#6E8075]'
                }`}
              >
                {item.icon}
                <span className="text-[10px] font-semibold tracking-tight whitespace-nowrap">
                  {item.label}
                </span>
                {item.badge && item.badge > 0 ? (
                  <span className="absolute top-1.5 right-3.5 min-w-[16px] h-4 px-1 rounded-full bg-[#14532D] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {item.badge > 9 ? '9+' : item.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Explicit GPS Privacy & Consent Modal */}
      {trackingConsentPrompt && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="gps-consent-title"
        >
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl border border-[#E2E8E4]">
            <div className="flex items-start justify-between gap-3">
              <div className="w-11 h-11 rounded-xl bg-[#F0FDF4] text-[#14532D] flex items-center justify-center shrink-0">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <button
                type="button"
                onClick={() => setTrackingConsentPrompt(false)}
                className="min-w-[40px] min-h-[40px] -mt-1 -mr-1 flex items-center justify-center rounded-lg text-[#526359] hover:bg-[#F1F5F2] cursor-pointer"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <h3 id="gps-consent-title" className="text-lg font-bold text-[#111C16] mt-4">
              Share GPS Location While On Duty?
            </h3>
            <p className="mt-2 text-sm text-[#526359] leading-relaxed">
              FleetSync shares your coordinates with dispatch every {trackingIntervalSec} seconds{' '}
              <strong className="text-[#111C16]">only while this app is open and you are signed in</strong>.
              Tracking stops immediately when you log out or close the app. You can pause or stop at any time.
            </p>
            <div className="mt-6 flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setTrackingConsentPrompt(false);
                  beginGpsWatch();
                }}
                className="flex-1 min-h-[48px] rounded-xl bg-[#14532D] text-white text-sm font-semibold hover:bg-[#0F3F22] transition cursor-pointer"
              >
                Allow &amp; Start Tracking
              </button>
              <button
                type="button"
                onClick={() => setTrackingConsentPrompt(false)}
                className="min-h-[48px] px-4 rounded-xl border border-[#D4DFD7] text-sm font-semibold text-[#35463D] hover:bg-[#F1F5F2] transition cursor-pointer"
              >
                Not Now
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
