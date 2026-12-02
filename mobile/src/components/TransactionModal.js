import { useEffect, useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import api from '../services/api';
import { CATEGORIES, PAYMENT_METHODS } from '../constants/finance';

const REPEAT_OPTIONS = ['none', 'daily', 'weekly', 'monthly'];

const createInitialState = (defaultType = 'expense') => ({
  amount: '',
  type: defaultType,
  category:
    defaultType === 'income'
      ? 'Salary'
      : defaultType === 'transfer'
        ? 'Transfer'
        : 'Food & Dining',
  paymentMethod: 'UPI',
  targetPaymentMethod: 'Savings',
  date: new Date().toISOString().split('T')[0],
  notes: '',
  bookmarked: false,
  photo: '',
  repeat: 'none',
});

export default function TransactionModal({
  visible,
  onClose,
  onSaved,
  onDuplicate,
  editing,
  defaultType = 'expense',
}) {
  const [form, setForm] = useState(createInitialState(defaultType));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setError('');
    if (editing) {
      setForm({
        amount: String(editing.amount),
        type: editing.type || 'expense',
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
  }, [editing, visible, defaultType]);

  const handlePickPhotoWeb = () => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const img = new window.Image();
        img.onload = () => {
          const scale = Math.min(1, 800 / Math.max(img.width, img.height));
          const canvas = document.createElement('canvas');
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
          setForm((prev) => ({
            ...prev,
            photo: canvas.toDataURL('image/jpeg', 0.72),
          }));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    };
    input.click();
  };

  const handleSubmit = async () => {
    const numericAmount = Number(form.amount);
    if (!numericAmount || numericAmount <= 0) {
      setError('Enter an amount greater than 0');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(form.date.trim())) {
      setError('Date must use YYYY-MM-DD format');
      return;
    }
    if (
      form.type === 'transfer' &&
      form.targetPaymentMethod === form.paymentMethod
    ) {
      setError('Select a different destination account');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const payload = {
        amount: numericAmount,
        type: form.type,
        category: form.type === 'transfer' ? 'Transfer' : form.category,
        paymentMethod: form.paymentMethod,
        ...(form.type === 'transfer' && {
          targetPaymentMethod: form.targetPaymentMethod,
        }),
        date: form.date.trim(),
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
      setError(err.response?.data?.message || 'Could not save entry');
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
      setError(err.response?.data?.message || 'Could not delete entry');
    } finally {
      setSubmitting(false);
    }
  };

  const isEditingExisting = Boolean(editing?._id);

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.overlay}
      >
        <Pressable style={styles.backdrop} onPress={onClose} />
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title}>
              {isEditingExisting ? 'Edit Entry' : 'New Entry'}
            </Text>
            <View style={styles.headerActions}>
              <TouchableOpacity
                onPress={() => setForm((f) => ({ ...f, bookmarked: !f.bookmarked }))}
                style={[styles.iconBtn, form.bookmarked && styles.starActive]}
              >
                <Ionicons
                  name={form.bookmarked ? 'star' : 'star-outline'}
                  size={18}
                  color={form.bookmarked ? '#F59E0B' : '#64748B'}
                />
              </TouchableOpacity>
              <TouchableOpacity onPress={onClose} style={styles.iconBtn}>
                <Ionicons name="close" size={20} color="#64748B" />
              </TouchableOpacity>
            </View>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            {!!error && (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}

            <View style={styles.typeRow}>
              {[
                { id: 'income', label: 'Income', style: styles.typeIncome },
                { id: 'expense', label: 'Expense', style: styles.typeExpense },
                { id: 'transfer', label: 'Transfer', style: styles.typeTransfer },
              ].map((t) => {
                const active = form.type === t.id;
                return (
                  <TouchableOpacity
                    key={t.id}
                    onPress={() =>
                      setForm((prev) => ({
                        ...prev,
                        type: t.id,
                        category:
                          t.id === 'income'
                            ? 'Salary'
                            : t.id === 'transfer'
                              ? 'Transfer'
                              : prev.category === 'Transfer' || prev.category === 'Salary'
                                ? 'Food & Dining'
                                : prev.category,
                      }))
                    }
                    style={[styles.typeBtn, active && t.style]}
                  >
                    <Text style={[styles.typeText, active && styles.typeTextActive]}>
                      {t.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.label}>Amount</Text>
            <TextInput
              keyboardType="decimal-pad"
              placeholder="0.00"
              placeholderTextColor="#94A3B8"
              value={form.amount}
              onChangeText={(amount) => setForm({ ...form, amount })}
              style={styles.amountInput}
            />

            <Text style={styles.label}>
              {form.type === 'transfer' ? 'From Account' : 'Account'}
            </Text>
            <View style={styles.chipWrap}>
              {PAYMENT_METHODS.map((pm) => {
                const selected = form.paymentMethod === pm;
                return (
                  <TouchableOpacity
                    key={pm}
                    onPress={() => setForm({ ...form, paymentMethod: pm })}
                    style={[styles.chip, selected && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, selected && styles.chipTextActive]}>
                      {pm}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {form.type === 'transfer' ? (
              <>
                <Text style={styles.label}>To Account</Text>
                <View style={styles.chipWrap}>
                  {PAYMENT_METHODS.filter((m) => m !== form.paymentMethod).map((pm) => {
                    const selected = form.targetPaymentMethod === pm;
                    return (
                      <TouchableOpacity
                        key={pm}
                        onPress={() => setForm({ ...form, targetPaymentMethod: pm })}
                        style={[styles.chip, selected && styles.chipActive]}
                      >
                        <Text style={[styles.chipText, selected && styles.chipTextActive]}>
                          {pm}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </>
            ) : (
              <>
                <Text style={styles.label}>Category</Text>
                <View style={styles.chipWrap}>
                  {CATEGORIES.map((cat) => {
                    const selected = form.category === cat;
                    return (
                      <TouchableOpacity
                        key={cat}
                        onPress={() => setForm({ ...form, category: cat })}
                        style={[styles.chip, selected && styles.chipActive]}
                      >
                        <Text style={[styles.chipText, selected && styles.chipTextActive]}>
                          {cat}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </>
            )}

            <Text style={styles.label}>Date (YYYY-MM-DD)</Text>
            <TextInput
              placeholder="2026-12-01"
              placeholderTextColor="#94A3B8"
              value={form.date}
              onChangeText={(date) => setForm({ ...form, date })}
              style={styles.input}
            />

            <Text style={styles.label}>Repeat</Text>
            <View style={styles.chipWrap}>
              {REPEAT_OPTIONS.map((r) => {
                const selected = form.repeat === r;
                return (
                  <TouchableOpacity
                    key={r}
                    onPress={() => setForm({ ...form, repeat: r })}
                    style={[styles.chip, selected && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, selected && styles.chipTextActive]}>
                      {r.charAt(0).toUpperCase() + r.slice(1)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.label}>Note (optional)</Text>
            <TextInput
              placeholder="Add a short note..."
              placeholderTextColor="#94A3B8"
              value={form.notes}
              onChangeText={(notes) => setForm({ ...form, notes })}
              style={styles.input}
              maxLength={300}
            />

            {Platform.OS === 'web' && (
              <View style={styles.photoRow}>
                <TouchableOpacity onPress={handlePickPhotoWeb} style={styles.photoBtn}>
                  <Ionicons name="camera-outline" size={16} color="#4F46E5" />
                  <Text style={styles.photoBtnText}>
                    {form.photo ? 'Replace Receipt Photo' : 'Attach Receipt Photo'}
                  </Text>
                </TouchableOpacity>
                {!!form.photo && (
                  <View style={styles.previewWrap}>
                    <Image source={{ uri: form.photo }} style={styles.previewImg} />
                    <TouchableOpacity
                      onPress={() => setForm({ ...form, photo: '' })}
                      style={styles.removePhoto}
                    >
                      <Ionicons name="close" size={14} color="#FFFFFF" />
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            )}

            <TouchableOpacity
              onPress={handleSubmit}
              disabled={submitting}
              style={[styles.submitBtn, submitting && styles.disabled]}
            >
              <Text style={styles.submitText}>
                {submitting ? 'Saving...' : isEditingExisting ? 'Update Entry' : 'Save Entry'}
              </Text>
            </TouchableOpacity>

            {isEditingExisting && (
              <View style={styles.footerActions}>
                {onDuplicate && (
                  <TouchableOpacity
                    onPress={() =>
                      onDuplicate({
                        ...editing,
                        _id: undefined,
                        date: new Date().toISOString().split('T')[0],
                      })
                    }
                    style={styles.secondaryBtn}
                  >
                    <Ionicons name="copy-outline" size={15} color="#334155" />
                    <Text style={styles.secondaryText}>Copy</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity onPress={handleDelete} style={styles.deleteBtn}>
                  <Ionicons name="trash-outline" size={15} color="#DC2626" />
                  <Text style={styles.deleteText}>Delete</Text>
                </TouchableOpacity>
              </View>
            )}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(15, 23, 42, 0.5)' },
  sheet: {
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 20,
    maxHeight: '92%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  title: { fontSize: 18, fontWeight: '800', color: '#0F172A' },
  headerActions: { flexDirection: 'row', gap: 8 },
  iconBtn: {
    padding: 7,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  starActive: { backgroundColor: '#FFFBEB', borderColor: '#FDE68A' },
  errorBox: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    marginBottom: 12,
  },
  errorText: { color: '#DC2626', fontSize: 13, fontWeight: '500' },
  typeRow: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 14,
    padding: 4,
    marginBottom: 12,
  },
  typeBtn: { flex: 1, paddingVertical: 9, borderRadius: 11, alignItems: 'center' },
  typeIncome: { backgroundColor: '#0284C7' },
  typeExpense: { backgroundColor: '#F43F5E' },
  typeTransfer: { backgroundColor: '#4F46E5' },
  typeText: { fontSize: 13, fontWeight: '700', color: '#475569' },
  typeTextActive: { color: '#FFFFFF' },
  label: { fontSize: 12, fontWeight: '600', color: '#64748B', marginBottom: 6, marginTop: 10 },
  amountInput: {
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 20,
    fontWeight: '800',
    color: '#0F172A',
  },
  input: {
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14,
    color: '#0F172A',
  },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  chip: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 18,
    backgroundColor: '#F1F5F9',
  },
  chipActive: { backgroundColor: '#4F46E5' },
  chipText: { fontSize: 12, fontWeight: '600', color: '#475569' },
  chipTextActive: { color: '#FFFFFF' },
  photoRow: { marginTop: 12, gap: 8 },
  photoBtn: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  photoBtnText: { fontSize: 12, fontWeight: '700', color: '#4F46E5' },
  previewWrap: { position: 'relative', alignSelf: 'flex-start' },
  previewImg: { width: 110, height: 76, borderRadius: 12 },
  removePhoto: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#0F172A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitBtn: {
    backgroundColor: '#4F46E5',
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 16,
  },
  submitText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  disabled: { opacity: 0.6 },
  footerActions: { flexDirection: 'row', gap: 10, marginTop: 10, marginBottom: 10 },
  secondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingVertical: 10,
  },
  secondaryText: { fontSize: 13, fontWeight: '700', color: '#334155' },
  deleteBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 12,
    paddingVertical: 10,
  },
  deleteText: { fontSize: 13, fontWeight: '700', color: '#DC2626' },
});
