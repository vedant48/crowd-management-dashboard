import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { connectRealtime, type OccupancyUpdate } from './lib/socket';
import type { LiveAlert, Severity } from './lib/types';

export interface FeedAlert extends LiveAlert {
  sample: boolean;
}

interface RealtimeState {
  connected: boolean;
  alerts: FeedAlert[];
  latestOccupancy: OccupancyUpdate | null;
  demoMode: boolean;
  setDemoMode: (on: boolean) => void;
  unread: number;
  markRead: () => void;
  clearAlerts: () => void;
}

const RealtimeContext = createContext<RealtimeState | null>(null);
const MAX_ALERTS = 40;

const SAMPLE_PEOPLE = ['Aarav Menon', 'Priya Raghavan', 'Rohan Bhatia', 'Sneha Iyer', 'Kabir Shah', 'Meera Nair'];
const SAMPLE_ZONES: { name: string; severity: Severity }[] = [
  { name: 'Atrium', severity: 'low' },
  { name: 'Food Court', severity: 'medium' },
  { name: 'Main Entrance', severity: 'high' },
  { name: 'Level 2 Walkway', severity: 'low' },
];
const SAMPLE_SITES = ['Phoenix Marketcity Bengaluru', 'Dubai Mall', 'Tokyo Station'];

function makeSampleAlert(
  zone = SAMPLE_ZONES[Math.floor(Math.random() * SAMPLE_ZONES.length)],
  atOffset = 0,
): FeedAlert {
  const person = SAMPLE_PEOPLE[Math.floor(Math.random() * SAMPLE_PEOPLE.length)];
  const action: 'entry' | 'exit' = Math.random() > 0.35 ? 'entry' : 'exit';
  const at = Date.now() - atOffset;
  return {
    id: `sample-${at}-${Math.random().toString(36).slice(2, 7)}`,
    action,
    personName: person,
    zoneName: zone.name,
    siteName: SAMPLE_SITES[Math.floor(Math.random() * SAMPLE_SITES.length)],
    severity: zone.severity,
    at,
    sample: true,
  };
}

export function RealtimeProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [connected, setConnected] = useState(false);
  const [alerts, setAlerts] = useState<FeedAlert[]>([]);
  const [latestOccupancy, setLatestOccupancy] = useState<OccupancyUpdate | null>(null);
  const [demoMode, setDemoMode] = useState(false);
  const [unread, setUnread] = useState(0);
  const timerRef = useRef<number | null>(null);

  // Read the token from storage so a sign-in or sign-out reconnects the socket.
  useEffect(() => {
    const sync = () => setToken(localStorage.getItem('cms.token'));
    sync();
    const interval = window.setInterval(sync, 2000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!token) {
      setConnected(false);
      return;
    }
    const disconnect = connectRealtime(token, {
      onAlert: (alert) => {
        setAlerts((prev) => [{ ...alert, sample: false }, ...prev].slice(0, MAX_ALERTS));
        setUnread((n) => n + 1);
      },
      onOccupancy: (update) => setLatestOccupancy(update),
      onStatus: setConnected,
    });
    return disconnect;
  }, [token]);

  // Sample stream. Only runs while the toggle is on, and every card it produces
  // is marked as sample data in the UI.
  useEffect(() => {
    if (!demoMode) {
      if (timerRef.current) window.clearInterval(timerRef.current);
      timerRef.current = null;
      return;
    }
    const push = () => {
      setAlerts((prev) => [makeSampleAlert(), ...prev].slice(0, MAX_ALERTS));
      setUnread((n) => n + 1);
    };
    // Seed one event per zone so the feed shows all three severity styles at
    // once instead of waiting for the random pick to land on each of them.
    setAlerts((prev) =>
      [
        ...SAMPLE_ZONES.map((zone, index) => makeSampleAlert(zone, (index + 1) * 40_000)),
        ...prev,
      ].slice(0, MAX_ALERTS),
    );
    setUnread((n) => n + SAMPLE_ZONES.length);
    timerRef.current = window.setInterval(push, 5200);
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      timerRef.current = null;
    };
  }, [demoMode]);

  const markRead = useCallback(() => setUnread(0), []);
  const clearAlerts = useCallback(() => {
    setAlerts([]);
    setUnread(0);
  }, []);

  const value = useMemo(
    () => ({ connected, alerts, latestOccupancy, demoMode, setDemoMode, unread, markRead, clearAlerts }),
    [connected, alerts, latestOccupancy, demoMode, unread, markRead, clearAlerts],
  );
  return <RealtimeContext.Provider value={value}>{children}</RealtimeContext.Provider>;
}

export function useRealtime(): RealtimeState {
  const ctx = useContext(RealtimeContext);
  if (!ctx) throw new Error('useRealtime must be used inside RealtimeProvider');
  return ctx;
}
