import { useCallback, useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { ArrowLeftRight, ChevronLeft, ChevronRight, CreditCard, Landmark, Smartphone, Vault, Wallet } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { formatCurrency, formatMonthLabel, getCurrentMonth, shiftMonth } from '../utils/currency';

const ACCOUNT_ICONS = {
  Cash: Wallet,
  UPI: Smartphone,
  Card: CreditCard,
  'Bank Transfer': Landmark,
  Savings: Vault,
};

export default function Accounts({ refreshKey, onOpenTransfer }) {
  const { user } = useAuth();
  const [month, setMonth] = useState(getCurrentMonth());
  const [data, setData] = useState(null);
  const [selectedName, setSelectedName] = useState('UPI');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAccounts = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/analytics/accounts', { params: { month } });
      setData(res.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load accounts');
    } finally {
      setLoading(false);
    }
  }, [month]);

  useEffect(() => {
    loadAccounts();
  }, [loadAccounts, refreshKey]);

  const cur = user?.currency || 'INR';
  const accounts = data?.accounts || [];
  const activeAccount =
    accounts.find((a) => a.name === selectedName) || accounts[0] || null;
  const totalAccountExpenses =
    activeAccount?.categoryBreakdown?.reduce((sum, c) => sum + c.value, 0) || 0;

  return (
    <div className="space-y-5">
      {/* Header & Assets / Liabilities / Net Worth */}
      <div className="bg-slate-900 text-white rounded-3xl p-5 shadow-lg space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-extrabold">Accounts</h2>
            <div className="flex items-center gap-1 bg-white/10 rounded-xl px-1.5 py-1">
              <button
                onClick={() => setMonth((m) => shiftMonth(m, -1))}
                className="p-0.5 hover:bg-white/10 rounded"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-xs font-bold px-1">{formatMonthLabel(month)}</span>
              <button
                onClick={() => setMonth((m) => shiftMonth(m, 1))}
                className="p-0.5 hover:bg-white/10 rounded"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <button
            onClick={onOpenTransfer}
            className="inline-flex items-center gap-1.5 text-xs font-bold bg-indigo-600 hover:bg-indigo-500 px-3 py-2 rounded-xl transition"
          >
            <ArrowLeftRight className="w-3.5 h-3.5" /> Transfer
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2 pt-1 text-center">
          <div className="bg-white/5 rounded-2xl p-3">
            <p className="text-[11px] text-slate-400 font-semibold">Assets</p>
            <p className="text-sm sm:text-base font-extrabold text-sky-400 tabular-nums mt-0.5">
              {formatCurrency(data?.assets || 0, cur)}
            </p>
          </div>
          <div className="bg-white/5 rounded-2xl p-3">
            <p className="text-[11px] text-slate-400 font-semibold">Liabilities</p>
            <p className="text-sm sm:text-base font-extrabold text-rose-400 tabular-nums mt-0.5">
              {formatCurrency(data?.liabilities || 0, cur)}
            </p>
          </div>
          <div className="bg-white/5 rounded-2xl p-3">
            <p className="text-[11px] text-slate-400 font-semibold">Net Total</p>
            <p className="text-sm sm:text-base font-extrabold text-white tabular-nums mt-0.5">
              {formatCurrency(data?.netWorth || 0, cur)}
            </p>
          </div>
        </div>
      </div>

      {error && (
        <div className="bg-rose-50 border border-rose-200 text-rose-700 rounded-2xl p-4 text-sm">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
        {/* Accounts List */}
        <div className="lg:col-span-2 bg-white rounded-3xl border border-slate-200/70 shadow-sm divide-y divide-slate-100 overflow-hidden h-fit">
          {loading && accounts.length === 0 ? (
            <p className="p-8 text-center text-sm text-slate-400">Loading accounts...</p>
          ) : (
            accounts.map((acc) => {
              const Icon = ACCOUNT_ICONS[acc.name] || Wallet;
              const isSelected = activeAccount?.name === acc.name;
              return (
                <button
                  key={acc.name}
                  onClick={() => setSelectedName(acc.name)}
                  className={`w-full px-4 py-3.5 flex items-center justify-between text-left transition ${
                    isSelected ? 'bg-indigo-50/70' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                        isSelected
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-slate-900">{acc.name}</p>
                      <p className="text-[11px] text-slate-400 tabular-nums">
                        In {formatCurrency(acc.inflow, cur)} • Out{' '}
                        {formatCurrency(acc.outflow, cur)}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`text-sm font-extrabold tabular-nums ${
                      acc.balance >= 0 ? 'text-slate-900' : 'text-rose-500'
                    }`}
                  >
                    {formatCurrency(acc.balance, cur)}
                  </span>
                </button>
              );
            })
          )}
        </div>

        {/* Selected Account Asset Graph + Category Breakdown */}
        <div className="lg:col-span-3 space-y-4">
          {activeAccount && (
            <>
              <div className="bg-white rounded-3xl p-5 border border-slate-200/70 shadow-sm">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h3 className="font-extrabold text-slate-900">
                      {activeAccount.name} Trend
                    </h3>
                    <p className="text-xs text-slate-400">6-month balance trajectory</p>
                  </div>
                  <span
                    className={`text-base font-extrabold tabular-nums ${
                      activeAccount.balance >= 0 ? 'text-indigo-600' : 'text-rose-500'
                    }`}
                  >
                    {formatCurrency(activeAccount.balance, cur)}
                  </span>
                </div>

                <div className="h-52">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={activeAccount.trend}>
                      <defs>
                        <linearGradient id="acctGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#4F46E5" stopOpacity={0.28} />
                          <stop offset="95%" stopColor="#4F46E5" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                      <XAxis dataKey="label" fontSize={12} tickLine={false} axisLine={false} />
                      <YAxis fontSize={12} tickLine={false} axisLine={false} />
                      <Tooltip formatter={(val) => formatCurrency(val, cur)} />
                      <Area
                        type="monotone"
                        dataKey="balance"
                        stroke="#4F46E5"
                        strokeWidth={2.5}
                        fill="url(#acctGrad)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="bg-white rounded-3xl p-5 border border-slate-200/70 shadow-sm">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-bold text-slate-900">
                    {formatMonthLabel(month)} Expenses ({activeAccount.name})
                  </h3>
                  <span className="text-sm font-bold text-rose-500 tabular-nums">
                    {formatCurrency(activeAccount.monthlyExpense, cur)}
                  </span>
                </div>

                {activeAccount.categoryBreakdown.length === 0 ? (
                  <p className="text-xs text-slate-400 py-4 text-center">
                    No expenses on {activeAccount.name} for {formatMonthLabel(month)}.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {activeAccount.categoryBreakdown.map((c) => {
                      const pct = totalAccountExpenses
                        ? Math.round((c.value / totalAccountExpenses) * 100)
                        : 0;
                      return (
                        <div
                          key={c.name}
                          className="py-2.5 flex items-center justify-between text-sm"
                        >
                          <div className="flex items-center gap-2.5">
                            <span className="text-[11px] font-bold bg-rose-500 text-white px-2 py-0.5 rounded-md min-w-[40px] text-center tabular-nums">
                              {pct}%
                            </span>
                            <span className="font-semibold text-slate-700">{c.name}</span>
                          </div>
                          <span className="font-bold text-slate-900 tabular-nums">
                            {formatCurrency(c.value, cur)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
