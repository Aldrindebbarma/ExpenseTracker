import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { CURRENCIES } from '../constants/finance';
import { getApiBaseUrl } from '../services/api';

function PasswordInput({
  value,
  onChangeText,
  placeholder,
  visible,
  onToggleVisible,
}) {
  return (
    <View style={styles.passwordWrap}>
      <TextInput
        placeholder={placeholder}
        placeholderTextColor="#94A3B8"
        secureTextEntry={!visible}
        value={value}
        onChangeText={onChangeText}
        style={styles.passwordField}
      />
      <TouchableOpacity
        onPress={onToggleVisible}
        accessibilityLabel={visible ? 'Hide password' : 'Show password'}
        style={styles.eyeBtn}
      >
        <Ionicons
          name={visible ? 'eye-off-outline' : 'eye-outline'}
          size={20}
          color="#64748B"
        />
      </TouchableOpacity>
    </View>
  );
}

export default function AuthScreen() {
  const { login, register, requestPasswordReset, resetPassword } = useAuth();
  const [mode, setMode] = useState('login'); // 'login' | 'register' | 'forgot' | 'reset'
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    code: '',
    currency: 'INR',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const switchMode = (nextMode, { preserveEmail = true, clearInfo = true } = {}) => {
    setError('');
    if (clearInfo) setInfo('');
    setShowPassword(false);
    setShowConfirmPassword(false);
    setForm((prev) => ({
      ...prev,
      email: preserveEmail ? prev.email : '',
      password: '',
      confirmPassword: '',
      code: '',
    }));
    setMode(nextMode);
  };

  const handleSubmit = async () => {
    setError('');
    setInfo('');

    const trimmedEmail = form.email.trim();
    if (!trimmedEmail) {
      setError('Email address is required');
      return;
    }

    if (mode === 'forgot') {
      setSubmitting(true);
      try {
        const res = await requestPasswordReset(trimmedEmail);
        const codeNotice = res.devResetCode
          ? ` Verification code (dev): ${res.devResetCode}`
          : '';
        setInfo(`${res.message}${codeNotice}`);
        setMode('reset');
      } catch (err) {
        setError(
          err.response?.data?.message ||
            `Cannot reach server at ${getApiBaseUrl()}. Make sure the backend is running.`
        );
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (mode === 'reset') {
      if (!/^\d{6}$/.test(form.code.trim())) {
        setError('Enter the 6-digit verification code');
        return;
      }
      if (form.password.length < 6) {
        setError('New password must be at least 6 characters');
        return;
      }
      if (form.password !== form.confirmPassword) {
        setError('Passwords do not match');
        return;
      }

      setSubmitting(true);
      try {
        const res = await resetPassword({
          email: trimmedEmail,
          code: form.code.trim(),
          newPassword: form.password,
        });
        switchMode('login', { clearInfo: false });
        setInfo(res.message || 'Password reset successful. You can now log in.');
      } catch (err) {
        setError(
          err.response?.data?.message ||
            `Cannot reach server at ${getApiBaseUrl()}. Make sure the backend is running.`
        );
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (mode === 'register') {
      if (form.name.trim().length < 2) {
        setError('Name must be at least 2 characters');
        return;
      }
      if (form.password.length < 6) {
        setError('Password must be at least 6 characters');
        return;
      }
      if (form.password !== form.confirmPassword) {
        setError('Passwords do not match');
        return;
      }
    } else if (!form.password) {
      setError('Password is required');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'register') {
        await register({
          name: form.name.trim(),
          email: trimmedEmail,
          password: form.password,
          currency: form.currency,
        });
      } else {
        await login(trimmedEmail, form.password);
      }
    } catch (err) {
      const apiMsg = err.response?.data?.message;
      setError(
        apiMsg ||
          `Cannot reach server at ${getApiBaseUrl()}. Make sure the backend is running on your PC.`
      );
    } finally {
      setSubmitting(false);
    }
  };

  const titles = {
    login: 'Welcome Back',
    register: 'Create Account',
    forgot: 'Forgot Password',
    reset: 'Reset Password',
  };

  const buttonLabels = {
    login: 'Log In',
    register: 'Sign Up',
    forgot: 'Send Verification Code',
    reset: 'Reset Password',
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.card}>
            <View style={styles.brandRow}>
              <View style={styles.logoBox}>
                <Ionicons name="wallet" size={22} color="#FFFFFF" />
              </View>
              <View>
                <Text style={styles.brandTitle}>ExpenseFlow</Text>
                <Text style={styles.brandSubtitle}>Smart Personal Finance Tracker</Text>
              </View>
            </View>

            <Text style={styles.heading}>{titles[mode]}</Text>

            {!!error && (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}

            {!!info && (
              <View style={styles.infoBox}>
                <Text style={styles.infoText}>{info}</Text>
              </View>
            )}

            {mode === 'register' && (
              <TextInput
                placeholder="Full Name"
                placeholderTextColor="#94A3B8"
                value={form.name}
                onChangeText={(name) => setForm({ ...form, name })}
                style={styles.input}
              />
            )}

            <TextInput
              placeholder="Email Address"
              placeholderTextColor="#94A3B8"
              autoCapitalize="none"
              keyboardType="email-address"
              value={form.email}
              onChangeText={(email) => setForm({ ...form, email })}
              style={styles.input}
            />

            {mode === 'reset' && (
              <TextInput
                placeholder="6-digit verification code"
                placeholderTextColor="#94A3B8"
                keyboardType="number-pad"
                maxLength={6}
                value={form.code}
                onChangeText={(code) => setForm({ ...form, code })}
                style={styles.input}
              />
            )}

            {(mode === 'login' || mode === 'register' || mode === 'reset') && (
              <PasswordInput
                placeholder={
                  mode === 'reset'
                    ? 'New Password (min 6 characters)'
                    : mode === 'register'
                      ? 'Password (min 6 characters)'
                      : 'Password'
                }
                value={form.password}
                onChangeText={(password) => setForm({ ...form, password })}
                visible={showPassword}
                onToggleVisible={() => setShowPassword((v) => !v)}
              />
            )}

            {(mode === 'register' || mode === 'reset') && (
              <PasswordInput
                placeholder={
                  mode === 'reset' ? 'Confirm New Password' : 'Confirm Password'
                }
                value={form.confirmPassword}
                onChangeText={(confirmPassword) =>
                  setForm({ ...form, confirmPassword })
                }
                visible={showConfirmPassword}
                onToggleVisible={() => setShowConfirmPassword((v) => !v)}
              />
            )}

            {mode === 'login' && (
              <TouchableOpacity
                onPress={() => switchMode('forgot')}
                style={styles.forgotBtn}
              >
                <Text style={styles.forgotText}>Forgot Password?</Text>
              </TouchableOpacity>
            )}

            {mode === 'register' && (
              <View>
                <Text style={styles.label}>Default Currency</Text>
                <View style={styles.currencyRow}>
                  {CURRENCIES.map((c) => {
                    const active = form.currency === c.code;
                    return (
                      <TouchableOpacity
                        key={c.code}
                        onPress={() => setForm({ ...form, currency: c.code })}
                        style={[styles.currencyPill, active && styles.currencyPillActive]}
                      >
                        <Text
                          style={[
                            styles.currencyText,
                            active && styles.currencyTextActive,
                          ]}
                        >
                          {c.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            )}

            <TouchableOpacity
              onPress={handleSubmit}
              disabled={submitting}
              style={[styles.submitBtn, submitting && styles.disabled]}
            >
              <Text style={styles.submitText}>
                {submitting ? 'Please wait...' : buttonLabels[mode]}
              </Text>
            </TouchableOpacity>

            {(mode === 'login' || mode === 'register') ? (
              <View style={styles.switchRow}>
                <Text style={styles.switchText}>
                  {mode === 'register'
                    ? 'Already have an account?'
                    : "Don't have an account?"}{' '}
                </Text>
                <TouchableOpacity
                  onPress={() =>
                    switchMode(mode === 'register' ? 'login' : 'register')
                  }
                >
                  <Text style={styles.switchLink}>
                    {mode === 'register' ? 'Log In' : 'Sign Up'}
                  </Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.switchRow}>
                <Text style={styles.switchText}>Remembered your password? </Text>
                <TouchableOpacity onPress={() => switchMode('login')}>
                  <Text style={styles.switchLink}>Back to Log In</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F8F9FD' },
  flex: { flex: 1 },
  scroll: { flexGrow: 1, justifyContent: 'center', padding: 20 },
  card: {
    width: '100%',
    maxWidth: 440,
    alignSelf: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 24,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    shadowColor: '#0F172A',
    shadowOpacity: 0.06,
    shadowRadius: 16,
    elevation: 3,
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 18 },
  logoBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#7C3AED',
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandTitle: { fontSize: 20, fontWeight: '800', color: '#0F172A' },
  brandSubtitle: { fontSize: 12, color: '#94A3B8' },
  heading: { fontSize: 22, fontWeight: '700', color: '#0F172A', marginBottom: 14 },
  errorBox: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  errorText: { color: '#DC2626', fontSize: 13 },
  infoBox: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  infoText: { color: '#047857', fontSize: 13 },
  input: {
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    color: '#0F172A',
    marginBottom: 12,
  },
  passwordWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    marginBottom: 12,
    paddingRight: 8,
  },
  passwordField: {
    flex: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    color: '#0F172A',
  },
  eyeBtn: { padding: 6 },
  forgotBtn: { alignSelf: 'flex-end', marginBottom: 12, marginTop: -4 },
  forgotText: { fontSize: 12, fontWeight: '600', color: '#7C3AED' },
  label: { fontSize: 12, fontWeight: '600', color: '#64748B', marginBottom: 8 },
  currencyRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 },
  currencyPill: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
  },
  currencyPillActive: { backgroundColor: '#7C3AED' },
  currencyText: { fontSize: 13, fontWeight: '600', color: '#475569' },
  currencyTextActive: { color: '#FFFFFF' },
  submitBtn: {
    backgroundColor: '#7C3AED',
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 4,
  },
  submitText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  disabled: { opacity: 0.6 },
  switchRow: { flexDirection: 'row', justifyContent: 'center', marginTop: 16 },
  switchText: { fontSize: 13, color: '#64748B' },
  switchLink: { fontSize: 13, fontWeight: '700', color: '#7C3AED' },
});
