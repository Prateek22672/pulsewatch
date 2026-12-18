// Icon plus text, so the status does not depend on color alone.
const STATUSES = {
  up: ['●', 'Up'],
  down: ['▼', 'Down'],
  pending: ['○', 'Pending'],
  paused: ['❚❚', 'Paused'],
};

export default function StatusBadge({ monitor }) {
  const key = monitor.isPaused ? 'paused' : monitor.status;
  const [icon, label] = STATUSES[key];
  return (
    <span className={`badge badge-${key}`}>
      <span className="badge-icon" aria-hidden="true">{icon}</span> {label}
    </span>
  );
}
