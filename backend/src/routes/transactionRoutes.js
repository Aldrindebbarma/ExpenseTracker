import { Router } from 'express';
import {
  getTransactions,
  createTransaction,
  updateTransaction,
  toggleBookmark,
  deleteTransaction,
} from '../controllers/transactionController.js';
import { protect } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validateMiddleware.js';
import { transactionSchema } from '../validators/schemas.js';

const router = Router();
router.use(protect);
router.route('/').get(getTransactions).post(validate(transactionSchema), createTransaction);
router.patch('/:id/bookmark', toggleBookmark);
router.route('/:id').put(validate(transactionSchema), updateTransaction).delete(deleteTransaction);
export default router;
