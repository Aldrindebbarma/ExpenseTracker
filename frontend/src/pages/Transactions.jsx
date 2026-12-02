import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Image as ImageIcon,
  Search,
  SlidersHorizontal,
  Star,
  X,
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import {
  CATEGORIES,
  PAYMENT_METHODS,
  formatCurrency,
  formatMonthLabel,
  getCategoryMeta,
  getCurrentMonth,
  shiftMonth,
} from '../utils/currency';
import { exportToCSV, exportToExcel } from '../utils/exportData';

const SUB_TABS = [
  { id: 'daily', label: 'Daily' },
  { id: 'calendar', label: 'Calendar' },
  { id: 'weekly', label: 'Weekly' },
  { id: 'monthly', label: 'Monthly' },
  { id: 'summary', label: 'Summary' },
];

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const toDateKey = (dateInput) => {
  const d = new Date(dateInput);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
};

export default function Transactions({ refreshKey, onEdit, onChanged }) {
  const { user } = useAuth();
  const [subTab, setSubTab] = useState('daily');
  const [month, setMonth] = useState(getCurrentMonth());
  const [transactions, setTransactions] = useState([]);
  const [accountsSummary, setAccountsSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [bookmarkedOnly, setBookmarkedOnly] = useState(false);

  const [filterOpen, setFilterOpen] = useState(false);
  const [selectedAccounts, setSelectedAccounts] = useState([]);
  const [selectedCategories, setSelectedCategories] = useState([]);
  const [selectedType, setSelectedType] = useState('all');

  const [selectedDay, setSelectedDay] = useState(null);

  const activeYear = month.slice(0, 4);

  const fetchTransactions = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {
        ...(subTab === 'monthly' ? { year: activeYear } : { month }),
        ...(search.trim() && { search: search.trim() }),
        ...(bookmarkedOnly && { bookmarked: 'true' }),
        ...(selectedType !== 'all' && { type: selectedType }),
        ...(selectedAccounts.length > 0 && {
          paymentMethods: selectedAccounts.join(','),
        }),
        ...(selectedCategories.length > 0 && {
          categories: selectedCategories.join(','),
        }),
      };

      const requests = [api.get('/transactions', { params })];
      if (subTab === 'summary') {
        requests.push(api.get('/analytics/accounts', { params: { month } }));
      }

      const [txRes, accRes] = await Promise.all(requests);
      setTransactions(txRes.data.transactions || []);
      if (accRes) setAccountsSummary(accRes.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load transactions');
    } finally {
      setLoading(false);
    }
  }, [
    subTab,
    month,
    activeYear,
    search,
    bookmarkedOnly,
    selectedType,
    selectedAccounts,
    selectedCategories,
  ]);

  useEffect(() => {
    const timer = setTimeout(fetchTransactions, 150);
    return () => clearTimeout(timer);
  }, [fetchTransactions, refreshKey]);

  useEffect(() => {
    setSelectedDay(null);
  }, [month, subTab]);

  const totals = useMemo(() => {
    return transactions.reduce(
      (acc, tx) => {
        if (tx.type === 'income') acc.income += tx.amount;
        else if (tx.type === 'expense') acc.expense += tx.amount;
        return acc;
      },
      { income: 0, expense: 0 }
    );
  }, [transactions]);

  const dailyGroups = useMemo(() => {
    const map = {};
    transactions.forEach((tx) => {
      const key = toDateKey(tx.date);
      if (!map[key]) {
        map[key] = {
          key,
          date: new Date(tx.date),
          income: 0,
          expense: 0,
          items: [],
        };
      }
      if (tx.type === 'income') map[key].income += tx.amount;
      if (tx.type === 'expense') map[key].expense += tx.amount;
      map[key].items.push(tx);
    });
    return Object.values(map).sort((a, b) => b.key.localeCompare(a.key));
  }, [transactions]);

  const weeklyGroups = useMemo(() => {
    const weeks = {};
    transactions.forEach((tx) => {
      const d = new Date(tx.date);
      const weekNum = Math.ceil(d.getDate() / 7);
      const key = `Week ${weekNum}`;
      if (!weeks[key]) {
        weeks[key] = { key, weekNum, income: 0, expense: 0, items: [] };
      }
      if (tx.type === 'income') weeks[key].income += tx.amount;
      if (tx.type === 'expense') weeks[key].expense += tx.amount;
      weeks[key].items.push(tx);
    });
    return Object.values(weeks).sort((a, b) => b.weekNum - a.weekNum);
  }, [transactions]);

  const monthlyOverview = useMemo(() => {
    const [y] = activeYear.split('-').map(Number);
    const months = Array.from({ length: 12 }, (_, idx) => {
      const mStr = `${y}-${String(idx + 1).padStart(2, '0')}`;
      const label = new Date(y, idx, 1).toLocaleDateString('en-US', { month: 'short' });
      return { month: mStr, label, income: 0, expense: 0, count: 0 };
    });
    transactions.forEach((tx) => {
      const idx = new Date(tx.date).getMonth();
      months[idx].count += 1;
      if (tx.type === 'income') months[idx].income += tx.amount;
      if (tx.type === 'expense') months[idx].expense += tx.amount;
    });
    return months;
  }, [transactions, activeYear]);

  const calendarCells = useMemo(() => {
    const [y, m] = month.split('-').map(Number);
    const firstDay = new Date(y, m - 1, 1).getDay();
    const daysInMonth = new Date(y, m, 0).getDate();
    const byDay = {};
    dailyGroups.forEach((g) => {
      byDay[g.key] = g;
    });

    const cells = [];
    for (let i = 0; i < firstDay; i += 1) cells.push(null);
    for (let day = 1; day <= daysInMonth; day += 1) {
      const key = `${month}-${String(day).padStart(2, '0')}`;
      cells.push({
        day,
        key,
        data: byDay[key] || null,
      });
    }
    return cells;
  }, [month, dailyGroups]);

  const handleToggleBookmark = async (e, id) => {
    e.stopPropagation();
    try {
      await api.patch(`/transactions/${id}/bookmark`);
      onChanged();
    } catch {
      setError('Could not update bookmark');
    }
  };

  const toggleItem = (list, setList, value) => {
    setList(list.includes(value) ? list.filter((i) => i !== value) : [...list, value]);
  };

  const activeFilterCount =
    selectedAccounts.length +
    selectedCategories.length +
    (selectedType !== 'all' ? 1 : 0);

  const cur = user?.currency || 'INR';
  const netTotal = totals.income - totals.expense;
  const totalFlow = totals.income + totals.expense;
  const incomePct = totalFlow > 0 ? Math.round((totals.income / totalFlow) * 100) : 0;
  const expensePct = totalFlow > 0 ? Math.round((totals.expense / totalFlow) * 100) : 0;

  const selectedDayItems = selectedDay
    ? dailyGroups.find((g) => g.key === selectedDay)?.items || []
    : [];

  const renderTransactionRow = (tx) => {
    const meta = getCategoryMeta(tx.category);
    const Icon = meta.icon;
    const isIncome = tx.type === 'income';
    const isTransfer = tx.type === 'transfer';

    return (
      <div
        key={tx._id}
        onClick={() => onEdit(tx)}
        className="py-3 px-1 flex items-center justify-between gap-3 cursor-pointer hover:bg-slate-50/80 rounded-xl transition"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`w-10 h-10 rounded-2xl ${meta.bg} text-white flex items-center justify-center shrink-0 shadow-sm`}
          >
            <Icon className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <p className="font-semibold text-sm text-slate-900 truncate">
                {tx.notes || tx.category}
              </p>
              {tx.photo && <ImageIcon className="w-3.5 h-3.5 text-indigo-500 shrink-0" />}
            </div>
            <p className="text-xs text-slate-400 truncate">
              {tx.category} •{' '}
              {isTransfer
                ? `${tx.paymentMethod} → ${tx.targetPaymentMethod}`
                : tx.paymentMethod}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <span
            className={`font-bold text-sm tabular-nums ${
              isIncome
                ? 'text-sky-600'
                : isTransfer
                  ? 'text-indigo-600'
                  : 'text-rose-500'
            }`}
          >
            {isIncome ? '+' : isTransfer ? '' : '-'}
            {formatCurrency(tx.amount, cur)}
          </span>
          <button
            type="button"
            onClick={(e) => handleToggleBookmark(e, tx._id)}
            aria-label="Bookmark transaction"
            className="p-1 text-slate-300 hover:text-amber-500 transition"
          >
            <Star
              className={`w-4 h-4 ${
                tx.bookmarked ? 'fill-amber-400 text-amber-400' : ''
              }`}
            />
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Modern Header Panel */}
      <div className="bg-slate-900 text-white rounded-3xl p-4 sm:p-5 shadow-lg space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            <button
              onClick={() =>
                setMonth((m) => shiftMonth(m, subTab === 'monthly' ? -12 : -1))
              }
              aria-label="Previous period"
              className="p-1.5 rounded-xl hover:bg-white/10 transition"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <h2 className="text-base sm:text-lg font-extrabold tracking-tight min-w-[110px] text-center">
              {subTab === 'monthly' ? activeYear : formatMonthLabel(month)}
            </h2>
            <button
              onClick={() =>
                setMonth((m) => shiftMonth(m, subTab === 'monthly' ? 12 : 1))
              }
              aria-label="Next period"
              className="p-1.5 rounded-xl hover:bg-white/10 transition"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setSearchOpen((s) => !s)}
              aria-label="Search"
              className={`p-2 rounded-xl transition ${
                searchOpen || search ? 'bg-indigo-600 text-white' : 'hover:bg-white/10 text-slate-300'
              }`}
            >
              <Search className="w-4 h-4" />
            </button>
            <button
              onClick={() => setBookmarkedOnly((b) => !b)}
              aria-label="Filter bookmarked"
              className={`p-2 rounded-xl transition ${
                bookmarkedOnly
                  ? 'bg-amber-500 text-white'
                  : 'hover:bg-white/10 text-slate-300'
              }`}
            >
              <Star className={`w-4 h-4 ${bookmarkedOnly ? 'fill-white' : ''}`} />
            </button>
            <button
              onClick={() => setFilterOpen(true)}
              aria-label="Reinforced filter"
              className={`relative p-2 rounded-xl transition ${
                activeFilterCount > 0
                  ? 'bg-indigo-600 text-white'
                  : 'hover:bg-white/10 text-slate-300'
              }`}
            >
              <SlidersHorizontal className="w-4 h-4" />
              {activeFilterCount > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-500 text-[10px] font-bold flex items-center justify-center">
                  {activeFilterCount}
                </span>
              )}
            </button>
            <button
              onClick={() => exportToCSV(transactions)}
              disabled={transactions.length === 0}
              title="Export CSV"
              className="hidden sm:inline-flex items-center gap-1 text-xs font-semibold bg-white/10 hover:bg-white/20 px-2.5 py-1.5 rounded-xl disabled:opacity-40"
            >
              <Download className="w-3.5 h-3.5" /> CSV
            </button>
            <button
              onClick={() => exportToExcel(transactions)}
              disabled={transactions.length === 0}
              title="Export Excel"
              className="hidden sm:inline-flex items-center gap-1 text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 px-2.5 py-1.5 rounded-xl disabled:opacity-40"
            >
              <Download className="w-3.5 h-3.5" /> XLSX
            </button>
          </div>
        </div>

        {searchOpen && (
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-2.5" />
            <input
              type="text"
              autoFocus
              placeholder="Search notes, category, account..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-slate-800 text-white placeholder:text-slate-400 rounded-xl pl-10 pr-8 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            {search && (
              <button
                onClick={() => setSearch('')}
                className="absolute right-2.5 top-2 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        )}

        {/* Sub-Tabs */}
        <div className="grid grid-cols-5 gap-1 bg-slate-800/80 p-1 rounded-2xl">
          {SUB_TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setSubTab(t.id)}
              className={`py-1.5 rounded-xl text-xs font-bold transition ${
                subTab === t.id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* 3-Column Income / Expenses / Total Bar */}
      <div className="bg-white rounded-2xl border border-slate-200/70 shadow-sm grid grid-cols-3 divide-x divide-slate-100 py-3 px-2 text-center">
        <div>
          <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wide">
            Income
          </p>
          <p className="text-sm sm:text-base font-extrabold text-sky-600 tabular-nums mt-0.5">
            {formatCurrency(totals.income, cur)}
          </p>
        </div>
        <div>
          <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wide">
            Expenses
          </p>
          <p className="text-sm sm:text-base font-extrabold text-rose-500 tabular-nums mt-0.5">
            {formatCurrency(totals.expense, cur)}
          </p>
        </div>
        <div>
          <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wide">
            Total
          </p>
          <p className="text-sm sm:text-base font-extrabold text-slate-900 tabular-nums mt-0.5">
            {formatCurrency(netTotal, cur)}
          </p>
        </div>
      </div>

      {error && (
        <div className="bg-rose-50 border border-rose-200 text-rose-700 rounded-2xl p-4 text-sm">
          {error}
        </div>
      )}

      {loading ? (
        <div className="bg-white rounded-3xl p-10 text-center text-sm text-slate-400 border border-slate-200/70">
          Loading ledger...
        </div>
      ) : subTab === 'calendar' ? (
        <div className="space-y-4">
          <div className="bg-white rounded-3xl border border-slate-200/70 shadow-sm p-3 sm:p-4">
            <div className="grid grid-cols-7 text-center text-[11px] font-bold text-slate-400 pb-2">
              {WEEKDAYS.map((d) => (
                <div key={d}>{d}</div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {calendarCells.map((cell, idx) => {
                if (!cell) {
                  return <div key={`empty-${idx}`} className="h-16 sm:h-20 rounded-xl bg-slate-50/40" />;
                }
                const isSelected = selectedDay === cell.key;
                const d = cell.data;
                return (
                  <button
                    key={cell.key}
                    onClick={() => setSelectedDay(isSelected ? null : cell.key)}
                    className={`h-16 sm:h-20 rounded-xl p-1.5 flex flex-col justify-between text-left border transition ${
                      isSelected
                        ? 'border-indigo-600 bg-indigo-50/70 ring-2 ring-indigo-600/20'
                        : 'border-slate-100 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between w-full">
                      <span
                        className={`text-xs font-bold ${
                          isSelected ? 'text-indigo-700' : 'text-slate-700'
                        }`}
                      >
                        {cell.day}
                      </span>
                      {d && (
                        <div className="flex gap-0.5">
                          {d.items.slice(0, 3).map((item) => (
                            <span
                              key={item._id}
                              className="w-1.5 h-1.5 rounded-full"
                              style={{ backgroundColor: getCategoryMeta(item.category).color }}
                            />
                          ))}
                        </div>
                      )}
                    </div>

                    {d && (
                      <div className="space-y-0.5 w-full overflow-hidden">
                        {d.income > 0 && (
                          <p className="text-[10px] font-bold text-sky-600 truncate tabular-nums">
                            +{Math.round(d.income)}
                          </p>
                        )}
                        {d.expense > 0 && (
                          <p className="text-[10px] font-bold text-rose-500 truncate tabular-nums">
                            -{Math.round(d.expense)}
                          </p>
                        )}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {selectedDay && (
            <div className="bg-white rounded-3xl border border-slate-200/70 shadow-sm p-4">
              <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100">
                <h3 className="text-sm font-bold text-slate-900">
                  Entries on {selectedDay}
                </h3>
                <button
                  onClick={() => setSelectedDay(null)}
                  className="text-xs font-semibold text-slate-400 hover:text-slate-700"
                >
                  Close
                </button>
              </div>
              {selectedDayItems.length === 0 ? (
                <p className="text-xs text-slate-400 py-4 text-center">
                  No transactions recorded on this day.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {selectedDayItems.map(renderTransactionRow)}
                </div>
              )}
            </div>
          )}
        </div>
      ) : subTab === 'weekly' ? (
        weeklyGroups.length === 0 ? (
          <div className="bg-white rounded-3xl p-10 text-center text-sm text-slate-400 border border-slate-200/70">
            No transactions for {formatMonthLabel(month)}.
          </div>
        ) : (
          <div className="space-y-3">
            {weeklyGroups.map((wk) => (
              <div
                key={wk.key}
                className="bg-white rounded-3xl p-4 shadow-sm border border-slate-200/70"
              >
                <div className="flex items-center justify-between pb-2.5 mb-2 border-b border-slate-100">
                  <span className="text-sm font-extrabold text-slate-800">{wk.key}</span>
                  <div className="flex items-center gap-3 text-xs font-bold tabular-nums">
                    <span className="text-sky-600">+{formatCurrency(wk.income, cur)}</span>
                    <span className="text-rose-500">-{formatCurrency(wk.expense, cur)}</span>
                  </div>
                </div>
                <div className="divide-y divide-slate-100">
                  {wk.items.map(renderTransactionRow)}
                </div>
              </div>
            ))}
          </div>
        )
      ) : subTab === 'monthly' ? (
        <div className="bg-white rounded-3xl border border-slate-200/70 shadow-sm divide-y divide-slate-100 overflow-hidden">
          {monthlyOverview.map((m) => (
            <button
              key={m.month}
              onClick={() => {
                setMonth(m.month);
                setSubTab('daily');
              }}
              className="w-full px-5 py-3.5 flex items-center justify-between hover:bg-slate-50 transition text-left"
            >
              <div>
                <p className="text-sm font-bold text-slate-900">{m.label}</p>
                <p className="text-xs text-slate-400">{m.count} entries</p>
              </div>
              <div className="flex items-center gap-4 text-xs sm:text-sm font-bold tabular-nums">
                <span className="text-sky-600">{formatCurrency(m.income, cur)}</span>
                <span className="text-rose-500">{formatCurrency(m.expense, cur)}</span>
                <span className="text-slate-900 min-w-[75px] text-right">
                  {formatCurrency(m.income - m.expense, cur)}
                </span>
              </div>
            </button>
          ))}
        </div>
      ) : subTab === 'summary' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-white rounded-3xl p-5 border border-slate-200/70 shadow-sm space-y-3">
            <h3 className="font-bold text-slate-900">Period Snapshot</h3>
            <div className="flex justify-between text-sm">
              <span className="text-slate-500">Total Entries</span>
              <span className="font-bold text-slate-900">{transactions.length}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-slate-500">Bookmarked</span>
              <span className="font-bold text-amber-600">
                {transactions.filter((t) => t.bookmarked).length}
              </span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-slate-500">Net Cashflow</span>
              <span className="font-bold text-indigo-600">{formatCurrency(netTotal, cur)}</span>
            </div>
          </div>

          <div className="bg-white rounded-3xl p-5 border border-slate-200/70 shadow-sm space-y-2.5">
            <h3 className="font-bold text-slate-900">Account Balances</h3>
            {(accountsSummary?.accounts || []).map((acc) => (
              <div key={acc.name} className="flex items-center justify-between text-sm">
                <span className="text-slate-600 font-medium">{acc.name}</span>
                <span
                  className={`font-bold tabular-nums ${
                    acc.balance >= 0 ? 'text-slate-900' : 'text-rose-500'
                  }`}
                >
                  {formatCurrency(acc.balance, cur)}
                </span>
              </div>
            ))}
          </div>
        </div>
      ) : dailyGroups.length === 0 ? (
        <div className="bg-white rounded-3xl p-10 text-center text-sm text-slate-400 border border-slate-200/70">
          No transactions match your filters for {formatMonthLabel(month)}.
        </div>
      ) : (
        <div className="space-y-3">
          {dailyGroups.map((group) => {
            const dayNum = String(group.date.getDate()).padStart(2, '0');
            const weekday = group.date.toLocaleDateString('en-US', { weekday: 'short' });
            const ym = `${group.date.getFullYear()}/${String(
              group.date.getMonth() + 1
            ).padStart(2, '0')}`;
            return (
              <div
                key={group.key}
                className="bg-white rounded-3xl p-4 shadow-sm border border-slate-200/70"
              >
                <div className="flex items-center justify-between pb-2.5 mb-1 border-b border-slate-100">
                  <div className="flex items-center gap-2.5">
                    <span className="text-xl font-extrabold text-slate-900 tabular-nums">
                      {dayNum}
                    </span>
                    <div className="leading-tight">
                      <p className="text-[11px] font-semibold text-slate-400">{ym}</p>
                      <span className="inline-block text-[10px] font-bold bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded">
                        {weekday}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-4 text-xs font-bold tabular-nums">
                    <span className="text-sky-600">{formatCurrency(group.income, cur)}</span>
                    <span className="text-rose-500">{formatCurrency(group.expense, cur)}</span>
                  </div>
                </div>
                <div className="divide-y divide-slate-100">
                  {group.items.map(renderTransactionRow)}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Reinforced Multi-Filter Modal */}
      {filterOpen && (
        <div className="fixed inset-0 bg-slate-950/50 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl p-6 shadow-2xl space-y-5 max-h-[88vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-slate-900">Reinforced Filter</h3>
              <button
                onClick={() => setFilterOpen(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Income / Expense Split Rings */}
            <div className="grid grid-cols-3 gap-3 bg-slate-50 rounded-2xl p-4 items-center text-center">
              <div>
                <div className="w-14 h-14 mx-auto rounded-full border-4 border-sky-500 flex items-center justify-center text-xs font-extrabold text-slate-900">
                  {incomePct}%
                </div>
                <p className="text-[11px] font-semibold text-slate-500 mt-1.5">Income</p>
              </div>
              <div>
                <div className="w-14 h-14 mx-auto rounded-full border-4 border-rose-500 flex items-center justify-center text-xs font-extrabold text-slate-900">
                  {expensePct}%
                </div>
                <p className="text-[11px] font-semibold text-slate-500 mt-1.5">Expenses</p>
              </div>
              <div>
                <p className="text-[11px] font-semibold text-slate-400">Net Total</p>
                <p className="text-sm font-extrabold text-slate-900 mt-1 tabular-nums">
                  {formatCurrency(netTotal, cur)}
                </p>
              </div>
            </div>

            <div>
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                Entry Type
              </p>
              <div className="grid grid-cols-4 gap-1.5">
                {['all', 'expense', 'income', 'transfer'].map((t) => (
                  <button
                    key={t}
                    onClick={() => setSelectedType(t)}
                    className={`py-2 rounded-xl text-xs font-bold capitalize transition ${
                      selectedType === t
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                Accounts
              </p>
              <div className="flex flex-wrap gap-2">
                {PAYMENT_METHODS.map((acc) => {
                  const active = selectedAccounts.includes(acc);
                  return (
                    <button
                      key={acc}
                      onClick={() => toggleItem(selectedAccounts, setSelectedAccounts, acc)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                        active
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-600 border-slate-200'
                      }`}
                    >
                      {acc}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                Categories
              </p>
              <div className="flex flex-wrap gap-2">
                {CATEGORIES.map((cat) => {
                  const active = selectedCategories.includes(cat);
                  return (
                    <button
                      key={cat}
                      onClick={() =>
                        toggleItem(selectedCategories, setSelectedCategories, cat)
                      }
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                        active
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-white text-slate-600 border-slate-200'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                onClick={() => {
                  setSelectedAccounts([]);
                  setSelectedCategories([]);
                  setSelectedType('all');
                }}
                className="flex-1 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50"
              >
                Reset
              </button>
              <button
                onClick={() => setFilterOpen(false)}
                className="flex-1 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold"
              >
                Apply Filter
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
