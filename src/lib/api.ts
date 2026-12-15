import type {
  DwellResponse,
  EntryExitResponse,
  FootfallResponse,
  SeriesResponse,
  DemographicBucket,
  OccupancyBucket,
  Site,
} from './types';

export const API_BASE = 'https://hiring-dev.internal.kloudspot.com';
const TOKEN_KEY = 'cms.token';
const USER_KEY = 'cms.user';
export const SESSION_ENDED = 'cms.session-ended';

export interface SessionUser {
  email: string;
  name: string;
}

export function isTokenExpired(token: string): boolean {
  const { exp } = decodeJwt(token);
  if (typeof exp !== 'number') return false;
  return exp * 1000 <= Date.now();
}

export function readToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function readUser(): SessionUser | null {
  const raw = localStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as SessionUser;
  } catch {
    return null;
  }
}

export function saveSession(token: string, user: SessionUser) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
  for (const key of Object.keys(sessionStorage)) {
    if (key.startsWith('cms.cache:') || key.startsWith('cms.reportDay.')) sessionStorage.removeItem(key);
  }
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

interface JwtPayload {
  email?: string;
  name?: string;
  exp?: number;
}

function decodeJwt(token: string): JwtPayload {
  const part = token.split('.')[1];
  if (!part) return {};
  try {
    const json = atob(part.replace(/-/g, '+').replace(/_/g, '/'));
    return JSON.parse(json) as JwtPayload;
  } catch {
    return {};
  }
}

export async function login(email: string, password: string): Promise<{ token: string; user: SessionUser }> {
  const res = await fetch(`${API_BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  if (res.status === 401) throw new ApiError('That email and password do not match. Try again.', 401);
  if (!res.ok) throw new ApiError(`Sign in failed (${res.status}). Please try again.`, res.status);
  const data = (await res.json()) as { token?: string };
  if (!data.token) throw new ApiError('The server did not return a session token.', 500);
  const payload = decodeJwt(data.token);
  return {
    token: data.token,
    user: { email: payload.email ?? email, name: payload.name ?? email },
  };
}

/**
 * The analytics endpoints aggregate raw NDJSON on the server, so a wide time
 * window can take a while. Requests go through a small queue to keep the
 * staging API from being hit with everything at once, they time out rather than
 * hanging, and a gateway error is retried once before it is surfaced.
 */
const REQUEST_TIMEOUT_MS = 100_000;
const MAX_IN_FLIGHT = 4;
let inFlight = 0;
const waiting: (() => void)[] = [];

async function withSlot<T>(task: () => Promise<T>): Promise<T> {
  if (inFlight >= MAX_IN_FLIGHT) {
    await new Promise<void>((resolve) => waiting.push(resolve));
  }
  inFlight += 1;
  try {
    return await task();
  } finally {
    inFlight -= 1;
    waiting.shift()?.();
  }
}

async function request<T>(path: string, init: RequestInit, attempt = 0): Promise<T> {
  return withSlot(async () => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const res = await fetch(`${API_BASE}${path}`, { ...init, signal: controller.signal });
      if (res.status === 401) {
        const bearer = new Headers(init.headers).get('Authorization');
        const current = readToken();
        if (current && bearer === `Bearer ${current}`) window.dispatchEvent(new Event(SESSION_ENDED));
        throw new ApiError('Your session expired. Please sign in again.', 401);
      }
      if (!res.ok) {
        if ([502, 503, 504].includes(res.status) && attempt === 0) {
          throw new ApiError('Temporary service error.', res.status);
        }
        throw new ApiError(
          res.status === 504 || res.status === 502
            ? 'The analytics service timed out. It aggregates raw data per request, so wide ranges can be slow - try again in a moment.'
            : `Request to ${path} failed (${res.status}).`,
          res.status,
        );
      }
      return (await res.json()) as T;
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        throw new ApiError('The analytics service took too long to answer. Try again in a moment.', 504);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }).catch(async (error: unknown) => {
    if (attempt !== 0 || !(error instanceof ApiError) || error.message !== 'Temporary service error.') throw error;
    await new Promise((resolve) => setTimeout(resolve, 1200));
    return request<T>(path, init, attempt + 1);
  });
}

const CACHE_TTL_MS = 10 * 60 * 1000;

/**
 * The analytics endpoints take 15-20 seconds per call on staging because they
 * re-aggregate the raw dataset every time. Repeating a day you have already
 * looked at should not cost that again, so responses are cached in
 * sessionStorage for a few minutes, keyed by endpoint and request body.
 */
function cacheKey(path: string, body: unknown): string {
  return `cms.cache:${path}:${JSON.stringify(body)}`;
}

function readCache<T>(key: string): T | null {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { at: number; value: T };
    if (Date.now() - parsed.at > CACHE_TTL_MS) {
      sessionStorage.removeItem(key);
      return null;
    }
    return parsed.value;
  } catch {
    return null;
  }
}

function writeCache(key: string, value: unknown) {
  try {
    sessionStorage.setItem(key, JSON.stringify({ at: Date.now(), value }));
  } catch {
    /* storage is best effort */
  }
}

async function post<T>(path: string, body: unknown, token: string): Promise<T> {
  const key = cacheKey(path, body);
  const cached = readCache<T>(key);
  if (cached) return cached;
  const fresh = await request<T>(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
  if (readToken() === token) writeCache(key, fresh);
  return fresh;
}

export const api = {
  sites: (token: string): Promise<Site[]> =>
    request<Site[]>('/api/sites', { headers: { Authorization: `Bearer ${token}` } }),
  footfall: (token: string, siteId: string, fromUtc: number, toUtc: number) =>
    post<FootfallResponse>('/api/analytics/footfall', { siteId, fromUtc, toUtc }, token),
  dwell: (token: string, siteId: string, fromUtc: number, toUtc: number) =>
    post<DwellResponse>('/api/analytics/dwell', { siteId, fromUtc, toUtc }, token),
  occupancy: (token: string, siteId: string, fromUtc: number, toUtc: number) =>
    post<SeriesResponse<OccupancyBucket>>('/api/analytics/occupancy', { siteId, fromUtc, toUtc }, token),
  demographics: (token: string, siteId: string, fromUtc: number, toUtc: number) =>
    post<SeriesResponse<DemographicBucket>>('/api/analytics/demographics', { siteId, fromUtc, toUtc }, token),
  entryExit: (token: string, siteId: string, fromUtc: number, toUtc: number, pageNumber: number, pageSize: number) =>
    post<EntryExitResponse>(
      '/api/analytics/entry-exit',
      { siteId, fromUtc, toUtc, pageNumber, pageSize },
      token,
    ),
};
