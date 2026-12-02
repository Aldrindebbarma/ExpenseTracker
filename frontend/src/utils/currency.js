import {
  Utensils,
  ShoppingCart,
  Car,
  ShoppingBag,
  Receipt,
  Film,
  HeartPulse,
  Briefcase,
  Laptop,
  Wallet,
  ArrowLeftRight,
} from 'lucide-react';

const LOCALE_MAP = {
  INR: 'en-IN',
  USD: 'en-US',
  EUR: 'de-DE',
  GBP: 'en-GB',
};

export const formatCurrency = (amount = 0, currency = 'INR') =>
  new Intl.NumberFormat(LOCALE_MAP[currency] || 'en-IN', {
    style: 'currency',
    currency,
    maximumFractionDigits: 2,
  }).format(Number(amount) || 0);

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
  'Food & Dining': { icon: Utensils, bg: 'bg-indigo-600', color: '#4F46E5' },
  Groceries: { icon: ShoppingCart, bg: 'bg-amber-500', color: '#F59E0B' },
  Transport: { icon: Car, bg: 'bg-emerald-500', color: '#10B981' },
  Shopping: { icon: ShoppingBag, bg: 'bg-pink-500', color: '#EC4899' },
  'Bills & Utilities': { icon: Receipt, bg: 'bg-sky-600', color: '#0284C7' },
  Entertainment: { icon: Film, bg: 'bg-violet-600', color: '#7C3AED' },
  Health: { icon: HeartPulse, bg: 'bg-rose-500', color: '#F43F5E' },
  Salary: { icon: Briefcase, bg: 'bg-teal-600', color: '#0D9488' },
  Freelance: { icon: Laptop, bg: 'bg-purple-600', color: '#9333EA' },
  Transfer: { icon: ArrowLeftRight, bg: 'bg-slate-700', color: '#334155' },
  Other: { icon: Wallet, bg: 'bg-slate-600', color: '#475569' },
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

export const compressImageFile = (file, maxDim = 800, quality = 0.72) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
