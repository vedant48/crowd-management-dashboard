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

export interface SessionUser {
  email: string;
  name: string;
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

async function post<T>(path: string, body: unknown, token: string): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
  if (res.status === 401) throw new ApiError('Your session expired. Please sign in again.', 401);
  if (!res.ok) throw new ApiError(`Request to ${path} failed (${res.status}).`, res.status);
  return (await res.json()) as T;
}

export const api = {
  sites: async (token: string): Promise<Site[]> => {
    const res = await fetch(`${API_BASE}/api/sites`, { headers: { Authorization: `Bearer ${token}` } });
    if (res.status === 401) throw new ApiError('Your session expired. Please sign in again.', 401);
    if (!res.ok) throw new ApiError(`Could not load sites (${res.status}).`, res.status);
    return (await res.json()) as Site[];
  },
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
