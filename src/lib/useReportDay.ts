import { useCallback, useMemo, useState } from 'react';
import { fromInputDate, toInputDate } from './format';

export function useReportDay(siteId: string | undefined, latestDay: Date | null) {
  const [selected, setSelected] = useState<{ siteId: string; date: string } | null>(null);
  const date = useMemo(() => {
    if (!siteId) return null;
    if (selected?.siteId === siteId) return selected.date;
    try {
      const saved = sessionStorage.getItem(`cms.reportDay.${siteId}`);
      return saved && /^\d{4}-\d{2}-\d{2}$/.test(saved) ? saved : null;
    } catch {
      return null;
    }
  }, [selected, siteId]);
  const day = useMemo(() => (date ? fromInputDate(date) : latestDay ?? new Date()), [date, latestDay]);
  const setDay = useCallback((next: Date) => {
    if (!siteId) return;
    const date = toInputDate(next);
    setSelected({ siteId, date });
    try {
      sessionStorage.setItem(`cms.reportDay.${siteId}`, date);
    } catch {
      // The date still works when browser storage is unavailable.
    }
  }, [siteId]);
  return { day, setDay };
}
