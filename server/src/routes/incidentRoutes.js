import { Router } from 'express';
import { listIncidents } from '../services/statsService.js';

const router = Router();

router.get('/', async (req, res) => {
  res.json(await listIncidents());
});

export default router;
