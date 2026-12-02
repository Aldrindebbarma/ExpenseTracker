import { Router } from 'express';
import { getSummary, getAccountsOverview } from '../controllers/analyticsController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = Router();
router.get('/summary', protect, getSummary);
router.get('/accounts', protect, getAccountsOverview);
export default router;
