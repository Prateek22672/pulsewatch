export function notFoundHandler(req, res) {
  res.status(404).json({ error: { message: `Route not found: ${req.method} ${req.originalUrl}` } });
}

// Every error ends up here, so all error responses have the same shape.
export function errorHandler(err, req, res, next) {
  let status = err.status || 500;
  let { message, details } = err;

  if (err.type === 'entity.parse.failed') {
    message = 'Request body is not valid JSON';
  } else if (err.name === 'ValidationError') {
    status = 400;
    message = 'Validation failed';
    details = Object.fromEntries(Object.values(err.errors).map((e) => [e.path, e.message]));
  }

  if (status >= 500) {
    // Log the real cause, but do not leak internals to the client.
    console.error(err);
    message = 'Something went wrong';
    details = undefined;
  }

  res.status(status).json({ error: { message, details } });
}
