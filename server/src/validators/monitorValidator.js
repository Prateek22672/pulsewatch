import { parseHttpUrl } from '../services/urlGuard.js';
import { AppError } from '../utils/AppError.js';

const FIELDS = {
  name: { type: 'string', maxLength: 80 },
  url: { type: 'string', maxLength: 2048 },
  intervalSeconds: { type: 'integer', min: 10, max: 86400 },
  expectedStatus: { type: 'integer', min: 100, max: 599 },
  timeoutMs: { type: 'integer', min: 1000, max: 30000 },
  failureThreshold: { type: 'integer', min: 1, max: 10 },
  isPaused: { type: 'boolean' },
};

const REQUIRED_ON_CREATE = ['name', 'url'];

function checkValue(value, rule) {
  if (rule.type === 'string') {
    if (typeof value !== 'string') return { error: 'Must be text' };
    const trimmed = value.trim();
    if (!trimmed) return { error: 'Required' };
    if (trimmed.length > rule.maxLength) return { error: `At most ${rule.maxLength} characters` };
    return { value: trimmed };
  }
  if (rule.type === 'integer') {
    if (!Number.isInteger(value) || value < rule.min || value > rule.max) {
      return { error: `Must be a whole number from ${rule.min} to ${rule.max}` };
    }
    return { value };
  }
  if (typeof value !== 'boolean') return { error: 'Must be true or false' };
  return { value };
}

// Returns only known, well-typed fields. With partial=true (updates), no field is required.
export function parseMonitorInput(body, { partial = false } = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new AppError(400, 'Request body must be a JSON object');
  }
  if (partial && Object.keys(body).length === 0) {
    throw new AppError(400, 'Nothing to update');
  }

  const data = {};
  const errors = {};

  for (const [key, value] of Object.entries(body)) {
    if (!Object.hasOwn(FIELDS, key)) {
      errors[key] = 'Unknown field';
      continue;
    }
    const result = checkValue(value, FIELDS[key]);
    if (result.error) errors[key] = result.error;
    else data[key] = result.value;
  }

  if (!partial) {
    for (const key of REQUIRED_ON_CREATE) {
      if (!Object.hasOwn(body, key)) errors[key] = 'Required';
    }
  }

  // Report a malformed URL together with the other field errors.
  if (data.url) {
    try {
      parseHttpUrl(data.url);
    } catch (error) {
      errors.url = error.message;
    }
  }

  if (Object.keys(errors).length > 0) {
    throw new AppError(400, 'Validation failed', errors);
  }
  return data;
}
