import { z } from 'zod';

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email: z.string().trim().email('Invalid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  currency: z.enum(['INR', 'USD', 'EUR', 'GBP']).optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Invalid email address'),
});

export const resetPasswordSchema = z.object({
  email: z.string().trim().email('Invalid email address'),
  code: z.string().trim().regex(/^\d{6}$/, 'Verification code must be 6 digits'),
  newPassword: z.string().min(6, 'New password must be at least 6 characters'),
});

export const profileSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80).optional(),
  currency: z.enum(['INR', 'USD', 'EUR', 'GBP']).optional(),
  avatarUrl: z.string().trim().url('Invalid avatar URL').or(z.literal('')).optional(),
});

const ACCOUNT_ENUM = ['UPI', 'Card', 'Cash', 'Bank Transfer', 'Savings'];

export const transactionSchema = z
  .object({
    amount: z.coerce.number().positive('Amount must be greater than 0'),
    type: z.enum(['income', 'expense', 'transfer']),
    category: z.string().trim().min(1, 'Category is required').max(50).default('Transfer'),
    paymentMethod: z.enum(ACCOUNT_ENUM).default('UPI'),
    targetPaymentMethod: z.enum(ACCOUNT_ENUM).optional(),
    date: z.coerce.date(),
    notes: z.string().trim().max(300).optional().default(''),
    bookmarked: z.boolean().optional().default(false),
    photo: z.string().max(500000, 'Receipt image is too large').optional().default(''),
    repeat: z.enum(['none', 'daily', 'weekly', 'monthly']).optional().default('none'),
  })
  .refine(
    (data) =>
      data.type !== 'transfer' ||
      (Boolean(data.targetPaymentMethod) &&
        data.targetPaymentMethod !== data.paymentMethod),
    {
      message: 'Transfer requires a different destination account',
      path: ['targetPaymentMethod'],
    }
  );

export const budgetSchema = z.object({
  category: z.string().trim().min(1, 'Category is required').max(50),
  limit: z.coerce.number().min(1, 'Budget limit must be at least 1'),
  month: z.string().regex(/^\d{4}-\d{2}$/, 'Use YYYY-MM format'),
});
