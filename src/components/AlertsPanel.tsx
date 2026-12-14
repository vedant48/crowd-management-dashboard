import { useEffect, useRef } from 'react';
import { useRealtime } from '../RealtimeContext';
import { IconClose, IconPin } from './Icons';

function timeLabel(ts: number): string {
  const d = new Date(ts);
  return d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}

function dateLabel(ts: number): string {
  return new Date(ts).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

export default function AlertsPanel({ onClose }: { onClose: () => void }) {
  const { alerts, demoMode, setDemoMode, connected, clearAlerts, markRead } = useRealtime();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    markRead();
  }, [markRead]);

  useEffect(() => {
    const onDown = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) onClose();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  return (
    <div className="alerts-panel" ref={ref} role="dialog" aria-label="Alerts">
      <div className="alerts-panel__head">
        <h2>Alerts</h2>
        <span className={`live-state`} style={{ marginLeft: 12 }}>
          <span className={`live-state__dot ${connected ? 'is-live' : ''}`} />
          {connected ? 'Live' : 'Reconnecting'}
        </span>
        <button type="button" className="icon-btn" style={{ marginLeft: 'auto' }} onClick={onClose} aria-label="Close alerts">
          <IconClose size={17} />
        </button>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '0 18px 12px' }}>
        <label style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 12, color: 'var(--ink-500)' }}>
          <input
            type="checkbox"
            checked={demoMode}
            onChange={(e) => setDemoMode(e.target.checked)}
            style={{ accentColor: 'var(--teal-600)' }}
          />
          Demo events
        </label>
        {alerts.length > 0 && (
          <button
            type="button"
            onClick={clearAlerts}
            style={{ marginLeft: 'auto', border: 0, background: 'transparent', color: 'var(--ink-400)', fontSize: 12 }}
          >
            Clear
          </button>
        )}
      </div>

      {demoMode && (
        <div className="banner" style={{ margin: '0 14px 12px' }}>
          Demo events are sample data generated in the browser. Turn this off to see only events from the live socket.
        </div>
      )}

      <div className="alerts-panel__body">
        {alerts.length === 0 && (
          <div className="empty">
            No events yet.
            <br />
            Entries and exits appear here as the socket delivers them.
          </div>
        )}
        {alerts.map((alert, index) => (
          <article key={alert.id} className={`alert-card ${index === 0 && !alert.sample ? 'is-fresh' : ''}`}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="alert-card__meta">
                <span>{dateLabel(alert.at)}</span>
                <span>{timeLabel(alert.at)}</span>
                {alert.sample && (
                  <span style={{ color: 'var(--warn)', fontWeight: 600 }}>Sample</span>
                )}
              </div>
              <div className="alert-card__name">
                {alert.personName} {alert.action === 'entry' ? 'Entered' : 'Exited'}
              </div>
              <div className="alert-card__zone">
                <IconPin size={13} />
                {alert.zoneName}
              </div>
            </div>
            <span className={`pill pill--${alert.severity}`}>{alert.severity}</span>
          </article>
        ))}
      </div>
    </div>
  );
}
