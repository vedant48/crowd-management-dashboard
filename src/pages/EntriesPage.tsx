import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../AuthContext';
import { useSites } from '../SiteContext';
import { useLatestDataDay } from '../lib/useLatestDataDay';
import { api } from '../lib/api';
import type { EntryExitRecord, EntryExitResponse } from '../lib/types';
import { clockLabel, dwellLabel, initials, prettyDate, zonedDayBounds } from '../lib/format';
import DayPicker from '../components/DayPicker';
import { IconChevron } from '../components/Icons';

const PAGE_SIZE = 10;

function sexLabel(gender: EntryExitRecord['gender']): string {
  if (!gender) return '--';
  const value = String(gender).toLowerCase();
  if (value === 'male' || value === 'm') return 'Male';
  if (value === 'female' || value === 'f') return 'Female';
  return String(gender);
}

function pageWindow(current: number, total: number): (number | 'gap')[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages = new Set<number>([1, total, current, current - 1, current + 1]);
  const sorted = [...pages].filter((p) => p >= 1 && p <= total).sort((a, b) => a - b);
  const out: (number | 'gap')[] = [];
  sorted.forEach((page, index) => {
    if (index > 0 && page - sorted[index - 1] > 1) out.push('gap');
    out.push(page);
  });
  return out;
}

export default function EntriesPage() {
  const { token } = useAuth();
  const { site } = useSites();
  const latest = useLatestDataDay(token, site?.siteId ?? null);
  const [day, setDay] = useState<Date>(() => new Date());
  const [pickedByUser, setPickedByUser] = useState(false);
  const [page, setPage] = useState(1);
  const [data, setData] = useState<EntryExitResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!pickedByUser && latest.day) setDay(latest.day);
  }, [latest.day, pickedByUser]);

  useEffect(() => {
    setDay(new Date());
    setPickedByUser(false);
    setPage(1);
  }, [site?.siteId]);

  useEffect(() => {
    setPage(1);
  }, [day]);

  useEffect(() => {
    if (!token || !site || !day) return;
    let cancelled = false;
    setLoading(true);
    const { from, to } = zonedDayBounds(day, site.timezone);
    api
      .entryExit(token, site.siteId, from, to, page, PAGE_SIZE)
      .then((res) => {
        if (cancelled) return;
        setData(res);
        setError(null);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Could not load the entry records.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token, site, day, page, attempt]);

  const totalPages = data?.totalPages ?? 1;
  const pages = useMemo(() => pageWindow(page, Math.max(1, totalPages)), [page, totalPages]);
  const records = data?.records ?? [];

  return (
    <>
      <div className="page-head">
        <h1>Crowd Entries</h1>
        <div className="page-head__actions">
          <DayPicker
            day={day}
            onChange={(next) => {
              setPickedByUser(true);
              setDay(next);
            }}
          />
        </div>
      </div>

      {error && (
        <div className="form-error" style={{ marginBottom: 18, display: 'flex', alignItems: 'center', gap: 12 }}>
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setAttempt((n) => n + 1)}
            style={{ marginLeft: 'auto', border: 0, background: 'transparent', color: '#8d2f24', fontWeight: 600, textDecoration: 'underline' }}
          >
            Try again
          </button>
        </div>
      )}

      <section className="card table-card">
        <div className="table-scroll">
          <table className="entries">
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col">Sex</th>
                <th scope="col">Zone</th>
                <th scope="col">Entry</th>
                <th scope="col">Exit</th>
                <th scope="col">Dwell Time</th>
                <th scope="col">Severity</th>
              </tr>
            </thead>
            <tbody>
              {loading &&
                Array.from({ length: 6 }).map((_, index) => (
                  <tr key={`skeleton-${index}`}>
                    <td colSpan={7}>
                      <div className="skeleton" style={{ height: 16 }} />
                    </td>
                  </tr>
                ))}

              {!loading && !error && records.length === 0 && (
                <tr>
                  <td colSpan={7}>
                    <div className="empty">
                      No entries recorded for {prettyDate(day)}.
                    </div>
                  </td>
                </tr>
              )}

              {!loading &&
                records.map((record) => (
                  <tr key={`${record.personId}-${record.entryUtc}`}>
                    <td>
                      <div className="person">
                        <span className="avatar" style={{ width: 26, height: 26, fontSize: 10 }}>
                          {initials(record.personName)}
                        </span>
                        <span className="person__name">{record.personName}</span>
                      </div>
                    </td>
                    <td>{sexLabel(record.gender)}</td>
                    <td>{record.zoneName}</td>
                    <td>{clockLabel(record.entryLocal)}</td>
                    <td>
                      {record.exitLocal ? (
                        clockLabel(record.exitLocal)
                      ) : (
                        <span className="muted">Still inside</span>
                      )}
                    </td>
                    <td>{record.dwellMinutes === null ? <span className="muted">--</span> : dwellLabel(record.dwellMinutes)}</td>
                    <td>
                      <span className={`pill pill--${record.severity}`} style={{ fontSize: 10.5 }}>
                        {record.severity}
                      </span>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>

        <div className="pagination">
          <button
            type="button"
            className="page-btn"
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page <= 1 || loading}
            aria-label="Previous page"
          >
            <IconChevron direction="left" size={15} />
          </button>
          {pages.map((entry, index) =>
            entry === 'gap' ? (
              <span key={`gap-${index}`} className="page-ellipsis">
                ...
              </span>
            ) : (
              <button
                key={entry}
                type="button"
                className={`page-btn ${entry === page ? 'is-active' : ''}`}
                onClick={() => setPage(entry)}
                disabled={loading}
                aria-current={entry === page ? 'page' : undefined}
              >
                {entry}
              </button>
            ),
          )}
          <button
            type="button"
            className="page-btn"
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page >= totalPages || loading}
            aria-label="Next page"
          >
            <IconChevron size={15} />
          </button>
        </div>
      </section>
    </>
  );
}
