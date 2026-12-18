import { useState } from 'react';
import ErrorBanner from './ErrorBanner.jsx';

const DEFAULTS = {
  name: '',
  url: '',
  intervalSeconds: 60,
  expectedStatus: 200,
  timeoutMs: 5000,
  failureThreshold: 3,
};

const FIELDS = [
  { key: 'name', label: 'Name', placeholder: 'Payments API' },
  { key: 'url', label: 'URL', placeholder: 'https://example.com/health' },
  { key: 'intervalSeconds', label: 'Check every (seconds)', number: true },
  { key: 'expectedStatus', label: 'Expected status code', number: true },
  { key: 'timeoutMs', label: 'Timeout (ms)', number: true },
  { key: 'failureThreshold', label: 'Failures before "down"', number: true },
];

// Used for both create and edit. The server is the single source of validation rules.
export default function MonitorForm({ monitor, onSubmit, onCancel }) {
  const [values, setValues] = useState(() =>
    Object.fromEntries(FIELDS.map(({ key }) => [key, String(monitor?.[key] ?? DEFAULTS[key])])),
  );
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setSaving(true);
    setError(null);

    const body = Object.fromEntries(
      FIELDS.map(({ key, number }) => {
        const value = values[key];
        if (!number) return [key, value];
        return [key, value.trim() === '' ? null : Number(value)];
      }),
    );

    try {
      await onSubmit(body);
    } catch (submitError) {
      setError(submitError);
      setSaving(false);
    }
  }

  return (
    <form className="card form" onSubmit={handleSubmit} noValidate>
      <h2>{monitor ? 'Edit monitor' : 'New monitor'}</h2>
      <ErrorBanner error={error} />
      <div className="form-grid">
        {FIELDS.map(({ key, label, placeholder, number }) => (
          <label key={key}>
            {label}
            <input
              type={number ? 'number' : 'text'}
              value={values[key]}
              placeholder={placeholder}
              aria-invalid={Boolean(error?.details?.[key])}
              onChange={(e) => setValues({ ...values, [key]: e.target.value })}
            />
            {error?.details?.[key] && <span className="field-error">{error.details[key]}</span>}
          </label>
        ))}
      </div>
      <div className="actions">
        <button type="submit" className="primary" disabled={saving}>
          {saving ? 'Saving…' : 'Save'}
        </button>
        <button type="button" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}
