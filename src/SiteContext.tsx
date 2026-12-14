import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api } from './lib/api';
import type { Site } from './lib/types';
import { useAuth } from './AuthContext';

const SITE_KEY = 'cms.site';

interface SiteState {
  sites: Site[];
  site: Site | null;
  loading: boolean;
  error: string | null;
  selectSite: (siteId: string) => void;
  reload: () => void;
}

const SiteContext = createContext<SiteState | null>(null);

export function SiteProvider({ children }: { children: ReactNode }) {
  const { token } = useAuth();
  const [sites, setSites] = useState<Site[]>([]);
  const [siteId, setSiteId] = useState<string | null>(() => localStorage.getItem(SITE_KEY));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    setLoading(true);
    api
      .sites(token)
      .then((list) => {
        if (cancelled) return;
        setSites(list);
        setError(null);
        const stored = localStorage.getItem(SITE_KEY);
        const valid = list.some((s) => s.siteId === stored);
        setSiteId(valid ? stored : (list[0]?.siteId ?? null));
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Could not load sites.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token, nonce]);

  const selectSite = useCallback((next: string) => {
    localStorage.setItem(SITE_KEY, next);
    setSiteId(next);
  }, []);

  const reload = useCallback(() => setNonce((n) => n + 1), []);

  const site = useMemo(() => sites.find((s) => s.siteId === siteId) ?? null, [sites, siteId]);
  const value = useMemo(
    () => ({ sites, site, loading, error, selectSite, reload }),
    [sites, site, loading, error, selectSite, reload],
  );
  return <SiteContext.Provider value={value}>{children}</SiteContext.Provider>;
}

export function useSites(): SiteState {
  const ctx = useContext(SiteContext);
  if (!ctx) throw new Error('useSites must be used inside SiteProvider');
  return ctx;
}
