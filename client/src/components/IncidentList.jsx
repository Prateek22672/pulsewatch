import { formatTime } from '../format.js';

export default function IncidentList({ incidents, showMonitor = false }) {
  if (!incidents?.length) return <p className="muted">No incidents recorded.</p>;

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            {showMonitor && <th>Monitor</th>}
            <th>Started</th>
            <th>Resolved</th>
            <th>Cause</th>
          </tr>
        </thead>
        <tbody>
          {incidents.map((incident) => (
            <tr key={incident._id}>
              {showMonitor && <td>{incident.monitorId?.name}</td>}
              <td>{formatTime(incident.startedAt)}</td>
              <td>{incident.resolvedAt ? formatTime(incident.resolvedAt) : <strong>Ongoing</strong>}</td>
              <td>{incident.cause}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
