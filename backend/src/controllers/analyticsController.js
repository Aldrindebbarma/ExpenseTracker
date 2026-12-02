import Transaction, { ACCOUNT_TYPES } from '../models/Transaction.js';

const buildSixMonthSeries = (year, mon, trendAgg) => {
  const trendMap = {};
  for (let offset = 5; offset >= 0; offset -= 1) {
    const d = new Date(year, mon - 1 - offset, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = d.toLocaleDateString('en-US', { month: 'short' });
    trendMap[key] = { month: key, label, income: 0, expense: 0 };
  }

  trendAgg.forEach(({ _id, total }) => {
    if (trendMap[_id.month] && (_id.type === 'income' || _id.type === 'expense')) {
      trendMap[_id.month][_id.type] = total;
    }
  });

  return Object.values(trendMap);
};

export const getSummary = async (req, res, next) => {
  try {
    const now = new Date();
    const fallback = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const monthParam = /^\d{4}-\d{2}$/.test(req.query.month || '') ? req.query.month : fallback;
    const [year, mon] = monthParam.split('-').map(Number);

    const startOfMonth = new Date(year, mon - 1, 1);
    const endOfMonth = new Date(year, mon, 0, 23, 59, 59, 999);
    const sixMonthsAgo = new Date(year, mon - 6, 1);

    const [allTimeAgg, monthAgg, categoryAgg, incomeCategoryAgg, trendAgg] = await Promise.all([
      Transaction.aggregate([
        { $match: { userId: req.user._id, type: { $in: ['income', 'expense'] } } },
        { $group: { _id: '$type', total: { $sum: '$amount' } } },
      ]),
      Transaction.aggregate([
        {
          $match: {
            userId: req.user._id,
            type: { $in: ['income', 'expense'] },
            date: { $gte: startOfMonth, $lte: endOfMonth },
          },
        },
        { $group: { _id: '$type', total: { $sum: '$amount' } } },
      ]),
      Transaction.aggregate([
        {
          $match: {
            userId: req.user._id,
            type: 'expense',
            date: { $gte: startOfMonth, $lte: endOfMonth },
          },
        },
        { $group: { _id: '$category', value: { $sum: '$amount' } } },
        { $sort: { value: -1 } },
      ]),
      Transaction.aggregate([
        {
          $match: {
            userId: req.user._id,
            type: 'income',
            date: { $gte: startOfMonth, $lte: endOfMonth },
          },
        },
        { $group: { _id: '$category', value: { $sum: '$amount' } } },
        { $sort: { value: -1 } },
      ]),
      Transaction.aggregate([
        {
          $match: {
            userId: req.user._id,
            type: { $in: ['income', 'expense'] },
            date: { $gte: sixMonthsAgo, $lte: endOfMonth },
          },
        },
        {
          $group: {
            _id: {
              month: { $dateToString: { format: '%Y-%m', date: '$date' } },
              type: '$type',
            },
            total: { $sum: '$amount' },
          },
        },
        { $sort: { '_id.month': 1 } },
      ]),
    ]);

    const totalIncomeAll = allTimeAgg.find((i) => i._id === 'income')?.total || 0;
    const totalExpenseAll = allTimeAgg.find((i) => i._id === 'expense')?.total || 0;
    const monthlyIncome = monthAgg.find((i) => i._id === 'income')?.total || 0;
    const monthlyExpenses = monthAgg.find((i) => i._id === 'expense')?.total || 0;
    const savingsRate =
      monthlyIncome > 0
        ? Number((((monthlyIncome - monthlyExpenses) / monthlyIncome) * 100).toFixed(1))
        : 0;

    res.status(200).json({
      month: monthParam,
      totalBalance: totalIncomeAll - totalExpenseAll,
      monthlyIncome,
      monthlyExpenses,
      savingsRate,
      categoryBreakdown: categoryAgg.map((c) => ({ name: c._id, value: c.value })),
      incomeBreakdown: incomeCategoryAgg.map((c) => ({ name: c._id, value: c.value })),
      monthlyTrend: buildSixMonthSeries(year, mon, trendAgg),
    });
  } catch (err) {
    next(err);
  }
};

export const getAccountsOverview = async (req, res, next) => {
  try {
    const now = new Date();
    const fallback = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const monthParam = /^\d{4}-\d{2}$/.test(req.query.month || '') ? req.query.month : fallback;
    const [year, mon] = monthParam.split('-').map(Number);

    const startOfMonth = new Date(year, mon - 1, 1);
    const endOfMonth = new Date(year, mon, 0, 23, 59, 59, 999);

    const monthKeys = [];
    for (let offset = 5; offset >= 0; offset -= 1) {
      const d = new Date(year, mon - 1 - offset, 1);
      monthKeys.push({
        key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`,
        label: d.toLocaleDateString('en-US', { month: 'short' }),
      });
    }

    const transactions = await Transaction.find({ userId: req.user._id }).sort({ date: 1 });

    const accountMap = Object.fromEntries(
      ACCOUNT_TYPES.map((name) => [
        name,
        {
          name,
          balance: 0,
          inflow: 0,
          outflow: 0,
          monthlyIncome: 0,
          monthlyExpense: 0,
          categories: {},
          monthlyNet: Object.fromEntries(monthKeys.map((m) => [m.key, 0])),
        },
      ])
    );

    transactions.forEach((tx) => {
      const txDate = new Date(tx.date);
      const txMonthKey = `${txDate.getFullYear()}-${String(txDate.getMonth() + 1).padStart(2, '0')}`;
      const inCurrentMonth = txDate >= startOfMonth && txDate <= endOfMonth;

      const src = accountMap[tx.paymentMethod];
      if (!src) return;

      if (tx.type === 'income') {
        src.inflow += tx.amount;
        src.balance += tx.amount;
        if (inCurrentMonth) src.monthlyIncome += tx.amount;
        if (src.monthlyNet[txMonthKey] !== undefined) src.monthlyNet[txMonthKey] += tx.amount;
      } else if (tx.type === 'expense') {
        src.outflow += tx.amount;
        src.balance -= tx.amount;
        if (inCurrentMonth) {
          src.monthlyExpense += tx.amount;
          src.categories[tx.category] = (src.categories[tx.category] || 0) + tx.amount;
        }
        if (src.monthlyNet[txMonthKey] !== undefined) src.monthlyNet[txMonthKey] -= tx.amount;
      } else if (tx.type === 'transfer') {
        src.outflow += tx.amount;
        src.balance -= tx.amount;
        if (src.monthlyNet[txMonthKey] !== undefined) src.monthlyNet[txMonthKey] -= tx.amount;

        const dest = accountMap[tx.targetPaymentMethod];
        if (dest) {
          dest.inflow += tx.amount;
          dest.balance += tx.amount;
          if (dest.monthlyNet[txMonthKey] !== undefined) dest.monthlyNet[txMonthKey] += tx.amount;
        }
      }
    });

    const accounts = ACCOUNT_TYPES.map((name) => {
      const acc = accountMap[name];
      let running = acc.balance;
      const netSumSixMonths = Object.values(acc.monthlyNet).reduce((a, b) => a + b, 0);
      let cumulative = acc.balance - netSumSixMonths;

      const trend = monthKeys.map(({ key, label }) => {
        cumulative += acc.monthlyNet[key] || 0;
        return { month: key, label, balance: Number(cumulative.toFixed(2)) };
      });

      const categoryBreakdown = Object.entries(acc.categories)
        .map(([cat, value]) => ({ name: cat, value }))
        .sort((a, b) => b.value - a.value);

      return {
        name: acc.name,
        balance: Number(running.toFixed(2)),
        inflow: Number(acc.inflow.toFixed(2)),
        outflow: Number(acc.outflow.toFixed(2)),
        monthlyIncome: Number(acc.monthlyIncome.toFixed(2)),
        monthlyExpense: Number(acc.monthlyExpense.toFixed(2)),
        trend,
        categoryBreakdown,
      };
    });

    const assets = accounts
      .filter((a) => a.balance > 0)
      .reduce((sum, a) => sum + a.balance, 0);
    const liabilities = accounts
      .filter((a) => a.balance < 0)
      .reduce((sum, a) => sum + Math.abs(a.balance), 0);

    res.status(200).json({
      month: monthParam,
      assets: Number(assets.toFixed(2)),
      liabilities: Number(liabilities.toFixed(2)),
      netWorth: Number((assets - liabilities).toFixed(2)),
      accounts,
    });
  } catch (err) {
    next(err);
  }
};
