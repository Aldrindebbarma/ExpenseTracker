import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts';
import { AlertTriangle, ChevronLeft, ChevronRight, Trash2 } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import {
  CATEGORIES,
  formatCurrency,
  formatMonthLabel,
  getCurrentMonth,
  shiftMonth,
} from '../utils/currency';

const COLORS = [
  '#4F46E5',
  '#F43F5E',
  '#0EA5E9',
  '#F59E0B',
  '#10B981',
  '#8B5CF6',
  '#EC4899',
  '#14B8A6',
];

export default function Stats({ refreshKey }) {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get('tab') === 'budgets' ? 'budgets' : 'stats';

  const [tab, setTab] = useState(initialTab);
  const [month, setMonth] = useState(getCurrentMonth());
  const [chartType, setChartType] = useState('expense'); // 'expense' | 'income'
  const [summary, setSummary] = useState(null);
  const [budgets, setBudgets] = useState([]);
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [limit, setLimit] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [sumRes, budRes] = await Promise.all([
        api.get('/analytics/summary', { params: { month } }),
        api.get('/budgets', { params: { month } }),
      ]);
      setSummary(sumRes.data);
      setBudgets(budRes.data.budgets || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load stats');
    } finally {
      setLoading(false);
    }
  }, [month]);

  useEffect(() => {
    loadAll();
  }, [loadAll, refreshKey]);

  const handleSetTab = (nextTab) => {
    setTab(nextTab);
    setSearchParams(nextTab === 'budgets' ? { tab: 'budgets' } : {});
  };

  const handleSaveBudget = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api.post('/budgets', { category, limit: Number(limit), month });
      setLimit('');
      loadAll();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not save budget');
    }
  };

  const handleDeleteBudget = async (id) => {
    try {
      await api.delete(`/budgets/${id}`);
      loadAll();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not delete budget');
    }
  };

  const cur = user?.currency || 'INR';
  const breakdown =
    chartType === 'income'
      ? summary?.incomeBreakdown || []
      : summary?.categoryBreakdown || [];
  const breakdownTotal = breakdown.reduce((acc, i) => acc + i.value, 0);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-slate-900 text-white rounded-3xl p-4 sm:p-5 shadow-lg space-y-4">
        <div className="flex items-center justify-between">
          <div className="grid grid-cols-2 gap-1 bg-slate-800 p-1 rounded-2xl w-48">
            {['stats', 'budgets'].map((t) => (
              <button
                key={t}
                onClick={() => handleSetTab(t)}
                className={`py-1.5 rounded-xl text-xs font-bold capitalize transition ${
                  tab === t ? 'bg-white text-slate-900' : 'text-slate-300 hover:text-white'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1">
            <button
              onClick={() => setMonth((m) => shiftMonth(m, -1))}
              className="p-1.5 rounded-xl hover:bg-white/10"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-sm font-bold min-w-[92px] text-center">
              {formatMonthLabel(month)}
            </span>
            <button
              onClick={() => setMonth((m) => shiftMonth(m, 1))}
              className="p-1.5 rounded-xl hover:bg-white/10"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => {
              handleSetTab('stats');
              setChartType('income');
            }}
            className={`rounded-2xl px-4 py-2.5 text-left transition ${
              tab === 'stats' && chartType === 'income'
                ? 'bg-sky-600/25 ring-1 ring-sky-400'
                : 'bg-white/5 hover:bg-white/10'
            }`}
          >
            <p className="text-[11px] text-slate-300 font-semibold">Income</p>
            <p className="text-base font-extrabold text-sky-400 tabular-nums">
              {formatCurrency(summary?.monthlyIncome || 0, cur)}
            </p>
          </button>
          <button
            onClick={() => {
              handleSetTab('stats');
              setChartType('expense');
            }}
            className={`rounded-2xl px-4 py-2.5 text-left transition ${
              tab === 'stats' && chartType === 'expense'
                ? 'bg-rose-500/25 ring-1 ring-rose-400'
                : 'bg-white/5 hover:bg-white/10'
            }`}
          >
            <p className="text-[11px] text-slate-300 font-semibold">Expenses</p>
            <p className="text-base font-extrabold text-rose-400 tabular-nums">
              {formatCurrency(summary?.monthlyExpenses || 0, cur)}
            </p>
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-rose-50 border border-rose-200 text-rose-700 rounded-2xl p-4 text-sm">
          {error}
        </div>
      )}

      {tab === 'stats' ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Pie / Donut + Percentage Pill List */}
          <div className="bg-white rounded-3xl p-5 shadow-sm border border-slate-200/70 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-900">
                {chartType === 'income' ? 'Income Breakdown' : 'Expense Breakdown'}
              </h3>
              <span className="text-xs font-bold text-indigo-600 bg-indigo-50 px-2.5 py-1 rounded-full">
                Savings: {summary?.savingsRate ?? 0}%
              </span>
            </div>

            {loading ? (
              <p className="text-sm text-slate-400 py-14 text-center">Loading chart...</p>
            ) : breakdown.length === 0 ? (
              <p className="text-sm text-slate-400 py-14 text-center">
                No {chartType} data for {formatMonthLabel(month)}.
              </p>
            ) : (
              <>
                <div className="h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={breakdown}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={52}
                        outerRadius={84}
                        paddingAngle={3}
                      >
                        {breakdown.map((entry, idx) => (
                          <Cell key={entry.name} fill={COLORS[idx % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(val) => formatCurrency(val, cur)} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>

                <div className="divide-y divide-slate-100">
                  {breakdown.map((item, idx) => {
                    const pct = breakdownTotal
                      ? Math.round((item.value / breakdownTotal) * 100)
                      : 0;
                    const color = COLORS[idx % COLORS.length];
                    return (
                      <div
                        key={item.name}
                        className="py-2.5 flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="text-[11px] font-extrabold text-white px-2 py-0.5 rounded-md min-w-[42px] text-center shrink-0 tabular-nums"
                            style={{ backgroundColor: color }}
                          >
                            {pct}%
                          </span>
                          <span className="text-sm font-semibold text-slate-700 truncate">
                            {item.name}
                          </span>
                        </div>
                        <span className="text-sm font-bold text-slate-900 tabular-nums shrink-0">
                          {formatCurrency(item.value, cur)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>

          {/* 6-Month Bar Chart */}
          <div className="bg-white rounded-3xl p-5 shadow-sm border border-slate-200/70">
            <h3 className="font-bold text-slate-900 mb-4">6-Month Income vs Expenses</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={summary?.monthlyTrend || []}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="label" fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis fontSize={12} tickLine={false} axisLine={false} />
                  <Tooltip formatter={(val) => formatCurrency(val, cur)} />
                  <Bar dataKey="income" name="Income" fill="#0EA5E9" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="expense" name="Expense" fill="#F43F5E" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <form
            onSubmit={handleSaveBudget}
            className="bg-white rounded-3xl p-5 shadow-sm border border-slate-200/70 grid grid-cols-1 sm:grid-cols-3 gap-3"
          >
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="border border-slate-200 rounded-xl px-3 py-2.5 text-sm bg-white"
            >
              {CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            <input
              type="number"
              required
              min="1"
              placeholder={`Monthly Limit (${cur})`}
              value={limit}
              onChange={(e) => setLimit(e.target.value)}
              className="border border-slate-200 rounded-xl px-3 py-2.5 text-sm"
            />
            <button className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl py-2.5 text-sm transition">
              Set Budget
            </button>
          </form>

          {budgets.length === 0 ? (
            <div className="bg-white rounded-3xl p-10 text-center text-sm text-slate-400 border border-slate-200/70">
              No budgets set for {formatMonthLabel(month)}.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {budgets.map((b) => {
                const barColor =
                  b.status === 'exceeded'
                    ? 'bg-rose-500'
                    : b.status === 'warning'
                      ? 'bg-amber-500'
                      : 'bg-indigo-600';
                return (
                  <div
                    key={b._id}
                    className="bg-white rounded-3xl p-5 shadow-sm border border-slate-200/70"
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <h3 className="font-bold text-slate-900">{b.category}</h3>
                        {b.status !== 'ok' && (
                          <AlertTriangle
                            className={`w-4 h-4 ${
                              b.status === 'exceeded' ? 'text-rose-500' : 'text-amber-500'
                            }`}
                          />
                        )}
                      </div>
                      <button
                        onClick={() => handleDeleteBudget(b._id)}
                        aria-label="Delete budget"
                        className="text-slate-400 hover:text-rose-500"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex justify-between text-xs text-slate-500 mb-2 tabular-nums">
                      <span>Spent: {formatCurrency(b.spent, cur)}</span>
                      <span>Limit: {formatCurrency(b.limit, cur)}</span>
                    </div>

                    <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full ${barColor} transition-all`}
                        style={{ width: `${Math.min(b.percentage, 100)}%` }}
                      />
                    </div>

                    <p
                      className={`text-xs font-semibold mt-2 ${
                        b.status === 'exceeded'
                          ? 'text-rose-600'
                          : b.status === 'warning'
                            ? 'text-amber-600'
                            : 'text-slate-500'
                      }`}
                    >
                      {b.status === 'exceeded'
                        ? `Budget exceeded (${b.percentage}%)`
                        : b.status === 'warning'
                          ? `Nearing limit (${b.percentage}%)`
                          : `${b.percentage}% used • ${formatCurrency(b.remaining, cur)} left`}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
