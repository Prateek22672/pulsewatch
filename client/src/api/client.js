const UNREACHABLE = 'Cannot reach the server. Is the API running?';

export class ApiError extends Error {
  constructor(message, details) {
    super(message);
    this.details = details;
  }
}

async function request(path, { method = 'GET', body } = {}) {
  let response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(UNREACHABLE);
  }

  if (response.status === 204) return null;
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(data?.error?.message ?? UNREACHABLE, data?.error?.details);
  }
  return data;
}

export const api = {
  listMonitors: () => request('/monitors'),
  getMonitor: (id) => request(`/monitors/${id}`),
  createMonitor: (body) => request('/monitors', { method: 'POST', body }),
  updateMonitor: (id, body) => request(`/monitors/${id}`, { method: 'PATCH', body }),
  deleteMonitor: (id) => request(`/monitors/${id}`, { method: 'DELETE' }),
  checkNow: (id) => request(`/monitors/${id}/check`, { method: 'POST' }),
  getStats: (id, range) => request(`/monitors/${id}/stats?range=${range}`),
  getChecks: (id, range) => request(`/monitors/${id}/checks?range=${range}`),
  getMonitorIncidents: (id) => request(`/monitors/${id}/incidents`),
  listIncidents: () => request('/incidents'),
};
