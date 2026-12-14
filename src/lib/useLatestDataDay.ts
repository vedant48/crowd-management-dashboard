import { useEffect, useState } from 'react';
import { api } from './api';
import { parseLocal } from './format';

const CACHE_PREFIX = 'cms.latestDay.';
const CACHE_TTL_MS = 30 * 60 * 1000;
const CHUNK_DAYS = 45;
const CHUNKS = 5;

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
 * The staging analytics datasets only cover the days the generator actually ran,
 * and it is not running for the current day. Asking the API for one very wide
 * window is slow (the endpoints stream NDJSON), so we probe a few bounded windows
 * in parallel, newest first, and take the most recent day that has activity.
 * The answer is cached per site so a repeat visit opens straight away.
 */
export function useLatestDataDay(token: string | null, siteId: string | null) {
  const [state, setState] = useState<{ loading: boolean; day: Date | null; error: string | null }>({
    loading: true,
    day: null,
    error: null,
  });

  useEffect(() => {
    if (!token || !siteId) return;
    const cached = readCache(siteId);
    if (cached) {
      setState({ loading: false, day: cached, error: null });
      return;
    }

    let cancelled = false;
    setState({ loading: true, day: null, error: null });

    const now = Date.now();
    const chunkMs = CHUNK_DAYS * 86_400_000;
    const windows = Array.from({ length: CHUNKS }, (_, index) => {
      const to = now - index * chunkMs;
      return { index, from: to - chunkMs, to };
    });

    Promise.all(
      windows.map(async (window) => {
        try {
          const res = await api.occupancy(token, siteId, window.from, window.to);
          return { index: window.index, buckets: res.buckets };
        } catch {
          return { index: window.index, buckets: [] };
        }
      }),
    )
      .then((results) => {
        if (cancelled) return;
        const ordered = [...results].sort((a, b) => a.index - b.index);
        for (const result of ordered) {
          const latest = [...result.buckets].reverse().find((bucket) => bucket.avg > 0);
          if (latest) {
            const day = parseLocal(latest.local);
            writeCache(siteId, day);
            setState({ loading: false, day, error: null });
            return;
          }
        }
        // Nothing in the probed window: fall back to today so the dashboard still renders.
        setState({ loading: false, day: new Date(), error: null });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setState({
          loading: false,
          day: new Date(),
          error: err instanceof Error ? err.message : 'Could not reach the analytics service.',
        });
      });

    return () => {
      cancelled = true;
    };
  }, [token, siteId]);

  return state;
}
