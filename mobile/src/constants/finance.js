export const CURRENCIES = [
  { code: 'INR', symbol: '₹', label: '₹ INR' },
  { code: 'USD', symbol: '$', label: '$ USD' },
  { code: 'EUR', symbol: '€', label: '€ EUR' },
  { code: 'GBP', symbol: '£', label: '£ GBP' },
];

const LOCALE_MAP = {
  INR: 'en-IN',
  USD: 'en-US',
  EUR: 'de-DE',
  GBP: 'en-GB',
};

const SYMBOL_MAP = {
  INR: '₹',
  USD: '$',
  EUR: '€',
  GBP: '£',
};

export const formatCurrency = (amount = 0, currency = 'INR') => {
  const numeric = Number(amount) || 0;
  try {
    return new Intl.NumberFormat(LOCALE_MAP[currency] || 'en-IN', {
      style: 'currency',
      currency,
      maximumFractionDigits: 2,
    }).format(numeric);
  } catch {
    return `${SYMBOL_MAP[currency] || '₹'}${numeric.toFixed(2)}`;
  }
};

export const CATEGORIES = [
  'Food & Dining',
  'Groceries',
  'Transport',
  'Shopping',
  'Bills & Utilities',
  'Entertainment',
  'Health',
  'Salary',
  'Freelance',
  'Other',
];

export const PAYMENT_METHODS = ['UPI', 'Card', 'Cash', 'Bank Transfer', 'Savings'];

export const CATEGORY_META = {
  'Food & Dining': { icon: 'restaurant', color: '#4F46E5' },
  Groceries: { icon: 'cart', color: '#F59E0B' },
  Transport: { icon: 'car', color: '#10B981' },
  Shopping: { icon: 'bag-handle', color: '#EC4899' },
  'Bills & Utilities': { icon: 'receipt', color: '#0284C7' },
  Entertainment: { icon: 'film', color: '#7C3AED' },
  Health: { icon: 'heart', color: '#F43F5E' },
  Salary: { icon: 'briefcase', color: '#0D9488' },
  Freelance: { icon: 'laptop', color: '#9333EA' },
  Transfer: { icon: 'swap-horizontal', color: '#334155' },
  Other: { icon: 'wallet', color: '#475569' },
};

export const getCategoryMeta = (category) =>
  CATEGORY_META[category] || CATEGORY_META.Other;

export const getCurrentMonth = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
};

export const shiftMonth = (monthStr, delta) => {
  const [y, m] = monthStr.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

export const formatMonthLabel = (monthStr) => {
  const [y, m] = monthStr.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-US', {
    month: 'short',
    year: 'numeric',
  });
};
