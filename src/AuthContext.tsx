import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  ApiError,
  api,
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
    let cancelled = false;
    api
      .sites(stored)
      .then(() => {
        if (!cancelled) setChecking(false);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        // Only an actual rejection ends the session. A network hiccup or a slow
        // staging API must not sign anyone out.
        if (err instanceof ApiError && err.status === 401) {
          clearSession();
          setToken(null);
          setUser(null);
        }
        setChecking(false);
      });
    return () => {
      cancelled = true;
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
