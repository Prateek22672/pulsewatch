import { useState } from 'react';
import { api } from '../api/client.js';
import ErrorBanner from './ErrorBanner.jsx';

export default function MonitorActions({ monitor, onChanged, onDeleted, onEdit }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  async function run(action, afterSuccess) {
    setBusy(true);
    setError(null);
    try {
      await action();
      afterSuccess();
    } catch (actionError) {
      setError(actionError);
    } finally {
      setBusy(false);
    }
  }

  const handleDelete = () => {
    if (!window.confirm(`Delete "${monitor.name}" and its history?`)) return;
    run(() => api.deleteMonitor(monitor._id), onDeleted);
  };

  return (
    <>
      <div className="actions">
        <button disabled={busy} onClick={() => run(() => api.checkNow(monitor._id), onChanged)}>
          Check now
        </button>
        <button
          disabled={busy}
          onClick={() =>
            run(() => api.updateMonitor(monitor._id, { isPaused: !monitor.isPaused }), onChanged)
          }
        >
          {monitor.isPaused ? 'Resume' : 'Pause'}
        </button>
        <button disabled={busy} onClick={onEdit}>Edit</button>
        <button disabled={busy} className="danger" onClick={handleDelete}>Delete</button>
      </div>
      <ErrorBanner error={error} />
    </>
  );
}
