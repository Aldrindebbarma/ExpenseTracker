import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Wallet } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

function PasswordField({ value, onChange, placeholder, minLength, visible, onToggle }) {
  return (
    <div className="relative">
      <input
        type={visible ? 'text' : 'password'}
        required
        minLength={minLength}
        placeholder={placeholder}
        value={value}
        onChange={onChange}
        className="w-full border border-slate-200 rounded-xl pl-4 pr-11 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
      />
      <button
        type="button"
        onClick={onToggle}
        aria-label={visible ? 'Hide password' : 'Show password'}
        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
      >
        {visible ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
      </button>
    </div>
  );
}

export default function Auth() {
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
  const { login, register, requestPasswordReset, resetPassword } = useAuth();
  const navigate = useNavigate();

  const switchMode = (nextMode, { clearInfo = true } = {}) => {
    setError('');
    if (clearInfo) setInfo('');
    setShowPassword(false);
    setShowConfirmPassword(false);
    setForm((prev) => ({ ...prev, password: '', confirmPassword: '', code: '' }));
    setMode(nextMode);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');

    if (mode === 'forgot') {
      setSubmitting(true);
      try {
        const res = await requestPasswordReset(form.email.trim());
        const codeNote = res.devResetCode ? ` Verification code (dev): ${res.devResetCode}` : '';
        setInfo(`${res.message}${codeNote}`);
        setMode('reset');
      } catch (err) {
        setError(err.response?.data?.message || 'Could not request password reset');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if ((mode === 'register' || mode === 'reset') && form.password !== form.confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'reset') {
        const res = await resetPassword({
          email: form.email.trim(),
          code: form.code.trim(),
          newPassword: form.password,
        });
        switchMode('login', { clearInfo: false });
        setInfo(res.message || 'Password reset successful. You can now log in.');
        return;
      }

      if (mode === 'register') {
        await register({
          name: form.name.trim(),
          email: form.email.trim(),
          password: form.password,
          currency: form.currency,
        });
      } else {
        await login(form.email.trim(), form.password);
      }
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.message || 'Authentication failed');
    } finally {
      setSubmitting(false);
    }
  };

  const headings = {
    login: 'Welcome Back',
    register: 'Create Account',
    forgot: 'Forgot Password',
    reset: 'Reset Password',
  };

  const submitLabels = {
    login: 'Log In',
    register: 'Sign Up',
    forgot: 'Send Verification Code',
    reset: 'Reset Password',
  };

  return (
    <div className="min-h-screen bg-[#F8F9FD] flex items-center justify-center p-4">
      <form
        onSubmit={handleSubmit}
        className="bg-white w-full max-w-md rounded-3xl p-8 shadow-xl border border-slate-100 space-y-4"
      >
        <div className="flex items-center gap-2.5 mb-2">
          <div className="w-10 h-10 rounded-xl bg-purple-600 flex items-center justify-center text-white">
            <Wallet className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold leading-tight">ExpenseFlow</h1>
            <p className="text-xs text-slate-400">Smart Personal Finance Tracker</p>
          </div>
        </div>

        <h2 className="text-2xl font-bold pt-1">{headings[mode]}</h2>

        {error && (
          <p className="text-sm text-red-600 bg-red-50 border border-red-100 p-3 rounded-xl">
            {error}
          </p>
        )}

        {info && (
          <p className="text-sm text-emerald-700 bg-emerald-50 border border-emerald-100 p-3 rounded-xl">
            {info}
          </p>
        )}

        {mode === 'register' && (
          <input
            type="text"
            required
            minLength={2}
            placeholder="Full Name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="w-full border border-slate-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
          />
        )}

        <input
          type="email"
          required
          placeholder="Email Address"
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
          className="w-full border border-slate-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
        />

        {mode === 'reset' && (
          <input
            type="text"
            required
            pattern="\d{6}"
            maxLength={6}
            placeholder="6-digit verification code"
            value={form.code}
            onChange={(e) => setForm({ ...form, code: e.target.value })}
            className="w-full border border-slate-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
          />
        )}

        {(mode === 'login' || mode === 'register' || mode === 'reset') && (
          <PasswordField
            minLength={mode === 'login' ? 1 : 6}
            placeholder={
              mode === 'reset'
                ? 'New Password (min 6 characters)'
                : mode === 'register'
                  ? 'Password (min 6 characters)'
                  : 'Password'
            }
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            visible={showPassword}
            onToggle={() => setShowPassword((v) => !v)}
          />
        )}

        {(mode === 'register' || mode === 'reset') && (
          <PasswordField
            minLength={6}
            placeholder={mode === 'reset' ? 'Confirm New Password' : 'Confirm Password'}
            value={form.confirmPassword}
            onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
            visible={showConfirmPassword}
            onToggle={() => setShowConfirmPassword((v) => !v)}
          />
        )}

        {mode === 'login' && (
          <div className="flex justify-end -mt-1">
            <button
              type="button"
              onClick={() => switchMode('forgot')}
              className="text-xs font-semibold text-purple-600 hover:underline"
            >
              Forgot Password?
            </button>
          </div>
        )}

        {mode === 'register' && (
          <select
            value={form.currency}
            onChange={(e) => setForm({ ...form, currency: e.target.value })}
            className="w-full border border-slate-200 rounded-xl px-4 py-3 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-purple-500"
          >
            <option value="INR">₹ INR (Default)</option>
            <option value="USD">$ USD</option>
            <option value="EUR">€ EUR</option>
            <option value="GBP">£ GBP</option>
          </select>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full bg-purple-600 hover:bg-purple-700 text-white font-semibold py-3 rounded-xl transition disabled:opacity-50"
        >
          {submitting ? 'Please wait...' : submitLabels[mode]}
        </button>

        {mode === 'login' || mode === 'register' ? (
          <p className="text-center text-sm text-slate-500 pt-1">
            {mode === 'register' ? 'Already have an account?' : "Don't have an account?"}{' '}
            <button
              type="button"
              onClick={() => switchMode(mode === 'register' ? 'login' : 'register')}
              className="text-purple-600 font-semibold hover:underline"
            >
              {mode === 'register' ? 'Log In' : 'Sign Up'}
            </button>
          </p>
        ) : (
          <p className="text-center text-sm text-slate-500 pt-1">
            Remembered your password?{' '}
            <button
              type="button"
              onClick={() => switchMode('login')}
              className="text-purple-600 font-semibold hover:underline"
            >
              Back to Log In
            </button>
          </p>
        )}
      </form>
    </div>
  );
}
