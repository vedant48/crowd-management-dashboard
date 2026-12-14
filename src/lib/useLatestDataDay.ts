import { useEffect, useState } from 'react';
import { api } from './api';
import { parseLocal } from './format';

/**
 * The staging analytics datasets do not always cover the current day - the
 * generator behind them has to be running for today to have rows. Rather than
 * showing an empty dashboard, we look back over the site's history once and open
 * on the most recent day that actually has data.
 */
export function useLatestDataDay(token: string | null, siteId: string | null, lookbackDays = 400) {
  const [state, setState] = useState<{ loading: boolean; day: Date | null; error: string | null }>({
    loading: true,
    day: null,
    error: null,
  });

  useEffect(() => {
    if (!token || !siteId) return;
    let cancelled = false;
    setState({ loading: true, day: null, error: null });

    const now = Date.now();
    api
      .occupancy(token, siteId, now - lookbackDays * 86_400_000, now)
      .then((res) => {
        if (cancelled) return;
        const latest = [...res.buckets].reverse().find((bucket) => bucket.avg > 0);
        setState({
          loading: false,
          day: latest ? parseLocal(latest.local) : new Date(),
          error: null,
        });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setState({
          loading: false,
          day: null,
          error: err instanceof Error ? err.message : 'Could not reach the analytics service.',
        });
      });

    return () => {
      cancelled = true;
    };
  }, [token, siteId, lookbackDays]);

  return state;
}
