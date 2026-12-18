import express from 'express';
import mongoose from 'mongoose';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import incidentRoutes from './routes/incidentRoutes.js';
import monitorRoutes from './routes/monitorRoutes.js';

// The app is built separately from the server start, so tests can use it without opening a port.
export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '10kb' }));

  app.get('/api/health', (req, res) => {
    const database = mongoose.connection.readyState === 1 ? 'connected' : 'disconnected';
    res.json({ status: 'ok', database });
  });
  app.use('/api/monitors', monitorRoutes);
  app.use('/api/incidents', incidentRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
