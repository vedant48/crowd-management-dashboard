import { io, type Socket } from 'socket.io-client';
import { API_BASE } from './api';
import type { LiveAlert, Severity } from './types';

/**
 * The brief documents two realtime messages - an alert whenever a visitor enters
 * or exits a zone, and a live occupancy update. The Swagger only describes the
 * HTTP surface, so the event names are not published. We subscribe to the names
 * the backend uses plus a catch-all, and route by payload shape: anything that
 * carries an entry/exit action becomes an alert, anything carrying an occupancy
 * count updates the live counter.
 */
export const ALERT_EVENTS = ['alert', 'alerts', 'entry-exit', 'zone-alert', 'movement', 'event'];
export const OCCUPANCY_EVENTS = ['live-occupancy', 'occupancy', 'liveOccupancy', 'occupancy-update'];

type RawPayload = Record<string, unknown>;

function pickString(source: RawPayload, keys: string[]): string | undefined {
  for (const key of keys) {
    const value = source[key];
    if (typeof value === 'string' && value.trim()) return value;
  }
  return undefined;
}

function pickNumber(source: RawPayload, keys: string[]): number | undefined {
  for (const key of keys) {
    const value = source[key];
    if (typeof value === 'number' && Number.isFinite(value)) return value;
    if (typeof value === 'string' && value.trim() && !Number.isNaN(Number(value))) return Number(value);
  }
  return undefined;
}

function normaliseSeverity(value: string | undefined): Severity {
  const lowered = (value ?? '').toLowerCase();
  if (lowered === 'high' || lowered === 'medium' || lowered === 'low') return lowered;
  return 'low';
}

/** Turns whatever the server sent into a LiveAlert, or null when it is not one. */
export function toAlert(payload: unknown): LiveAlert | null {
  if (!payload || typeof payload !== 'object') return null;
  const raw = payload as RawPayload;
  const nested = (raw.data && typeof raw.data === 'object' ? raw.data : raw) as RawPayload;
  const action = (pickString(nested, ['action', 'actionType', 'type', 'event']) ?? '').toLowerCase();
  if (action !== 'entry' && action !== 'exit') return null;
  const zone = pickString(nested, ['zoneName', 'zone', 'zoneId']);
  const site = pickString(nested, ['siteName', 'site', 'siteId']) ?? '';
  const person =
    pickString(nested, ['personName', 'name', 'visitorName', 'personId']) ?? 'A visitor';
  const at = pickNumber(nested, ['ts', 'timestamp', 'entryUtc', 'utc', 'at']) ?? Date.now();
  return {
    id: `${at}-${person}-${action}-${Math.random().toString(36).slice(2, 7)}`,
    action: action as 'entry' | 'exit',
    personName: person,
    zoneName: zone ?? 'Unassigned zone',
    siteName: site,
    severity: normaliseSeverity(pickString(nested, ['severity', 'level'])),
    at,
  };
}

export interface OccupancyUpdate {
  siteId?: string;
  zoneId?: string;
  zoneName?: string;
  count: number;
  at: number;
}

export function toOccupancy(payload: unknown): OccupancyUpdate | null {
  if (!payload || typeof payload !== 'object') return null;
  const raw = payload as RawPayload;
  const nested = (raw.data && typeof raw.data === 'object' ? raw.data : raw) as RawPayload;
  const count = pickNumber(nested, ['occupancy', 'count', 'liveOccupancy', 'current', 'value', 'total']);
  if (count === undefined) return null;
  return {
    siteId: pickString(nested, ['siteId', 'site']),
    zoneId: pickString(nested, ['zoneId', 'zone']),
    zoneName: pickString(nested, ['zoneName']),
    count,
    at: pickNumber(nested, ['ts', 'timestamp', 'utc', 'at']) ?? Date.now(),
  };
}

export interface RealtimeHandlers {
  onAlert: (alert: LiveAlert) => void;
  onOccupancy: (update: OccupancyUpdate) => void;
  onStatus: (connected: boolean) => void;
}

export function connectRealtime(token: string, handlers: RealtimeHandlers): () => void {
  const socket: Socket = io(API_BASE, {
    auth: { token },
    transports: ['websocket', 'polling'],
    reconnectionDelay: 2000,
    reconnectionDelayMax: 15000,
  });

  const handlePayload = (payload: unknown) => {
    const occupancy = toOccupancy(payload);
    if (occupancy) handlers.onOccupancy(occupancy);
    const alert = toAlert(payload);
    if (alert) handlers.onAlert(alert);
  };

  for (const event of ALERT_EVENTS) socket.on(event, handlePayload);
  for (const event of OCCUPANCY_EVENTS) socket.on(event, handlePayload);
  // Catch-all so an event name we have not seen still lands in the same routing.
  socket.onAny(handlePayload);

  socket.on('connect', () => handlers.onStatus(true));
  socket.on('disconnect', () => handlers.onStatus(false));
  socket.on('connect_error', () => handlers.onStatus(false));

  return () => {
    for (const event of ALERT_EVENTS) socket.off(event, handlePayload);
    for (const event of OCCUPANCY_EVENTS) socket.off(event, handlePayload);
    socket.offAny(handlePayload);
    socket.disconnect();
  };
}
