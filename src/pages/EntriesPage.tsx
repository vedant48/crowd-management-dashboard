import { useEffect, useMemo, useRef, useState } from 'react';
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
  // Completed visits are the useful default. The API pages newest-first over the
  // whole day, and the newest visits are the ones still in the building, so the
  // completed view pages from the end of the day backwards instead.
  const [mode, setMode] = useState<'completed' | 'inside'>('completed');
  const totalPagesRef = useRef<number | null>(null);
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
    totalPagesRef.current = null;
  }, [site?.siteId]);

  useEffect(() => {
    setPage(1);
    totalPagesRef.current = null;
  }, [day]);

  useEffect(() => {
    setPage(1);
  }, [mode]);

  useEffect(() => {
    if (!token || !site || !day) return;
    let cancelled = false;
    setLoading(true);
    const { from, to } = zonedDayBounds(day, site.timezone);

    const load = async () => {
      try {
        let known = totalPagesRef.current;
        if (mode === 'completed' && known === null) {
          // One cheap call to learn how many pages the day has, so the completed
          // view can start at the far end. Cached, so it is not paid twice.
          const first = await api.entryExit(token, site.siteId, from, to, 1, PAGE_SIZE);
          if (cancelled) return;
          known = first.totalPages;
          totalPagesRef.current = known;
        }
        const target =
          mode === 'completed' ? Math.max(1, (known ?? 1) - (page - 1)) : page;
        const res = await api.entryExit(token, site.siteId, from, to, target, PAGE_SIZE);
        if (cancelled) return;
        totalPagesRef.current = res.totalPages;
        // The first page of a view can land on a short page (the day does not
        // divide evenly). Pull in the neighbouring page so the table opens full.
        if (page === 1 && res.records.length < PAGE_SIZE) {
          const neighbour = mode === 'completed' ? target - 1 : target + 1;
          if (neighbour >= 1 && neighbour <= res.totalPages) {
            const more = await api.entryExit(token, site.siteId, from, to, neighbour, PAGE_SIZE);
            if (cancelled) return;
            setData({ ...res, records: [...res.records, ...more.records] });
            setError(null);
            return;
          }
        }
        setData(res);
        setError(null);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Could not load the entry records.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [token, site, day, page, mode, attempt]);

  const totalPages = data?.totalPages ?? 1;
  const pages = useMemo(() => pageWindow(page, Math.max(1, totalPages)), [page, totalPages]);
  const allRecords = data?.records ?? [];
  const records = allRecords.filter((record) =>
    mode === 'completed' ? Boolean(record.exitLocal) : !record.exitLocal,
  );

  return (
    <>
      <div className="page-head">
        <h1>Crowd Entries</h1>
        <div className="page-head__actions">
          <div className="segmented" role="group" aria-label="Which visits to show">
            <button
              type="button"
              className={`segmented__btn ${mode === 'completed' ? 'is-active' : ''}`}
              onClick={() => setMode('completed')}
              aria-pressed={mode === 'completed'}
            >
              Completed
            </button>
            <button
              type="button"
              className={`segmented__btn ${mode === 'inside' ? 'is-active' : ''}`}
              onClick={() => setMode('inside')}
              aria-pressed={mode === 'inside'}
            >
              In venue now
            </button>
          </div>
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
        <div className="table-scroll entries-table-wrap">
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
                      {allRecords.length === 0
                        ? `No entries recorded for ${prettyDate(day)}.`
                        : mode === 'completed'
                          ? 'No completed visits on this page.'
                          : 'No visitors are inside on this page.'}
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

        <div className="entry-cards">
          {loading &&
            Array.from({ length: 4 }).map((_, index) => (
              <div className="entry-card" key={`card-skeleton-${index}`}>
                <div className="skeleton" style={{ height: 14, width: '60%' }} />
                <div className="skeleton" style={{ height: 12, width: '80%', marginTop: 10 }} />
              </div>
            ))}

          {!loading && !error && records.length === 0 && (
            <p className="empty">
              {allRecords.length === 0
                ? `No entries recorded for ${prettyDate(day)}.`
                : mode === 'completed'
                  ? 'No completed visits on this page.'
                  : 'No visitors are inside on this page.'}
            </p>
          )}

          {!loading &&
            records.map((record) => (
              <article className="entry-card" key={`card-${record.personId}-${record.entryUtc}`}>
                <div className="entry-card__top">
                  <div className="person">
                    <span className="avatar" style={{ width: 26, height: 26, fontSize: 10 }}>
                      {initials(record.personName)}
                    </span>
                    <span className="person__name">{record.personName}</span>
                  </div>
                  <span className={`pill pill--${record.severity}`} style={{ fontSize: 10.5 }}>
                    {record.severity}
                  </span>
                </div>
                <dl className="entry-card__grid">
                  <div>
                    <dt>Sex</dt>
                    <dd>{sexLabel(record.gender)}</dd>
                  </div>
                  <div>
                    <dt>Zone</dt>
                    <dd>{record.zoneName}</dd>
                  </div>
                  <div>
                    <dt>Entry</dt>
                    <dd>{clockLabel(record.entryLocal)}</dd>
                  </div>
                  <div>
                    <dt>Exit</dt>
                    <dd>{record.exitLocal ? clockLabel(record.exitLocal) : 'Still inside'}</dd>
                  </div>
                  <div>
                    <dt>Dwell</dt>
                    <dd>{record.dwellMinutes === null ? '--' : dwellLabel(record.dwellMinutes)}</dd>
                  </div>
                </dl>
              </article>
            ))}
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
