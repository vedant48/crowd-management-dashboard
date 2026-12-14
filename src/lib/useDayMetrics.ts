import { useCallback, useEffect, useState } from 'react';
import { api } from './api';
import type { DemographicBucket, DwellResponse, FootfallResponse, OccupancyBucket } from './types';

export interface DayMetrics {
  loading: boolean;
  error: string | null;
  occupancy: OccupancyBucket[];
  demographics: DemographicBucket[];
  footfall: FootfallResponse | null;
  dwell: DwellResponse | null;
  previousFootfall: FootfallResponse | null;
  previousDwell: DwellResponse | null;
}

const empty: DayMetrics = {
  loading: true,
  error: null,
  occupancy: [],
  demographics: [],
  footfall: null,
  dwell: null,
  previousFootfall: null,
  previousDwell: null,
};

function dayBounds(day: Date) {
  const from = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, 0, 0, 0).getTime();
  const to = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 23, 59, 59, 999).getTime();
  return { from, to };
}

/**
 * One day of analytics plus the day before, so the cards can compare with
 * yesterday the way the design does. Loaded in two passes - the occupancy chart
 * and footfall first so the page fills in quickly, then demographics, dwell and
 * the comparison - because the staging endpoints are slow on wide aggregations.
 */
export function useDayMetrics(token: string | null, siteId: string | null, day: Date | null) {
  const [state, setState] = useState<DayMetrics>(empty);
  const [attempt, setAttempt] = useState(0);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  useEffect(() => {
    if (!token || !siteId || !day) return;
    let cancelled = false;
    setState((prev) => ({ ...prev, loading: true, error: null }));

    const { from, to } = dayBounds(day);
    const previousFrom = from - 86_400_000;

    (async () => {
      try {
        const [occupancy, footfall] = await Promise.all([
          api.occupancy(token, siteId, from, to),
          api.footfall(token, siteId, from, to),
        ]);
        if (cancelled) return;
        setState((prev) => ({ ...prev, occupancy: occupancy.buckets, footfall }));

        const [demographics, dwell] = await Promise.all([
          api.demographics(token, siteId, from, to),
          api.dwell(token, siteId, from, to),
        ]);
        if (cancelled) return;
        setState({
          loading: false,
          error: null,
          occupancy: occupancy.buckets,
          demographics: demographics.buckets,
          footfall,
          dwell,
          previousFootfall: null,
          previousDwell: null,
        });

        // Yesterday's numbers only feed the comparison line under each card, so
        // they land after the page is already readable.
        const [previousFootfall, previousDwell] = await Promise.all([
          api.footfall(token, siteId, previousFrom, from - 1).catch(() => null),
          api.dwell(token, siteId, previousFrom, from - 1).catch(() => null),
        ]);
        if (cancelled) return;
        setState((prev) => ({ ...prev, previousFootfall, previousDwell }));
      } catch (err: unknown) {
        if (cancelled) return;
        setState((prev) => ({
          ...prev,
          loading: false,
          error: err instanceof Error ? err.message : 'Could not load the analytics for this day.',
        }));
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [token, siteId, day, attempt]);

  return { ...state, retry };
}
