import Transaction from '../models/Transaction.js';

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const getMonthRangeFilter = (monthParam) => {
  if (!/^\d{4}-\d{2}$/.test(monthParam || '')) return null;
  const [year, mon] = monthParam.split('-').map(Number);
  return {
    $gte: new Date(year, mon - 1, 1),
    $lte: new Date(year, mon, 0, 23, 59, 59, 999),
  };
};

const getYearRangeFilter = (yearParam) => {
  if (!/^\d{4}$/.test(yearParam || '')) return null;
  const year = Number(yearParam);
  return {
    $gte: new Date(year, 0, 1),
    $lte: new Date(year, 11, 31, 23, 59, 59, 999),
  };
};

const getDateRangeFilter = ({ range, month, year, startDate, endDate }) => {
  if (month) {
    const monthFilter = getMonthRangeFilter(month);
    if (monthFilter) return monthFilter;
  }
  if (year) {
    const yearFilter = getYearRangeFilter(year);
    if (yearFilter) return yearFilter;
  }
  if (startDate || endDate) {
    const filter = {};
    if (startDate) {
      const start = new Date(startDate);
      if (!Number.isNaN(start.getTime())) filter.$gte = start;
    }
    if (endDate) {
      const end = new Date(endDate);
      if (!Number.isNaN(end.getTime())) {
        end.setHours(23, 59, 59, 999);
        filter.$lte = end;
      }
    }
    return Object.keys(filter).length > 0 ? filter : null;
  }

  const now = new Date();
  const start = new Date(now);
  const end = new Date(now);
  end.setHours(23, 59, 59, 999);

  if (range === 'daily') {
    start.setHours(0, 0, 0, 0);
  } else if (range === 'weekly') {
    start.setDate(now.getDate() - 6);
    start.setHours(0, 0, 0, 0);
  } else if (range === 'monthly') {
    start.setDate(1);
    start.setHours(0, 0, 0, 0);
  } else if (range === 'yearly') {
    start.setMonth(0, 1);
    start.setHours(0, 0, 0, 0);
  } else {
    return null;
  }

  return { $gte: start, $lte: end };
};

export const getTransactions = async (req, res, next) => {
  try {
    const {
      range,
      month,
      year,
      startDate,
      endDate,
      category,
      categories,
      paymentMethods,
      type,
      bookmarked,
      search,
      page,
      limit,
    } = req.query;

    const query = { userId: req.user._id };

    const dateFilter = getDateRangeFilter({ range, month, year, startDate, endDate });
    if (dateFilter) query.date = dateFilter;

    if (categories) {
      const list = categories
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      if (list.length > 0) query.category = { $in: list };
    } else if (category && category !== 'All') {
      query.category = category;
    }

    if (paymentMethods) {
      const accounts = paymentMethods
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      if (accounts.length > 0) {
        query.$and = query.$and || [];
        query.$and.push({
          $or: [
            { paymentMethod: { $in: accounts } },
            { targetPaymentMethod: { $in: accounts } },
          ],
        });
      }
    }

    if (type && type !== 'all') query.type = type;
    if (bookmarked === 'true') query.bookmarked = true;

    if (search && search.trim()) {
      const pattern = escapeRegex(search.trim());
      query.$and = query.$and || [];
      query.$and.push({
        $or: [
          { category: { $regex: pattern, $options: 'i' } },
          { notes: { $regex: pattern, $options: 'i' } },
          { paymentMethod: { $regex: pattern, $options: 'i' } },
          { targetPaymentMethod: { $regex: pattern, $options: 'i' } },
        ],
      });
    }

    const pageNum = Math.max(Number(page) || 1, 1);
    const limitNum = limit ? Math.min(Math.max(Number(limit), 1), 500) : 0;

    let cursor = Transaction.find(query).sort({ date: -1, createdAt: -1 });
    if (limitNum > 0) {
      cursor = cursor.skip((pageNum - 1) * limitNum).limit(limitNum);
    }

    const [transactions, total] = await Promise.all([
      cursor,
      Transaction.countDocuments(query),
    ]);

    res.status(200).json({ transactions, total, page: pageNum });
  } catch (err) {
    next(err);
  }
};

export const createTransaction = async (req, res, next) => {
  try {
    const payload = { ...req.body, userId: req.user._id };
    if (payload.type !== 'transfer') {
      delete payload.targetPaymentMethod;
    }
    const transaction = await Transaction.create(payload);
    res.status(201).json({ transaction });
  } catch (err) {
    next(err);
  }
};

export const updateTransaction = async (req, res, next) => {
  try {
    const update = { $set: { ...req.body } };
    if (req.body.type !== 'transfer') {
      delete update.$set.targetPaymentMethod;
      update.$unset = { targetPaymentMethod: '' };
    }
    const transaction = await Transaction.findOneAndUpdate(
      { _id: req.params.id, userId: req.user._id },
      update,
      { new: true, runValidators: true }
    );
    if (!transaction) {
      res.status(404);
      throw new Error('Transaction not found');
    }
    res.status(200).json({ transaction });
  } catch (err) {
    next(err);
  }
};

export const toggleBookmark = async (req, res, next) => {
  try {
    const existing = await Transaction.findOne({
      _id: req.params.id,
      userId: req.user._id,
    });
    if (!existing) {
      res.status(404);
      throw new Error('Transaction not found');
    }
    existing.bookmarked = !existing.bookmarked;
    await existing.save({ validateBeforeSave: false });
    res.status(200).json({ transaction: existing });
  } catch (err) {
    next(err);
  }
};

export const deleteTransaction = async (req, res, next) => {
  try {
    const deleted = await Transaction.findOneAndDelete({
      _id: req.params.id,
      userId: req.user._id,
    });
    if (!deleted) {
      res.status(404);
      throw new Error('Transaction not found');
    }
    res.status(200).json({ message: 'Transaction deleted' });
  } catch (err) {
    next(err);
  }
};
