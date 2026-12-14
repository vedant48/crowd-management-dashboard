import { useEffect, useState } from 'react';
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

/**
 * Pulls one day of analytics plus the day before, so the cards can compare
 * against yesterday the way the design does.
 */
export function useDayMetrics(token: string | null, siteId: string | null, day: Date | null) {
  const [state, setState] = useState<DayMetrics>(empty);

  useEffect(() => {
    if (!token || !siteId || !day) return;
    let cancelled = false;
    setState((prev) => ({ ...prev, loading: true, error: null }));

    const from = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, 0, 0, 0).getTime();
    const to = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 23, 59, 59, 999).getTime();
    const prevFrom = from - 86_400_000;

    Promise.all([
      api.occupancy(token, siteId, from, to),
      api.demographics(token, siteId, from, to),
      api.footfall(token, siteId, from, to),
      api.dwell(token, siteId, from, to),
      api.footfall(token, siteId, prevFrom, from - 1),
      api.dwell(token, siteId, prevFrom, from - 1),
    ])
      .then(([occupancy, demographics, footfall, dwell, previousFootfall, previousDwell]) => {
        if (cancelled) return;
        setState({
          loading: false,
          error: null,
          occupancy: occupancy.buckets,
          demographics: demographics.buckets,
          footfall,
          dwell,
          previousFootfall,
          previousDwell,
        });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setState({
          ...empty,
          loading: false,
          error: err instanceof Error ? err.message : 'Could not load the analytics for this day.',
        });
      });

    return () => {
      cancelled = true;
    };
  }, [token, siteId, day]);

  return state;
}
