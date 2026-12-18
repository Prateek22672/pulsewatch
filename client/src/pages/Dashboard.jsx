import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client.js';
import ErrorBanner from '../components/ErrorBanner.jsx';
import IncidentList from '../components/IncidentList.jsx';
import MonitorActions from '../components/MonitorActions.jsx';
import MonitorForm from '../components/MonitorForm.jsx';
import StatTile from '../components/StatTile.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { formatMs, formatPercent, formatTime } from '../format.js';
import { usePolling } from '../hooks/usePolling.js';

const loadDashboard = async () => {
  const [monitors, incidents] = await Promise.all([api.listMonitors(), api.listIncidents()]);
  return { monitors, incidents };
};

export default function Dashboard() {
  const { data, error, loading, reload } = usePolling(loadDashboard);
  // null: form closed. {}: creating. {monitor}: editing.
  const [form, setForm] = useState(null);

  async function save(body) {
    if (form.monitor) await api.updateMonitor(form.monitor._id, body);
    else await api.createMonitor(body);
    setForm(null);
    reload();
  }

  const monitors = data?.monitors ?? [];
  const active = monitors.filter((m) => !m.isPaused);

  return (
    <>
      <div className="page-head">
        <h1>Monitors</h1>
        <button className="primary" onClick={() => setForm({})}>Add monitor</button>
      </div>

      <ErrorBanner error={error} />
      {loading && <p className="muted">Loading…</p>}

      {form && (
        <MonitorForm
          key={form.monitor?._id ?? 'new'}
          monitor={form.monitor}
          onSubmit={save}
          onCancel={() => setForm(null)}
        />
      )}

      {data && (
        <>
          <div className="tiles">
            <StatTile label="Total" value={monitors.length} />
            <StatTile label="Up" value={active.filter((m) => m.status === 'up').length} />
            <StatTile label="Down" value={active.filter((m) => m.status === 'down').length} />
            <StatTile label="Paused" value={monitors.length - active.length} />
          </div>

          {monitors.length === 0 && (
            <p className="card muted">No monitors yet. Add one to start checking a URL.</p>
          )}

          <div className="grid">
            {monitors.map((monitor) => (
              <article key={monitor._id} className="card">
                <div className="card-head">
                  <Link to={`/monitors/${monitor._id}`}>{monitor.name}</Link>
                  <StatusBadge monitor={monitor} />
                </div>
                <p className="url muted">{monitor.url}</p>
                <dl>
                  <dt>Uptime (24h)</dt>
                  <dd>{formatPercent(monitor.uptime24h)}</dd>
                  <dt>Last response</dt>
                  <dd>{formatMs(monitor.lastResponseTimeMs)}</dd>
                  <dt>Last check</dt>
                  <dd>{formatTime(monitor.lastCheckedAt)}</dd>
                </dl>
                {monitor.lastError && <p className="field-error">{monitor.lastError}</p>}
                <MonitorActions
                  monitor={monitor}
                  onChanged={reload}
                  onDeleted={reload}
                  onEdit={() => {
                    setForm({ monitor });
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                />
              </article>
            ))}
          </div>

          <h2>Recent incidents</h2>
          <IncidentList incidents={data.incidents} showMonitor />
        </>
      )}
    </>
  );
}
