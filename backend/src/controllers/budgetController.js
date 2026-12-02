import Budget from '../models/Budget.js';
import Transaction from '../models/Transaction.js';

const getMonthBounds = (monthParam) => {
  const now = new Date();
  const fallback = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const month = /^\d{4}-\d{2}$/.test(monthParam || '') ? monthParam : fallback;
  const [year, mon] = month.split('-').map(Number);
  return {
    month,
    startOfMonth: new Date(year, mon - 1, 1),
    endOfMonth: new Date(year, mon, 0, 23, 59, 59, 999),
  };
};

export const getBudgets = async (req, res, next) => {
  try {
    const { month, startOfMonth, endOfMonth } = getMonthBounds(req.query.month);

    const [budgets, spending] = await Promise.all([
      Budget.find({ userId: req.user._id, month }).sort({ category: 1 }),
      Transaction.aggregate([
        {
          $match: {
            userId: req.user._id,
            type: 'expense',
            date: { $gte: startOfMonth, $lte: endOfMonth },
          },
        },
        { $group: { _id: '$category', spent: { $sum: '$amount' } } },
      ]),
    ]);

    const spentMap = Object.fromEntries(spending.map((s) => [s._id, s.spent]));

    const enriched = budgets.map((b) => {
      const spent = spentMap[b.category] || 0;
      const percentage = Math.round((spent / b.limit) * 100);
      const status = percentage >= 100 ? 'exceeded' : percentage >= 80 ? 'warning' : 'ok';
      return {
        _id: b._id,
        category: b.category,
        limit: b.limit,
        month: b.month,
        spent,
        remaining: Math.max(b.limit - spent, 0),
        percentage,
        status,
      };
    });

    res.status(200).json({ budgets: enriched, month });
  } catch (err) {
    next(err);
  }
};

export const upsertBudget = async (req, res, next) => {
  try {
    const { category, limit, month } = req.body;
    const budget = await Budget.findOneAndUpdate(
      { userId: req.user._id, category, month },
      { $set: { limit } },
      { upsert: true, new: true, runValidators: true }
    );
    res.status(200).json({ budget });
  } catch (err) {
    next(err);
  }
};

export const deleteBudget = async (req, res, next) => {
  try {
    const deleted = await Budget.findOneAndDelete({
      _id: req.params.id,
      userId: req.user._id,
    });
    if (!deleted) {
      res.status(404);
      throw new Error('Budget not found');
    }
    res.status(200).json({ message: 'Budget deleted' });
  } catch (err) {
    next(err);
  }
};
