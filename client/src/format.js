export const formatMs = (value) => (value == null ? '—' : `${value} ms`);
export const formatPercent = (value) => (value == null ? 'No data' : `${value}%`);
export const formatTime = (value) => (value ? new Date(value).toLocaleString() : 'Never');
