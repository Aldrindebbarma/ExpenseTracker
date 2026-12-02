import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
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
} from '../constants/finance';

const SUB_TABS = ['daily', 'calendar', 'weekly', 'monthly'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const toDateKey = (dateInput) => {
  const d = new Date(dateInput);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
};

export default function TransactionsScreen({ refreshKey, onEdit, onChanged }) {
  const { user } = useAuth();
  const [subTab, setSubTab] = useState('daily');
  const [month, setMonth] = useState(getCurrentMonth());
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [bookmarkedOnly, setBookmarkedOnly] = useState(false);

  const [filterVisible, setFilterVisible] = useState(false);
  const [selectedAccounts, setSelectedAccounts] = useState([]);
  const [selectedCategories, setSelectedCategories] = useState([]);
  const [selectedType, setSelectedType] = useState('all');

  const [selectedDay, setSelectedDay] = useState(null);

  const activeYear = month.slice(0, 4);

  const fetchTransactions = useCallback(async () => {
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
      const { data } = await api.get('/transactions', { params });
      setTransactions(data.transactions || []);
    } catch {
      // Handled silently on refresh
    } finally {
      setLoading(false);
      setRefreshing(false);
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

  const totals = useMemo(
    () =>
      transactions.reduce(
        (acc, tx) => {
          if (tx.type === 'income') acc.income += tx.amount;
          else if (tx.type === 'expense') acc.expense += tx.amount;
          return acc;
        },
        { income: 0, expense: 0 }
      ),
    [transactions]
  );

  const dailyGroups = useMemo(() => {
    const map = {};
    transactions.forEach((tx) => {
      const key = toDateKey(tx.date);
      if (!map[key]) {
        map[key] = { key, date: new Date(tx.date), income: 0, expense: 0, items: [] };
      }
      if (tx.type === 'income') map[key].income += tx.amount;
      if (tx.type === 'expense') map[key].expense += tx.amount;
      map[key].items.push(tx);
    });
    return Object.values(map).sort((a, b) => b.key.localeCompare(a.key));
  }, [transactions]);

  const weeklyGroups = useMemo(() => {
    const map = {};
    transactions.forEach((tx) => {
      const weekNum = Math.ceil(new Date(tx.date).getDate() / 7);
      const key = `Week ${weekNum}`;
      if (!map[key]) map[key] = { key, weekNum, income: 0, expense: 0, items: [] };
      if (tx.type === 'income') map[key].income += tx.amount;
      if (tx.type === 'expense') map[key].expense += tx.amount;
      map[key].items.push(tx);
    });
    return Object.values(map).sort((a, b) => b.weekNum - a.weekNum);
  }, [transactions]);

  const monthlyOverview = useMemo(() => {
    const y = Number(activeYear);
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
    const byDay = Object.fromEntries(dailyGroups.map((g) => [g.key, g]));
    const cells = [];
    for (let i = 0; i < firstDay; i += 1) cells.push(null);
    for (let day = 1; day <= daysInMonth; day += 1) {
      const key = `${month}-${String(day).padStart(2, '0')}`;
      cells.push({ day, key, data: byDay[key] || null });
    }
    return cells;
  }, [month, dailyGroups]);

  const handleToggleBookmark = async (id) => {
    try {
      await api.patch(`/transactions/${id}/bookmark`);
      onChanged();
    } catch {
      // Ignore transient error
    }
  };

  const toggleSelection = (list, setList, value) => {
    setList(list.includes(value) ? list.filter((i) => i !== value) : [...list, value]);
  };

  const cur = user?.currency || 'INR';
  const netTotal = totals.income - totals.expense;
  const activeFilters =
    selectedAccounts.length +
    selectedCategories.length +
    (selectedType !== 'all' ? 1 : 0);

  const selectedDayItems = selectedDay
    ? dailyGroups.find((g) => g.key === selectedDay)?.items || []
    : [];

  const renderTxRow = (tx) => {
    const meta = getCategoryMeta(tx.category);
    const isIncome = tx.type === 'income';
    const isTransfer = tx.type === 'transfer';
    return (
      <TouchableOpacity
        key={tx._id}
        onPress={() => onEdit(tx)}
        style={styles.txRow}
      >
        <View style={[styles.txIcon, { backgroundColor: meta.color }]}>
          <Ionicons name={meta.icon} size={17} color="#FFFFFF" />
        </View>
        <View style={styles.txInfo}>
          <Text style={styles.txTitle} numberOfLines={1}>
            {tx.notes || tx.category}
          </Text>
          <Text style={styles.txMeta} numberOfLines={1}>
            {tx.category} •{' '}
            {isTransfer
              ? `${tx.paymentMethod} → ${tx.targetPaymentMethod}`
              : tx.paymentMethod}
          </Text>
        </View>
        <Text
          style={[
            styles.txAmount,
            { color: isIncome ? '#0284C7' : isTransfer ? '#4F46E5' : '#F43F5E' },
          ]}
        >
          {isIncome ? '+' : isTransfer ? '' : '-'}
          {formatCurrency(tx.amount, cur)}
        </Text>
        <TouchableOpacity
          onPress={() => handleToggleBookmark(tx._id)}
          style={styles.starBtn}
        >
          <Ionicons
            name={tx.bookmarked ? 'star' : 'star-outline'}
            size={17}
            color={tx.bookmarked ? '#F59E0B' : '#CBD5E1'}
          />
        </TouchableOpacity>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              fetchTransactions();
            }}
            tintColor="#4F46E5"
          />
        }
      >
        {/* Header Card */}
        <View style={styles.headerCard}>
          <View style={styles.headerTop}>
            <View style={styles.monthNav}>
              <TouchableOpacity
                onPress={() =>
                  setMonth((m) => shiftMonth(m, subTab === 'monthly' ? -12 : -1))
                }
                style={styles.navIconBtn}
              >
                <Ionicons name="chevron-back" size={18} color="#FFFFFF" />
              </TouchableOpacity>
              <Text style={styles.monthLabel}>
                {subTab === 'monthly' ? activeYear : formatMonthLabel(month)}
              </Text>
              <TouchableOpacity
                onPress={() =>
                  setMonth((m) => shiftMonth(m, subTab === 'monthly' ? 12 : 1))
                }
                style={styles.navIconBtn}
              >
                <Ionicons name="chevron-forward" size={18} color="#FFFFFF" />
              </TouchableOpacity>
            </View>

            <View style={styles.headerTools}>
              <TouchableOpacity
                onPress={() => setSearchOpen((s) => !s)}
                style={[styles.toolBtn, (searchOpen || !!search) && styles.toolBtnActive]}
              >
                <Ionicons name="search" size={17} color="#FFFFFF" />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setBookmarkedOnly((b) => !b)}
                style={[styles.toolBtn, bookmarkedOnly && styles.toolBtnAmber]}
              >
                <Ionicons
                  name={bookmarkedOnly ? 'star' : 'star-outline'}
                  size={17}
                  color="#FFFFFF"
                />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setFilterVisible(true)}
                style={[styles.toolBtn, activeFilters > 0 && styles.toolBtnActive]}
              >
                <Ionicons name="options-outline" size={17} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
          </View>

          {searchOpen && (
            <View style={styles.searchBar}>
              <Ionicons name="search" size={16} color="#94A3B8" />
              <TextInput
                placeholder="Search notes, category, account..."
                placeholderTextColor="#94A3B8"
                value={search}
                onChangeText={setSearch}
                style={styles.searchInput}
              />
              {!!search && (
                <TouchableOpacity onPress={() => setSearch('')}>
                  <Ionicons name="close-circle" size={16} color="#94A3B8" />
                </TouchableOpacity>
              )}
            </View>
          )}

          <View style={styles.subTabs}>
            {SUB_TABS.map((t) => (
              <TouchableOpacity
                key={t}
                onPress={() => setSubTab(t)}
                style={[styles.subTabBtn, subTab === t && styles.subTabActive]}
              >
                <Text style={[styles.subTabText, subTab === t && styles.subTabTextActive]}>
                  {t.charAt(0).toUpperCase() + t.slice(1)}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Income / Expenses / Total Strip */}
        <View style={styles.summaryStrip}>
          <View style={styles.summaryCol}>
            <Text style={styles.summaryLabel}>Income</Text>
            <Text style={[styles.summaryVal, { color: '#0284C7' }]}>
              {formatCurrency(totals.income, cur)}
            </Text>
          </View>
          <View style={[styles.summaryCol, styles.summaryBorder]}>
            <Text style={styles.summaryLabel}>Expenses</Text>
            <Text style={[styles.summaryVal, { color: '#F43F5E' }]}>
              {formatCurrency(totals.expense, cur)}
            </Text>
          </View>
          <View style={styles.summaryCol}>
            <Text style={styles.summaryLabel}>Total</Text>
            <Text style={[styles.summaryVal, { color: '#0F172A' }]}>
              {formatCurrency(netTotal, cur)}
            </Text>
          </View>
        </View>

        {loading ? (
          <ActivityIndicator size="large" color="#4F46E5" style={{ marginTop: 32 }} />
        ) : subTab === 'calendar' ? (
          <View style={styles.calendarWrap}>
            <View style={styles.calendarCard}>
              <View style={styles.weekHeader}>
                {WEEKDAYS.map((w) => (
                  <Text key={w} style={styles.weekdayText}>
                    {w}
                  </Text>
                ))}
              </View>
              <View style={styles.grid}>
                {calendarCells.map((cell, idx) => {
                  if (!cell) {
                    return <View key={`empty-${idx}`} style={styles.dayCellEmpty} />;
                  }
                  const selected = selectedDay === cell.key;
                  const d = cell.data;
                  return (
                    <TouchableOpacity
                      key={cell.key}
                      onPress={() => setSelectedDay(selected ? null : cell.key)}
                      style={[styles.dayCell, selected && styles.dayCellSelected]}
                    >
                      <Text style={[styles.dayNum, selected && styles.dayNumSelected]}>
                        {cell.day}
                      </Text>
                      {d && (
                        <View style={styles.dayAmounts}>
                          {d.income > 0 && (
                            <Text style={styles.calInc} numberOfLines={1}>
                              +{Math.round(d.income)}
                            </Text>
                          )}
                          {d.expense > 0 && (
                            <Text style={styles.calExp} numberOfLines={1}>
                              -{Math.round(d.expense)}
                            </Text>
                          )}
                        </View>
                      )}
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {selectedDay && (
              <View style={styles.groupCard}>
                <View style={styles.groupHeader}>
                  <Text style={styles.groupTitle}>Entries on {selectedDay}</Text>
                  <TouchableOpacity onPress={() => setSelectedDay(null)}>
                    <Text style={styles.closeDayText}>Close</Text>
                  </TouchableOpacity>
                </View>
                {selectedDayItems.length === 0 ? (
                  <Text style={styles.emptyText}>No entries on this day.</Text>
                ) : (
                  selectedDayItems.map(renderTxRow)
                )}
              </View>
            )}
          </View>
        ) : subTab === 'weekly' ? (
          weeklyGroups.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>No entries for {formatMonthLabel(month)}.</Text>
            </View>
          ) : (
            weeklyGroups.map((wk) => (
              <View key={wk.key} style={styles.groupCard}>
                <View style={styles.groupHeader}>
                  <Text style={styles.groupTitle}>{wk.key}</Text>
                  <View style={styles.groupTotals}>
                    <Text style={styles.grpInc}>+{formatCurrency(wk.income, cur)}</Text>
                    <Text style={styles.grpExp}>-{formatCurrency(wk.expense, cur)}</Text>
                  </View>
                </View>
                {wk.items.map(renderTxRow)}
              </View>
            ))
          )
        ) : subTab === 'monthly' ? (
          <View style={styles.groupCard}>
            {monthlyOverview.map((m) => (
              <TouchableOpacity
                key={m.month}
                onPress={() => {
                  setMonth(m.month);
                  setSubTab('daily');
                }}
                style={styles.monthRow}
              >
                <View>
                  <Text style={styles.groupTitle}>{m.label}</Text>
                  <Text style={styles.txMeta}>{m.count} entries</Text>
                </View>
                <View style={styles.groupTotals}>
                  <Text style={styles.grpInc}>{formatCurrency(m.income, cur)}</Text>
                  <Text style={styles.grpExp}>{formatCurrency(m.expense, cur)}</Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        ) : dailyGroups.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="receipt-outline" size={34} color="#CBD5E1" />
            <Text style={styles.emptyText}>
              No entries for {formatMonthLabel(month)}. Tap + to add one.
            </Text>
          </View>
        ) : (
          dailyGroups.map((group) => {
            const dayNum = String(group.date.getDate()).padStart(2, '0');
            const weekday = group.date.toLocaleDateString('en-US', { weekday: 'short' });
            return (
              <View key={group.key} style={styles.groupCard}>
                <View style={styles.groupHeader}>
                  <View style={styles.dateBadgeRow}>
                    <Text style={styles.dateBig}>{dayNum}</Text>
                    <Text style={styles.dateSub}>{weekday}</Text>
                  </View>
                  <View style={styles.groupTotals}>
                    <Text style={styles.grpInc}>{formatCurrency(group.income, cur)}</Text>
                    <Text style={styles.grpExp}>{formatCurrency(group.expense, cur)}</Text>
                  </View>
                </View>
                {group.items.map(renderTxRow)}
              </View>
            );
          })
        )}
      </ScrollView>

      {/* Reinforced Filter Modal */}
      <Modal
        visible={filterVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setFilterVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <View style={styles.groupHeader}>
              <Text style={styles.modalTitle}>Reinforced Filter</Text>
              <TouchableOpacity onPress={() => setFilterVisible(false)}>
                <Ionicons name="close" size={22} color="#64748B" />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={styles.filterLabel}>Entry Type</Text>
              <View style={styles.chipWrap}>
                {['all', 'expense', 'income', 'transfer'].map((t) => (
                  <TouchableOpacity
                    key={t}
                    onPress={() => setSelectedType(t)}
                    style={[styles.chip, selectedType === t && styles.chipActive]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        selectedType === t && styles.chipTextActive,
                      ]}
                    >
                      {t.charAt(0).toUpperCase() + t.slice(1)}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.filterLabel}>Accounts</Text>
              <View style={styles.chipWrap}>
                {PAYMENT_METHODS.map((acc) => {
                  const active = selectedAccounts.includes(acc);
                  return (
                    <TouchableOpacity
                      key={acc}
                      onPress={() =>
                        toggleSelection(selectedAccounts, setSelectedAccounts, acc)
                      }
                      style={[styles.chip, active && styles.chipDark]}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>
                        {acc}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={styles.filterLabel}>Categories</Text>
              <View style={styles.chipWrap}>
                {CATEGORIES.map((cat) => {
                  const active = selectedCategories.includes(cat);
                  return (
                    <TouchableOpacity
                      key={cat}
                      onPress={() =>
                        toggleSelection(selectedCategories, setSelectedCategories, cat)
                      }
                      style={[styles.chip, active && styles.chipActive]}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>
                        {cat}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>

            <View style={styles.filterBtns}>
              <TouchableOpacity
                onPress={() => {
                  setSelectedAccounts([]);
                  setSelectedCategories([]);
                  setSelectedType('all');
                }}
                style={styles.resetBtn}
              >
                <Text style={styles.resetText}>Reset</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setFilterVisible(false)}
                style={styles.applyBtn}
              >
                <Text style={styles.applyText}>Apply Filter</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F4F6FB' },
  container: { padding: 14, paddingBottom: 110, gap: 12, maxWidth: 680, width: '100%', alignSelf: 'center' },
  headerCard: { backgroundColor: '#0F172A', borderRadius: 24, padding: 14, gap: 12 },
  headerTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  monthNav: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  navIconBtn: { padding: 6 },
  monthLabel: { color: '#FFFFFF', fontSize: 16, fontWeight: '800', minWidth: 94, textAlign: 'center' },
  headerTools: { flexDirection: 'row', gap: 6 },
  toolBtn: { padding: 8, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.08)' },
  toolBtnActive: { backgroundColor: '#4F46E5' },
  toolBtnAmber: { backgroundColor: '#F59E0B' },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#1E293B',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  searchInput: { flex: 1, color: '#FFFFFF', fontSize: 13 },
  subTabs: {
    flexDirection: 'row',
    backgroundColor: '#1E293B',
    borderRadius: 14,
    padding: 4,
  },
  subTabBtn: { flex: 1, paddingVertical: 7, borderRadius: 11, alignItems: 'center' },
  subTabActive: { backgroundColor: '#FFFFFF' },
  subTabText: { fontSize: 12, fontWeight: '700', color: '#CBD5E1' },
  subTabTextActive: { color: '#0F172A' },
  summaryStrip: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  summaryCol: { flex: 1, alignItems: 'center' },
  summaryBorder: { borderLeftWidth: 1, borderRightWidth: 1, borderColor: '#F1F5F9' },
  summaryLabel: { fontSize: 11, fontWeight: '600', color: '#94A3B8' },
  summaryVal: { fontSize: 14, fontWeight: '800', marginTop: 2 },
  calendarWrap: { gap: 12 },
  calendarCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  weekHeader: { flexDirection: 'row', marginBottom: 6 },
  weekdayText: { flex: 1, textAlign: 'center', fontSize: 11, fontWeight: '700', color: '#94A3B8' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  dayCellEmpty: { width: '14.285%', height: 58 },
  dayCell: {
    width: '14.285%',
    height: 58,
    padding: 4,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#F8FAFC',
    justifyContent: 'space-between',
  },
  dayCellSelected: { borderColor: '#4F46E5', backgroundColor: '#EEF2FF' },
  dayNum: { fontSize: 11, fontWeight: '700', color: '#334155' },
  dayNumSelected: { color: '#4F46E5' },
  dayAmounts: { gap: 1 },
  calInc: { fontSize: 9, fontWeight: '700', color: '#0284C7' },
  calExp: { fontSize: 9, fontWeight: '700', color: '#F43F5E' },
  closeDayText: { fontSize: 12, fontWeight: '700', color: '#4F46E5' },
  groupCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  groupHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 10,
    marginBottom: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  dateBadgeRow: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  dateBig: { fontSize: 18, fontWeight: '800', color: '#0F172A' },
  dateSub: { fontSize: 11, fontWeight: '700', color: '#64748B' },
  groupTitle: { fontSize: 14, fontWeight: '800', color: '#0F172A' },
  groupTotals: { flexDirection: 'row', gap: 12 },
  grpInc: { fontSize: 12, fontWeight: '700', color: '#0284C7' },
  grpExp: { fontSize: 12, fontWeight: '700', color: '#F43F5E' },
  txRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 9,
  },
  txIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  txInfo: { flex: 1 },
  txTitle: { fontSize: 13, fontWeight: '700', color: '#0F172A' },
  txMeta: { fontSize: 11, color: '#94A3B8', marginTop: 1 },
  txAmount: { fontSize: 13, fontWeight: '800' },
  starBtn: { padding: 4 },
  monthRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F8FAFC',
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 36,
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  emptyText: { fontSize: 13, color: '#94A3B8', textAlign: 'center' },
  modalOverlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(15,23,42,0.5)' },
  modalSheet: {
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 20,
    maxHeight: '85%',
  },
  modalTitle: { fontSize: 17, fontWeight: '800', color: '#0F172A' },
  filterLabel: { fontSize: 12, fontWeight: '700', color: '#64748B', marginTop: 12, marginBottom: 8 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 18, backgroundColor: '#F1F5F9' },
  chipActive: { backgroundColor: '#4F46E5' },
  chipDark: { backgroundColor: '#0F172A' },
  chipText: { fontSize: 12, fontWeight: '600', color: '#475569' },
  chipTextActive: { color: '#FFFFFF' },
  filterBtns: { flexDirection: 'row', gap: 10, marginTop: 18 },
  resetBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
  },
  resetText: { fontSize: 13, fontWeight: '700', color: '#64748B' },
  applyBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: '#4F46E5',
    alignItems: 'center',
  },
  applyText: { fontSize: 13, fontWeight: '700', color: '#FFFFFF' },
});
