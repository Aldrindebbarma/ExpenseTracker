import { useState } from 'react';
import { Download, LogOut } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { exportToCSV, exportToExcel } from '../utils/exportData';

export default function Profile() {
  const { user, updateProfile, logout } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [currency, setCurrency] = useState(user?.currency || 'INR');
  const [saved, setSaved] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState('');

  const handleSave = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await updateProfile({ name, currency });
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update profile');
    }
  };

  const handleExportAll = async (format) => {
    setExporting(true);
    setError('');
    try {
      const { data } = await api.get('/transactions');
      const rows = data.transactions || [];
      if (rows.length === 0) {
        setError('No transactions available to export.');
        return;
      }
      if (format === 'csv') exportToCSV(rows, 'expenseflow-all.csv');
      else exportToExcel(rows, 'expenseflow-all.xlsx');
    } catch {
      setError('Failed to export transactions');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="max-w-lg space-y-5">
      <h2 className="text-2xl font-extrabold text-slate-900">Settings & Profile</h2>

      <form
        onSubmit={handleSave}
        className="bg-white rounded-3xl p-6 shadow-sm border border-slate-200/70 space-y-4"
      >
        <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
          <div className="w-12 h-12 rounded-2xl bg-indigo-600 text-white font-bold text-lg flex items-center justify-center">
            {user?.name?.[0]?.toUpperCase()}
          </div>
          <div>
            <p className="font-bold text-slate-900">{user?.name}</p>
            <p className="text-xs text-slate-400">{user?.email}</p>
          </div>
        </div>

        {error && (
          <p className="text-xs text-rose-600 bg-rose-50 border border-rose-100 p-3 rounded-xl">
            {error}
          </p>
        )}

        <div>
          <label className="text-xs font-semibold text-slate-500">Full Name</label>
          <input
            type="text"
            required
            minLength={2}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full mt-1 border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <div>
          <label className="text-xs font-semibold text-slate-500">Preferred Currency</label>
          <select
            value={currency}
            onChange={(e) => setCurrency(e.target.value)}
            className="w-full mt-1 border border-slate-200 rounded-xl px-4 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="INR">₹ INR — Indian Rupee</option>
            <option value="USD">$ USD — US Dollar</option>
            <option value="EUR">€ EUR — Euro</option>
            <option value="GBP">£ GBP — British Pound</option>
          </select>
        </div>

        <button className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-2.5 rounded-xl transition">
          Save Changes
        </button>

        {saved && (
          <p className="text-xs text-emerald-600 font-semibold text-center">Profile updated!</p>
        )}
      </form>

      <div className="bg-white rounded-3xl p-5 shadow-sm border border-slate-200/70 space-y-3">
        <p className="text-sm font-bold text-slate-900">Export Full Ledger</p>
        <div className="grid grid-cols-2 gap-3">
          <button
            onClick={() => handleExportAll('csv')}
            disabled={exporting}
            className="inline-flex items-center justify-center gap-2 border border-slate-200 rounded-xl py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <Download className="w-4 h-4" /> Download CSV
          </button>
          <button
            onClick={() => handleExportAll('xlsx')}
            disabled={exporting}
            className="inline-flex items-center justify-center gap-2 bg-slate-900 text-white rounded-xl py-2.5 text-xs font-bold hover:bg-slate-800"
          >
            <Download className="w-4 h-4" /> Download Excel
          </button>
        </div>
      </div>

      <button
        onClick={logout}
        className="w-full inline-flex items-center justify-center gap-2 bg-rose-50 text-rose-600 font-semibold py-3 rounded-2xl hover:bg-rose-100 transition"
      >
        <LogOut className="w-4 h-4" /> Log Out
      </button>
    </div>
  );
}
