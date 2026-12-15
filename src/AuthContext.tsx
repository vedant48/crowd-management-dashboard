import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  API_BASE,
  SESSION_ENDED,
  clearSession,
  isTokenExpired,
  login as loginRequest,
  readToken,
  readUser,
  saveSession,
  type SessionUser,
} from './lib/api';

interface AuthState {
  token: string | null;
  user: SessionUser | null;
  checking: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => void;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() => readToken());
  const [user, setUser] = useState<SessionUser | null>(() => readUser());
  // A stored token is only trusted once it has been checked, so a reload does
  // not flash the login screen for a session that is still good.
  const [checking, setChecking] = useState<boolean>(() => Boolean(readToken()));

  useEffect(() => {
    const stored = readToken();
    if (!stored) {
      setChecking(false);
      return;
    }
    if (isTokenExpired(stored)) {
      clearSession();
      setToken(null);
      setUser(null);
      setChecking(false);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 8000);
    let active = true;
    void fetch(`${API_BASE}/api/sites`, {
      headers: { Authorization: `Bearer ${stored}` },
      cache: 'no-store',
      signal: controller.signal,
    }).then((response) => {
      if (!active || readToken() !== stored) return;
      if (response.status === 401 || response.status === 403) {
        clearSession();
        setToken(null);
        setUser(null);
      }
    }).catch(() => {
      // An outage is not a sign-out. The dashboard can show its retry state.
    }).finally(() => {
      window.clearTimeout(timer);
      if (active) setChecking(false);
    });
    return () => {
      active = false;
      window.clearTimeout(timer);
      controller.abort();
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const session = await loginRequest(email, password);
    saveSession(session.token, session.user);
    setToken(session.token);
    setUser(session.user);
  }, []);

  const signOut = useCallback(() => {
    clearSession();
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    window.addEventListener(SESSION_ENDED, signOut);
    return () => window.removeEventListener(SESSION_ENDED, signOut);
  }, [signOut]);

  const value = useMemo(
    () => ({ token, user, checking, signIn, signOut }),
    [token, user, checking, signIn, signOut],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
