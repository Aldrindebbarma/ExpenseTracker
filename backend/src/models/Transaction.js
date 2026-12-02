import mongoose from 'mongoose';

export const ACCOUNT_TYPES = ['UPI', 'Card', 'Cash', 'Bank Transfer', 'Savings'];

const transactionSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    amount: { type: Number, required: true, min: 0.01 },
    type: { type: String, enum: ['income', 'expense', 'transfer'], required: true },
    category: { type: String, required: true, trim: true, maxlength: 50 },
    paymentMethod: {
      type: String,
      enum: ACCOUNT_TYPES,
      default: 'UPI',
    },
    targetPaymentMethod: {
      type: String,
      enum: ACCOUNT_TYPES,
    },
    date: { type: Date, required: true, default: Date.now },
    notes: { type: String, trim: true, maxlength: 300, default: '' },
    bookmarked: { type: Boolean, default: false },
    photo: { type: String, default: '' },
    repeat: {
      type: String,
      enum: ['none', 'daily', 'weekly', 'monthly'],
      default: 'none',
    },
  },
  { timestamps: true }
);

transactionSchema.index({ userId: 1, date: -1 });
transactionSchema.index({ userId: 1, category: 1 });
transactionSchema.index({ userId: 1, paymentMethod: 1 });

export default mongoose.model('Transaction', transactionSchema);
