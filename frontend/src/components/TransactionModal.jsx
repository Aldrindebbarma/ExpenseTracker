import { useEffect, useState } from 'react';
import { Camera, Copy, Star, Trash2, X } from 'lucide-react';
import api from '../services/api';
import { CATEGORIES, PAYMENT_METHODS, compressImageFile } from '../utils/currency';

const createInitialState = (defaultType = 'expense') => ({
  amount: '',
  type: defaultType,
  category: defaultType === 'income' ? 'Salary' : defaultType === 'transfer' ? 'Transfer' : 'Food & Dining',
  paymentMethod: 'UPI',
  targetPaymentMethod: 'Savings',
  date: new Date().toISOString().split('T')[0],
  notes: '',
  bookmarked: false,
  photo: '',
  repeat: 'none',
});

export default function TransactionModal({
  isOpen,
  onClose,
  onSaved,
  editing,
  onDuplicate,
  defaultType = 'expense',
}) {
  const [form, setForm] = useState(createInitialState(defaultType));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setError('');
    if (editing) {
      setForm({
        amount: editing.amount,
        type: editing.type,
        category: editing.category || 'Food & Dining',
        paymentMethod: editing.paymentMethod || 'UPI',
        targetPaymentMethod:
          editing.targetPaymentMethod ||
          PAYMENT_METHODS.find((m) => m !== editing.paymentMethod) ||
          'Savings',
        date: new Date(editing.date).toISOString().split('T')[0],
        notes: editing.notes || '',
        bookmarked: Boolean(editing.bookmarked),
        photo: editing.photo || '',
        repeat: editing.repeat || 'none',
      });
    } else {
      setForm(createInitialState(defaultType));
    }
  }, [editing, isOpen, defaultType]);

  if (!isOpen) return null;

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file);
      setForm((prev) => ({ ...prev, photo: compressed }));
    } catch {
      setError('Could not process the selected image');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');

    try {
      const payload = {
        amount: Number(form.amount),
        type: form.type,
        category: form.type === 'transfer' ? 'Transfer' : form.category,
        paymentMethod: form.paymentMethod,
        ...(form.type === 'transfer' && { targetPaymentMethod: form.targetPaymentMethod }),
        date: form.date,
        notes: form.notes.trim(),
        bookmarked: form.bookmarked,
        photo: form.photo,
        repeat: form.repeat,
      };

      if (editing && editing._id) {
        await api.put(`/transactions/${editing._id}`, payload);
      } else {
        await api.post('/transactions', payload);
      }
      onSaved();
      onClose();
    } catch (err) {
      setError(
        err.response?.data?.errors
          ? Object.values(err.response.data.errors).join(', ')
          : err.response?.data?.message || 'Could not save transaction'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!editing?._id) return;
    setSubmitting(true);
    try {
      await api.delete(`/transactions/${editing._id}`);
      onSaved();
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not delete transaction');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopy = () => {
    if (!editing || !onDuplicate) return;
    onDuplicate({
      ...editing,
      _id: undefined,
      date: new Date().toISOString().split('T')[0],
    });
  };

  const isEditingExisting = Boolean(editing?._id);

  return (
    <div className="fixed inset-0 bg-slate-950/50 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl p-6 shadow-2xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-extrabold text-slate-900">
            {isEditingExisting ? 'Edit Entry' : 'New Entry'}
          </h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setForm((f) => ({ ...f, bookmarked: !f.bookmarked }))}
              aria-label="Toggle bookmark"
              className={`p-2 rounded-xl border transition ${
                form.bookmarked
                  ? 'bg-amber-50 border-amber-200 text-amber-500'
                  : 'border-slate-200 text-slate-400 hover:text-amber-500'
              }`}
            >
              <Star className={`w-4 h-4 ${form.bookmarked ? 'fill-amber-400' : ''}`} />
            </button>
            <button
              onClick={onClose}
              aria-label="Close modal"
              className="p-2 rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {error && (
          <p className="mb-4 text-xs font-medium text-rose-600 bg-rose-50 border border-rose-100 rounded-xl px-3 py-2">
            {error}
          </p>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Income / Expense / Transfer Segmented Control */}
          <div className="grid grid-cols-3 gap-1.5 bg-slate-100 p-1 rounded-2xl">
            {[
              { id: 'income', label: 'Income', active: 'bg-sky-600 text-white shadow-sm' },
              { id: 'expense', label: 'Expense', active: 'bg-rose-500 text-white shadow-sm' },
              { id: 'transfer', label: 'Transfer', active: 'bg-indigo-600 text-white shadow-sm' },
            ].map((tab) => (
              <button
                type="button"
                key={tab.id}
                onClick={() =>
                  setForm((prev) => ({
                    ...prev,
                    type: tab.id,
                    category:
                      tab.id === 'income'
                        ? 'Salary'
                        : tab.id === 'transfer'
                          ? 'Transfer'
                          : prev.category === 'Transfer' || prev.category === 'Salary'
                            ? 'Food & Dining'
                            : prev.category,
                  }))
                }
                className={`py-2 rounded-xl text-xs font-bold transition ${
                  form.type === tab.id ? tab.active : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Structured Key-Value Rows */}
          <div className="rounded-2xl border border-slate-200 divide-y divide-slate-100 overflow-hidden">
            <div className="flex items-center justify-between px-4 py-2.5">
              <label className="text-xs font-semibold text-slate-500 w-24">Amount</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                placeholder="0.00"
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
                className="flex-1 text-right text-lg font-extrabold text-slate-900 focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-between px-4 py-2.5">
              <label className="text-xs font-semibold text-slate-500 w-24">Date</label>
              <input
                type="date"
                required
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                className="text-right text-sm font-medium text-slate-800 focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-between px-4 py-2.5">
              <label className="text-xs font-semibold text-slate-500 w-24">
                {form.type === 'transfer' ? 'From Account' : 'Account'}
              </label>
              <select
                value={form.paymentMethod}
                onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}
                className="text-right text-sm font-semibold text-slate-800 bg-transparent focus:outline-none"
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            </div>

            {form.type === 'transfer' ? (
              <div className="flex items-center justify-between px-4 py-2.5">
                <label className="text-xs font-semibold text-slate-500 w-24">To Account</label>
                <select
                  value={form.targetPaymentMethod}
                  onChange={(e) => setForm({ ...form, targetPaymentMethod: e.target.value })}
                  className="text-right text-sm font-semibold text-slate-800 bg-transparent focus:outline-none"
                >
                  {PAYMENT_METHODS.filter((m) => m !== form.paymentMethod).map((m) => (
                    <option key={m}>{m}</option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="flex items-center justify-between px-4 py-2.5">
                <label className="text-xs font-semibold text-slate-500 w-24">Category</label>
                <select
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="text-right text-sm font-semibold text-slate-800 bg-transparent focus:outline-none"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </div>
            )}

            <div className="flex items-center justify-between px-4 py-2.5">
              <label className="text-xs font-semibold text-slate-500 w-24">Repeat</label>
              <select
                value={form.repeat}
                onChange={(e) => setForm({ ...form, repeat: e.target.value })}
                className="text-right text-sm font-medium text-slate-700 bg-transparent focus:outline-none capitalize"
              >
                <option value="none">None</option>
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
              </select>
            </div>

            <div className="flex items-center justify-between px-4 py-2.5 gap-3">
              <label className="text-xs font-semibold text-slate-500 w-24 shrink-0">Note</label>
              <input
                type="text"
                maxLength={300}
                placeholder="Optional note..."
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                className="flex-1 text-right text-sm text-slate-800 focus:outline-none"
              />
            </div>
          </div>

          {/* Receipt Photo Attachment */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">Receipt / Photo</span>
              <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:text-indigo-700 cursor-pointer">
                <Camera className="w-4 h-4" />
                {form.photo ? 'Replace Photo' : 'Attach Photo'}
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
              </label>
            </div>

            {form.photo && (
              <div className="relative inline-block">
                <img
                  src={form.photo}
                  alt="Receipt attachment"
                  className="h-24 w-36 object-cover rounded-2xl border border-slate-200"
                />
                <button
                  type="button"
                  onClick={() => setForm({ ...form, photo: '' })}
                  aria-label="Remove photo"
                  className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-slate-900 text-white flex items-center justify-center shadow"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 rounded-2xl transition disabled:opacity-50 shadow-md shadow-indigo-600/20"
          >
            {submitting ? 'Saving...' : isEditingExisting ? 'Update Entry' : 'Save Entry'}
          </button>

          {isEditingExisting && (
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Copy className="w-3.5 h-3.5" /> Copy Entry
              </button>
              <button
                type="button"
                onClick={handleDelete}
                className="inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl border border-rose-200 bg-rose-50 text-xs font-semibold text-rose-600 hover:bg-rose-100"
              >
                <Trash2 className="w-3.5 h-3.5" /> Delete
              </button>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
