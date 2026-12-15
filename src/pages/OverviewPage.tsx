import { useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAuth } from '../AuthContext';
import { useSites } from '../SiteContext';
import { useRealtime } from '../RealtimeContext';
import { useLatestDataDay } from '../lib/useLatestDataDay';
import { useDayMetrics } from '../lib/useDayMetrics';
import { countLabel, dwellClock, hourLabel, prettyDate } from '../lib/format';
import StatCard from '../components/StatCard';
import DayPicker from '../components/DayPicker';
import { useMediaQuery } from '../lib/useMediaQuery';

const AXIS = { fontSize: 11, fill: '#7d8a88' };
const GRID = '#eef1f0';

function ChartSkeleton({ height }: { height: number }) {
  return <div className="skeleton" style={{ height, width: '100%' }} />;
}

export default function OverviewPage() {
  const { token } = useAuth();
  const { site, loading: sitesLoading, error: sitesError } = useSites();
  const { latestOccupancy } = useRealtime();
  const latest = useLatestDataDay(token, site?.siteId ?? null);
  const [day, setDay] = useState<Date>(() => new Date());
  const [pickedByUser, setPickedByUser] = useState(false);

  // Swap to the most recent day with activity unless the reader already chose a date.
  useEffect(() => {
    if (!pickedByUser && latest.day) setDay(latest.day);
  }, [latest.day, pickedByUser]);

  useEffect(() => {
    setDay(new Date());
    setPickedByUser(false);
  }, [site?.siteId]);

  const metrics = useDayMetrics(token, site?.siteId ?? null, day, site?.timezone);
  const [slow, setSlow] = useState(false);
  // On a phone the 24 hourly ticks collide, so thin them out and shrink the type.
  const narrow = useMediaQuery('(max-width: 680px)');
  const axisTick = narrow ? { fontSize: 10, fill: '#7d8a88' } : AXIS;
  const hourInterval: number | 'preserveStartEnd' = narrow ? 2 : 'preserveStartEnd';

  useEffect(() => {
    if (!metrics.loading) {
      setSlow(false);
      return;
    }
    const timer = window.setTimeout(() => setSlow(true), 6000);
    return () => window.clearTimeout(timer);
  }, [metrics.loading]);

  const occupancySeries = useMemo(
    () => metrics.occupancy.map((bucket) => ({ label: hourLabel(bucket.local), value: bucket.avg })),
    [metrics.occupancy],
  );

  const demographicSeries = useMemo(
    () =>
      metrics.demographics.map((bucket) => ({
        label: hourLabel(bucket.local),
        male: bucket.male,
        female: bucket.female,
      })),
    [metrics.demographics],
  );

  const liveOccupancy = latestOccupancy?.count ?? occupancySeries.at(-1)?.value ?? 0;
  const footfall = metrics.footfall?.footfall ?? 0;
  const prevFootfall = metrics.previousFootfall?.footfall ?? 0;
  const dwell = metrics.dwell?.avgDwellMinutes ?? 0;
  const prevDwell = metrics.previousDwell?.avgDwellMinutes ?? 0;

  const totalDemographic = useMemo(() => {
    const male = metrics.demographics.reduce((sum, b) => sum + b.male, 0);
    const female = metrics.demographics.reduce((sum, b) => sum + b.female, 0);
    return { male, female };
  }, [metrics.demographics]);

  const genderTotal = totalDemographic.male + totalDemographic.female;
  const maleShare = genderTotal ? Math.round((totalDemographic.male / genderTotal) * 100) : 0;
  const femaleShare = genderTotal ? 100 - maleShare : 0;

  const spark = occupancySeries.map((point) => point.value);
  // A 24-hour occupancy series sits in a narrow band well above zero, so a
  // zero-based axis flattens it. Start just under the day's low point, rounded
  // down to a readable value, and say so under the chart.
  const occupancyFloor = (() => {
    const values = occupancySeries.map((point) => point.value).filter((value) => value > 0);
    if (values.length === 0) return 0;
    const lowest = Math.min(...values);
    return Math.max(0, Math.floor((lowest * 0.9) / 10) * 10);
  })();
  const dayIsEmpty = !metrics.loading && occupancySeries.every((point) => point.value === 0) && footfall === 0;
  const latestDayIsToday = latest.day ? latest.day.toDateString() === new Date().toDateString() : false;

  if (sitesError) {
    return <div className="banner">{sitesError}</div>;
  }

  return (
    <>
      <div className="page-head">
        <h1>Overview</h1>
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

      {dayIsEmpty && !metrics.error && (
        <div className="banner">
          <span>
            No activity recorded on {prettyDate(day)} for {site?.name ?? 'this site'}.
            {latest.day && !latestDayIsToday
              ? ' The most recent day with data is ' + prettyDate(latest.day) + '.'
              : ' The generator behind these endpoints is not running, so today has no rows yet.'}
          </span>
          {latest.day && !latestDayIsToday && (
            <button
              type="button"
              className="btn btn--primary"
              style={{ marginLeft: 'auto', padding: '6px 12px', fontSize: 12, whiteSpace: 'nowrap' }}
              onClick={() => setDay(latest.day as Date)}
            >
              Jump to {prettyDate(latest.day)}
            </button>
          )}
        </div>
      )}

      {metrics.loading && slow && (
        <div className="banner">
          <span>Still loading. The staging analytics endpoints aggregate the raw dataset on every request, so a day can take twenty seconds or more.</span>
        </div>
      )}

      {metrics.error && (
        <div className="form-error" style={{ marginBottom: 18, display: 'flex', alignItems: 'center', gap: 12 }}>
          <span>{metrics.error}</span>
          <button
            type="button"
            onClick={metrics.retry}
            style={{ marginLeft: 'auto', border: 0, background: 'transparent', color: '#8d2f24', fontWeight: 600, textDecoration: 'underline' }}
          >
            Try again
          </button>
        </div>
      )}

      <p className="section-label">Occupancy</p>
      <section className="card">
        <div className="stats">
          <StatCard
            label="Live Occupancy"
            value={metrics.loading ? '--' : countLabel(Math.round(liveOccupancy))}
            current={liveOccupancy}
            previous={spark.length > 1 ? spark[Math.max(0, spark.length - 2)] : liveOccupancy}
            series={spark}
            loading={metrics.loading}
          />
          <StatCard
            label="Today's Footfall"
            value={metrics.loading ? '--' : countLabel(footfall)}
            current={footfall}
            previous={prevFootfall}
            series={spark}
            loading={metrics.loading}
          />
          <StatCard
            label="Avg Dwell Time"
            value={metrics.loading ? '--' : dwellClock(dwell)}
            current={dwell}
            previous={prevDwell}
            series={spark}
            loading={metrics.loading}
          />
        </div>
      </section>

      <section className="card" style={{ marginTop: 18 }}>
        <div className="card__head">
          <h2 className="card__title">Overall Occupancy</h2>
          <div className="chart-legend">
            <span>
              <span className="legend-dot" style={{ background: 'var(--teal-500)' }} />
              Occupancy
            </span>
          </div>
        </div>
        <div className="card__body" style={{ height: 288 }}>
          {metrics.loading || sitesLoading ? (
            <ChartSkeleton height={250} />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={occupancySeries} margin={{ top: 8, right: 12, bottom: 4, left: -12 }}>
                <defs>
                  <linearGradient id="occupancyFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#3fb3a6" stopOpacity={0.28} />
                    <stop offset="100%" stopColor="#3fb3a6" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke={GRID} vertical={false} />
                <XAxis dataKey="label" tick={axisTick} tickLine={false} axisLine={{ stroke: GRID }} interval={hourInterval} />
                <YAxis
                  domain={[occupancyFloor, 'auto']}
                  allowDataOverflow
                  tick={axisTick}
                  tickLine={false}
                  axisLine={false}
                  width={44}
                />
                <Tooltip
                  contentStyle={{ borderRadius: 10, border: '1px solid #e4e8e7', fontSize: 12 }}
                  labelStyle={{ color: '#5f6d6b' }}
                  formatter={(value) => [Math.round(Number(value)), 'People']}
                />
                <Area
                  type="monotone"
                  dataKey="value"
                  stroke="#2b8f86"
                  strokeWidth={1.8}
                  fill="url(#occupancyFill)"
                  dot={false}
                  activeDot={{ r: 3.5, strokeWidth: 0 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>
        {!metrics.loading && !sitesLoading && occupancyFloor > 0 && (
          <p className="chart-note">
            Vertical axis starts at {occupancyFloor} so the day's changes stay readable; the tooltip shows exact
            numbers.
          </p>
        )}
      </section>

      <p className="section-label" style={{ marginTop: 26 }}>
        Demographics
      </p>
      <div className="chart-grid">
        <section className="card">
          <div className="card__head">
            <h2 className="card__title">Chart of Demographics</h2>
          </div>
          <div className="card__body">
            <div className="donut-wrap">
              {metrics.loading ? (
                <ChartSkeleton height={168} />
              ) : (
                <>
                  <ResponsiveContainer width="100%" height={186}>
                    <PieChart>
                      <Pie
                        data={[
                          { name: 'Male', value: totalDemographic.male || 1 },
                          { name: 'Female', value: totalDemographic.female || 1 },
                        ]}
                        dataKey="value"
                        innerRadius={54}
                        outerRadius={78}
                        startAngle={90}
                        endAngle={-270}
                        stroke="none"
                        paddingAngle={genderTotal ? 2 : 0}
                      >
                        <Cell fill="#2b8f86" />
                        <Cell fill="#a8dbd4" />
                      </Pie>
                      <Tooltip
                        contentStyle={{ borderRadius: 10, border: '1px solid #e4e8e7', fontSize: 12 }}
                        formatter={(value, name) => [countLabel(Number(value)), String(name)]}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="donut-center">
                    <span>Total Crowd</span>
                    <strong>100%</strong>
                  </div>
                </>
              )}
            </div>
            <div className="donut-legend">
              <div className="donut-legend__row">
                <span className="donut-legend__bar" style={{ background: '#2b8f86' }} />
                {maleShare}% Males
              </div>
              <div className="donut-legend__row">
                <span className="donut-legend__bar" style={{ background: '#a8dbd4' }} />
                {femaleShare}% Females
              </div>
            </div>
          </div>
        </section>

        <section className="card">
          <div className="card__head">
            <h2 className="card__title">Demographics Analysis</h2>
            <div className="chart-legend">
              <span>
                <span className="legend-dot" style={{ background: '#2b8f86' }} />
                Male
              </span>
              <span>
                <span className="legend-dot" style={{ background: '#a8dbd4' }} />
                Female
              </span>
            </div>
          </div>
          <div className="card__body" style={{ height: 296 }}>
            {metrics.loading ? (
              <ChartSkeleton height={260} />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={demographicSeries} margin={{ top: 8, right: 12, bottom: 4, left: -12 }}>
                  <CartesianGrid stroke={GRID} vertical={false} />
                  <XAxis dataKey="label" tick={axisTick} tickLine={false} axisLine={{ stroke: GRID }} interval={hourInterval} />
                  <YAxis tick={axisTick} tickLine={false} axisLine={false} width={44} />
                  <Tooltip contentStyle={{ borderRadius: 10, border: '1px solid #e4e8e7', fontSize: 12 }} />
                  <Line type="monotone" dataKey="male" stroke="#2b8f86" strokeWidth={1.8} dot={false} />
                  <Line type="monotone" dataKey="female" stroke="#a8dbd4" strokeWidth={1.8} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>
      </div>
    </>
  );
}
