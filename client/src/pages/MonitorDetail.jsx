import { useCallback, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api/client.js';
import ErrorBanner from '../components/ErrorBanner.jsx';
import IncidentList from '../components/IncidentList.jsx';
import LatencyChart from '../components/LatencyChart.jsx';
import MonitorActions from '../components/MonitorActions.jsx';
import MonitorForm from '../components/MonitorForm.jsx';
import StatTile from '../components/StatTile.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { formatMs, formatPercent, formatTime } from '../format.js';
import { usePolling } from '../hooks/usePolling.js';

const RANGES = ['1h', '24h', '7d'];

export default function MonitorDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [range, setRange] = useState('24h');
  const [editing, setEditing] = useState(false);

  const load = useCallback(async () => {
    const [monitor, stats, checks, incidents] = await Promise.all([
      api.getMonitor(id),
      api.getStats(id, range),
      api.getChecks(id, range),
      api.getMonitorIncidents(id),
    ]);
    return { monitor, stats, checks, incidents };
  }, [id, range]);

  const { data, error, loading, reload } = usePolling(load);

  async function save(body) {
    await api.updateMonitor(id, body);
    setEditing(false);
    reload();
  }

  return (
    <>
      <Link to="/">← All monitors</Link>
      <ErrorBanner error={error} />
      {loading && <p className="muted">Loading…</p>}

      {data && (
        <>
          <div className="page-head">
            <h1>{data.monitor.name}</h1>
            <StatusBadge monitor={data.monitor} />
          </div>
          <p className="url muted">{data.monitor.url}</p>
          <MonitorActions
            monitor={data.monitor}
            onChanged={reload}
            onDeleted={() => navigate('/')}
            onEdit={() => setEditing(true)}
          />
          {editing && (
            <MonitorForm monitor={data.monitor} onSubmit={save} onCancel={() => setEditing(false)} />
          )}

          <div className="actions ranges" role="group" aria-label="Time range">
            {RANGES.map((value) => (
              <button key={value} aria-pressed={range === value} onClick={() => setRange(value)}>
                {value}
              </button>
            ))}
          </div>

          <div className="tiles">
            <StatTile label="Uptime" value={formatPercent(data.stats.uptimePercent)} />
            <StatTile label="Average response" value={formatMs(data.stats.avgMs)} />
            <StatTile label="95th percentile" value={formatMs(data.stats.p95Ms)} />
            <StatTile label="Failed checks" value={`${data.stats.failed} of ${data.stats.total}`} />
          </div>

          <section className="card">
            <h2>Response time</h2>
            <LatencyChart checks={data.checks} />
          </section>

          <h2>Recent checks</h2>
          {data.checks.length === 0 ? (
            <p className="muted">No checks in this range yet.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr><th>Time</th><th>Result</th><th>Status</th><th>Response</th><th>Error</th></tr>
                </thead>
                <tbody>
                  {data.checks.slice(0, 15).map((check) => (
                    <tr key={check._id}>
                      <td>{formatTime(check.checkedAt)}</td>
                      <td>{check.ok ? '● OK' : '✕ Failed'}</td>
                      <td>{check.statusCode ?? '—'}</td>
                      <td>{formatMs(check.responseTimeMs)}</td>
                      <td>{check.error}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <h2>Incidents</h2>
          <IncidentList incidents={data.incidents} />
        </>
      )}
    </>
  );
}
