import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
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
  formatCurrency,
  formatMonthLabel,
  getCurrentMonth,
  shiftMonth,
} from '../constants/finance';
import { confirmAction, notify } from '../utils/notify';

const CHART_COLORS = [
  '#4F46E5',
  '#F43F5E',
  '#0EA5E9',
  '#F59E0B',
  '#10B981',
  '#8B5CF6',
  '#EC4899',
  '#14B8A6',
];

const EXPENSE_CATEGORIES = CATEGORIES.filter((c) => c !== 'Salary' && c !== 'Freelance');

export default function StatsScreen({ refreshKey }) {
  const { user } = useAuth();
  const [tab, setTab] = useState('stats'); // 'stats' | 'budgets'
  const [chartType, setChartType] = useState('expense'); // 'expense' | 'income'
  const [month, setMonth] = useState(getCurrentMonth());
  const [summary, setSummary] = useState(null);
  const [budgets, setBudgets] = useState([]);
  const [category, setCategory] = useState(EXPENSE_CATEGORIES[0]);
  const [limit, setLimit] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [sumRes, budRes] = await Promise.all([
        api.get('/analytics/summary', { params: { month } }),
        api.get('/budgets', { params: { month } }),
      ]);
      setSummary(sumRes.data);
      setBudgets(budRes.data.budgets || []);
    } catch {
      // Ignore refresh error
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [month]);

  useEffect(() => {
    loadData();
  }, [loadData, refreshKey]);

  const handleSaveBudget = async () => {
    const numericLimit = Number(limit);
    if (!numericLimit || numericLimit < 1) {
      notify('Invalid Limit', 'Enter a budget limit of at least 1.');
      return;
    }
    setSaving(true);
    try {
      await api.post('/budgets', { category, limit: numericLimit, month });
      setLimit('');
      loadData();
    } catch (err) {
      notify('Error', err.response?.data?.message || 'Could not save budget');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteBudget = (item) => {
    confirmAction('Delete Budget', `Remove budget for ${item.category}?`, async () => {
      try {
        await api.delete(`/budgets/${item._id}`);
        loadData();
      } catch {
        notify('Error', 'Could not delete budget');
      }
    });
  };

  const cur = user?.currency || 'INR';
  const breakdown =
    chartType === 'income'
      ? summary?.incomeBreakdown || []
      : summary?.categoryBreakdown || [];
  const breakdownTotal = breakdown.reduce((sum, i) => sum + i.value, 0);
  const maxTrend = Math.max(
    1,
    ...(summary?.monthlyTrend || []).flatMap((m) => [m.income, m.expense])
  );

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadData();
            }}
            tintColor="#4F46E5"
          />
        }
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.headerCard}>
          <View style={styles.headerTop}>
            <View style={styles.tabSwitch}>
              {['stats', 'budgets'].map((t) => (
                <TouchableOpacity
                  key={t}
                  onPress={() => setTab(t)}
                  style={[styles.tabBtn, tab === t && styles.tabBtnActive]}
                >
                  <Text style={[styles.tabText, tab === t && styles.tabTextActive]}>
                    {t.charAt(0).toUpperCase() + t.slice(1)}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={styles.monthNav}>
              <TouchableOpacity onPress={() => setMonth((m) => shiftMonth(m, -1))}>
                <Ionicons name="chevron-back" size={18} color="#FFFFFF" />
              </TouchableOpacity>
              <Text style={styles.monthText}>{formatMonthLabel(month)}</Text>
              <TouchableOpacity onPress={() => setMonth((m) => shiftMonth(m, 1))}>
                <Ionicons name="chevron-forward" size={18} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.flowRow}>
            <TouchableOpacity
              onPress={() => {
                setTab('stats');
                setChartType('income');
              }}
              style={[
                styles.flowCard,
                tab === 'stats' && chartType === 'income' && styles.flowCardIncActive,
              ]}
            >
              <Text style={styles.flowLabel}>Income</Text>
              <Text style={[styles.flowVal, { color: '#38BDF8' }]}>
                {formatCurrency(summary?.monthlyIncome || 0, cur)}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => {
                setTab('stats');
                setChartType('expense');
              }}
              style={[
                styles.flowCard,
                tab === 'stats' && chartType === 'expense' && styles.flowCardExpActive,
              ]}
            >
              <Text style={styles.flowLabel}>Expenses</Text>
              <Text style={[styles.flowVal, { color: '#FB7185' }]}>
                {formatCurrency(summary?.monthlyExpenses || 0, cur)}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {loading && !summary ? (
          <ActivityIndicator size="large" color="#4F46E5" style={{ marginTop: 30 }} />
        ) : tab === 'stats' ? (
          <>
            {/* Proportional Bar + Percentage Pill Breakdown */}
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <Text style={styles.cardTitle}>
                  {chartType === 'income' ? 'Income Breakdown' : 'Expense Breakdown'}
                </Text>
                <Text style={styles.savingsBadge}>
                  Savings {summary?.savingsRate ?? 0}%
                </Text>
              </View>

              {breakdown.length === 0 ? (
                <Text style={styles.emptyText}>
                  No {chartType} data for {formatMonthLabel(month)}.
                </Text>
              ) : (
                <>
                  <View style={styles.stackedBar}>
                    {breakdown.map((item, idx) => {
                      const pct = breakdownTotal
                        ? (item.value / breakdownTotal) * 100
                        : 0;
                      return (
                        <View
                          key={item.name}
                          style={{
                            width: `${pct}%`,
                            height: '100%',
                            backgroundColor: CHART_COLORS[idx % CHART_COLORS.length],
                          }}
                        />
                      );
                    })}
                  </View>

                  <View style={styles.pillList}>
                    {breakdown.map((item, idx) => {
                      const pct = breakdownTotal
                        ? Math.round((item.value / breakdownTotal) * 100)
                        : 0;
                      const color = CHART_COLORS[idx % CHART_COLORS.length];
                      return (
                        <View key={item.name} style={styles.pillRow}>
                          <View style={styles.pillLeft}>
                            <View style={[styles.pctBadge, { backgroundColor: color }]}>
                              <Text style={styles.pctText}>{pct}%</Text>
                            </View>
                            <Text style={styles.catName}>{item.name}</Text>
                          </View>
                          <Text style={styles.catAmt}>
                            {formatCurrency(item.value, cur)}
                          </Text>
                        </View>
                      );
                    })}
                  </View>
                </>
              )}
            </View>

            {/* 6-Month Trend */}
            <View style={styles.card}>
              <Text style={styles.cardTitle}>6-Month Trend</Text>
              <View style={styles.trendRow}>
                {(summary?.monthlyTrend || []).map((m) => (
                  <View key={m.month} style={styles.trendCol}>
                    <View style={styles.barsGroup}>
                      <View
                        style={[
                          styles.bar,
                          {
                            height: Math.max(4, Math.round((m.income / maxTrend) * 76)),
                            backgroundColor: '#0EA5E9',
                          },
                        ]}
                      />
                      <View
                        style={[
                          styles.bar,
                          {
                            height: Math.max(4, Math.round((m.expense / maxTrend) * 76)),
                            backgroundColor: '#F43F5E',
                          },
                        ]}
                      />
                    </View>
                    <Text style={styles.trendLabel}>{m.label}</Text>
                  </View>
                ))}
              </View>
            </View>
          </>
        ) : (
          <>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Set Category Limit</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipRow}
              >
                {EXPENSE_CATEGORIES.map((cat) => {
                  const selected = category === cat;
                  return (
                    <TouchableOpacity
                      key={cat}
                      onPress={() => setCategory(cat)}
                      style={[styles.chip, selected && styles.chipActive]}
                    >
                      <Text style={[styles.chipText, selected && styles.chipTextActive]}>
                        {cat}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              <View style={styles.inputRow}>
                <TextInput
                  keyboardType="decimal-pad"
                  placeholder="Monthly limit (e.g. 5000)"
                  placeholderTextColor="#94A3B8"
                  value={limit}
                  onChangeText={setLimit}
                  style={styles.limitInput}
                />
                <TouchableOpacity
                  onPress={handleSaveBudget}
                  disabled={saving}
                  style={[styles.saveBtn, saving && styles.disabled]}
                >
                  <Text style={styles.saveText}>{saving ? '...' : 'Save'}</Text>
                </TouchableOpacity>
              </View>
            </View>

            {budgets.length === 0 ? (
              <View style={styles.card}>
                <Text style={styles.emptyText}>
                  No budgets set for {formatMonthLabel(month)}.
                </Text>
              </View>
            ) : (
              budgets.map((b) => {
                const barColor =
                  b.status === 'exceeded'
                    ? '#F43F5E'
                    : b.status === 'warning'
                      ? '#F59E0B'
                      : '#4F46E5';
                return (
                  <View key={b._id} style={styles.card}>
                    <View style={styles.cardHeader}>
                      <View>
                        <Text style={styles.catName}>{b.category}</Text>
                        <Text style={styles.subText}>
                          {formatCurrency(b.spent, cur)} / {formatCurrency(b.limit, cur)}
                        </Text>
                      </View>
                      <View style={styles.budgetRight}>
                        <Text style={[styles.pctInline, { color: barColor }]}>
                          {b.percentage}%
                        </Text>
                        <TouchableOpacity onPress={() => handleDeleteBudget(b)}>
                          <Ionicons name="trash-outline" size={18} color="#F43F5E" />
                        </TouchableOpacity>
                      </View>
                    </View>
                    <View style={styles.progressTrack}>
                      <View
                        style={[
                          styles.progressFill,
                          {
                            width: `${Math.min(b.percentage, 100)}%`,
                            backgroundColor: barColor,
                          },
                        ]}
                      />
                    </View>
                  </View>
                );
              })
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F4F6FB' },
  scroll: { padding: 14, paddingBottom: 110, gap: 12, maxWidth: 680, width: '100%', alignSelf: 'center' },
  headerCard: { backgroundColor: '#0F172A', borderRadius: 24, padding: 14, gap: 12 },
  headerTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  tabSwitch: { flexDirection: 'row', backgroundColor: '#1E293B', borderRadius: 12, padding: 3, width: 170 },
  tabBtn: { flex: 1, paddingVertical: 6, borderRadius: 9, alignItems: 'center' },
  tabBtnActive: { backgroundColor: '#FFFFFF' },
  tabText: { fontSize: 12, fontWeight: '700', color: '#CBD5E1' },
  tabTextActive: { color: '#0F172A' },
  monthNav: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  monthText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700', minWidth: 74, textAlign: 'center' },
  flowRow: { flexDirection: 'row', gap: 10 },
  flowCard: { flex: 1, backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: 14, padding: 10 },
  flowCardIncActive: { borderWidth: 1, borderColor: '#38BDF8', backgroundColor: 'rgba(56,189,248,0.14)' },
  flowCardExpActive: { borderWidth: 1, borderColor: '#FB7185', backgroundColor: 'rgba(251,113,133,0.14)' },
  flowLabel: { fontSize: 11, color: '#CBD5E1', fontWeight: '600' },
  flowVal: { fontSize: 15, fontWeight: '800', marginTop: 2 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 12,
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardTitle: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  savingsBadge: {
    fontSize: 11,
    fontWeight: '700',
    color: '#4F46E5',
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  stackedBar: {
    flexDirection: 'row',
    height: 14,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: '#F1F5F9',
  },
  pillList: { gap: 10 },
  pillRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  pillLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  pctBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, minWidth: 42, alignItems: 'center' },
  pctText: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  catName: { fontSize: 13, fontWeight: '700', color: '#1E293B' },
  catAmt: { fontSize: 13, fontWeight: '800', color: '#0F172A' },
  trendRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', height: 100 },
  trendCol: { alignItems: 'center', flex: 1 },
  barsGroup: { flexDirection: 'row', alignItems: 'flex-end', gap: 3, height: 78 },
  bar: { width: 10, borderRadius: 4 },
  trendLabel: { fontSize: 11, color: '#64748B', marginTop: 6, fontWeight: '600' },
  emptyText: { fontSize: 13, color: '#94A3B8', textAlign: 'center', paddingVertical: 14 },
  chipRow: { gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 18, backgroundColor: '#F1F5F9' },
  chipActive: { backgroundColor: '#4F46E5' },
  chipText: { fontSize: 12, fontWeight: '600', color: '#475569' },
  chipTextActive: { color: '#FFFFFF' },
  inputRow: { flexDirection: 'row', gap: 10 },
  limitInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    color: '#0F172A',
  },
  saveBtn: { backgroundColor: '#4F46E5', borderRadius: 14, paddingHorizontal: 18, justifyContent: 'center' },
  saveText: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
  disabled: { opacity: 0.6 },
  subText: { fontSize: 12, color: '#64748B', marginTop: 2 },
  budgetRight: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  pctInline: { fontSize: 13, fontWeight: '800' },
  progressTrack: { height: 8, borderRadius: 6, backgroundColor: '#F1F5F9', overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 6 },
});
