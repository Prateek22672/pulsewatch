import { Router } from 'express';
import * as controller from '../controllers/monitorController.js';
import { AppError } from '../utils/AppError.js';

const router = Router();

// Reject malformed ids once, for every route that has :id.
router.param('id', (req, res, next, id) => {
  if (!/^[a-f\d]{24}$/i.test(id)) throw new AppError(400, 'Invalid id');
  next();
});

router.route('/').get(controller.list).post(controller.create);
router.route('/:id').get(controller.get).patch(controller.update).delete(controller.remove);
router.post('/:id/check', controller.checkNow);
router.get('/:id/stats', controller.stats);
router.get('/:id/checks', controller.checks);
router.get('/:id/incidents', controller.incidents);

export default router;
