import { percentChange } from '../lib/format';
import { IconTrend } from './Icons';

interface StatCardProps {
  label: string;
  value: string;
  current: number;
  previous: number;
  series: number[];
  loading?: boolean;
}

function Sparkline({ points }: { points: number[] }) {
  if (points.length < 2) return null;
  const width = 54;
  const height = 20;
  const max = Math.max(...points);
  const min = Math.min(...points);
  const span = max - min || 1;
  const step = width / (points.length - 1);
  const path = points
    .map((value, index) => {
      const x = index * step;
      const y = height - ((value - min) / span) * (height - 3) - 1.5;
      return `${index === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  return (
    <svg className="sparkline" width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      <path d={path} fill="none" stroke="#8fbdba" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

export default function StatCard({ label, value, current, previous, series, loading }: StatCardProps) {
  const change = percentChange(current, previous);
  const tone =
    change.direction === 'up' ? 'stat__delta--up' : change.direction === 'down' ? 'stat__delta--down' : '';
  return (
    <div className="stat">
      <div className="stat__label">{label}</div>
      <div className="stat__value">{value}</div>
      <div className="stat__foot">
        <Sparkline points={series} />
        <span className={`stat__delta ${tone}`}>{loading ? 'Compared with yesterday' : change.text}</span>
        {!loading && change.direction !== 'flat' && (
          <IconTrend size={14} direction={change.direction} className={tone} />
        )}
      </div>
    </div>
  );
}
