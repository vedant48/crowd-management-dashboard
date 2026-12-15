import { useEffect, useState } from 'react';
import { api } from './api';
import { parseLocal } from './format';

const CACHE_PREFIX = 'cms.latestDay.';
const CACHE_TTL_MS = 30 * 60 * 1000;

/** Newest first. Each window is only requested if the previous one had no activity. */
const WINDOWS: { days: number; fromDaysAgo: number }[] = [
  { days: 30, fromDaysAgo: 0 },
  { days: 90, fromDaysAgo: 30 },
  { days: 280, fromDaysAgo: 120 },
];

interface Cached {
  iso: string;
  at: number;
}

function readCache(siteId: string): Date | null {
  try {
    const raw = localStorage.getItem(CACHE_PREFIX + siteId);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Cached;
    if (Date.now() - parsed.at > CACHE_TTL_MS) return null;
    return new Date(parsed.iso);
  } catch {
    return null;
  }
}

function writeCache(siteId: string, day: Date) {
  try {
    localStorage.setItem(CACHE_PREFIX + siteId, JSON.stringify({ iso: day.toISOString(), at: Date.now() }));
  } catch {
    /* storage can be full or blocked; the probe simply runs again next time */
  }
}

/**
 * The staging datasets only cover the days the generator actually ran, and it is
 * not running for the current day. Asking for one very wide window is slow - these
 * endpoints stream NDJSON - so the search runs in the background, newest window
 * first, and stops as soon as it finds a day with activity. The dashboard paints
 * from today's data immediately and swaps to the found day when it arrives.
 */
export function useLatestDataDay(token: string | null, siteId: string | null) {
  const [state, setState] = useState<{ siteId?: string; loading: boolean; day: Date | null }>({ loading: true, day: null });

  useEffect(() => {
    if (!token || !siteId) return;
    const cached = readCache(siteId);
    if (cached) {
      setState({ siteId, loading: false, day: cached });
      return;
    }

    let cancelled = false;
    setState({ siteId, loading: true, day: null });

    (async () => {
      // Give the visible dashboard first use of the request queue.
      await new Promise((resolve) => setTimeout(resolve, 2500));
      const now = Date.now();
      for (const window of WINDOWS) {
        if (cancelled) return;
        const to = now - window.fromDaysAgo * 86_400_000;
        const from = to - window.days * 86_400_000;
        try {
          const res = await api.occupancy(token, siteId, from, to);
          const latest = [...res.buckets].reverse().find((bucket) => bucket.avg > 0);
          if (latest) {
            const day = parseLocal(latest.local);
            writeCache(siteId, day);
            if (!cancelled) setState({ siteId, loading: false, day });
            return;
          }
        } catch {
          /* try the next window; a failure here must not block the dashboard */
        }
      }
      if (!cancelled) setState({ siteId, loading: false, day: null });
    })();

    return () => {
      cancelled = true;
    };
  }, [token, siteId]);

  return state.siteId === siteId ? state : { loading: true, day: null };
}
