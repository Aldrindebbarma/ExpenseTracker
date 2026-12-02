import { Router } from 'express';
import { getBudgets, upsertBudget, deleteBudget } from '../controllers/budgetController.js';
import { protect } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validateMiddleware.js';
import { budgetSchema } from '../validators/schemas.js';

const router = Router();
router.use(protect);
router.route('/').get(getBudgets).post(validate(budgetSchema), upsertBudget);
router.delete('/:id', deleteBudget);
export default router;
