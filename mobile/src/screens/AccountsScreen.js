import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { formatCurrency, formatMonthLabel, getCurrentMonth, shiftMonth } from '../constants/finance';

const ACCOUNT_ICONS = {
  Cash: 'wallet',
  UPI: 'phone-portrait',
  Card: 'card',
  'Bank Transfer': 'business',
  Savings: 'shield-checkmark',
};

export default function AccountsScreen({ refreshKey, onOpenTransfer }) {
  const { user } = useAuth();
  const [month, setMonth] = useState(getCurrentMonth());
  const [data, setData] = useState(null);
  const [selectedName, setSelectedName] = useState('UPI');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadAccounts = useCallback(async () => {
    try {
      const res = await api.get('/analytics/accounts', { params: { month } });
      setData(res.data);
    } catch {
      // Handled silently on refresh
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [month]);

  useEffect(() => {
    loadAccounts();
  }, [loadAccounts, refreshKey]);

  const cur = user?.currency || 'INR';
  const accounts = data?.accounts || [];
  const active = accounts.find((a) => a.name === selectedName) || accounts[0] || null;
  const maxAbs = Math.max(1, ...(active?.trend || []).map((t) => Math.abs(t.balance)));

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadAccounts();
            }}
            tintColor="#4F46E5"
          />
        }
      >
        <View style={styles.headerCard}>
          <View style={styles.headerTop}>
            <View style={styles.titleRow}>
              <Text style={styles.title}>Accounts</Text>
              <View style={styles.monthPill}>
                <TouchableOpacity onPress={() => setMonth((m) => shiftMonth(m, -1))}>
                  <Ionicons name="chevron-back" size={16} color="#FFFFFF" />
                </TouchableOpacity>
                <Text style={styles.monthText}>{formatMonthLabel(month)}</Text>
                <TouchableOpacity onPress={() => setMonth((m) => shiftMonth(m, 1))}>
                  <Ionicons name="chevron-forward" size={16} color="#FFFFFF" />
                </TouchableOpacity>
              </View>
            </View>
            <TouchableOpacity onPress={onOpenTransfer} style={styles.transferBtn}>
              <Ionicons name="swap-horizontal" size={15} color="#FFFFFF" />
              <Text style={styles.transferText}>Transfer</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.netRow}>
            <View style={styles.netBox}>
              <Text style={styles.netLabel}>Assets</Text>
              <Text style={[styles.netVal, { color: '#38BDF8' }]}>
                {formatCurrency(data?.assets || 0, cur)}
              </Text>
            </View>
            <View style={styles.netBox}>
              <Text style={styles.netLabel}>Liabilities</Text>
              <Text style={[styles.netVal, { color: '#FB7185' }]}>
                {formatCurrency(data?.liabilities || 0, cur)}
              </Text>
            </View>
            <View style={styles.netBox}>
              <Text style={styles.netLabel}>Net Total</Text>
              <Text style={[styles.netVal, { color: '#FFFFFF' }]}>
                {formatCurrency(data?.netWorth || 0, cur)}
              </Text>
            </View>
          </View>
        </View>

        {loading && !data ? (
          <ActivityIndicator size="large" color="#4F46E5" style={{ marginTop: 30 }} />
        ) : (
          <>
            <View style={styles.card}>
              {accounts.map((acc) => {
                const isSelected = active?.name === acc.name;
                return (
                  <TouchableOpacity
                    key={acc.name}
                    onPress={() => setSelectedName(acc.name)}
                    style={[styles.accRow, isSelected && styles.accRowActive]}
                  >
                    <View style={styles.accLeft}>
                      <View
                        style={[
                          styles.accIcon,
                          { backgroundColor: isSelected ? '#4F46E5' : '#F1F5F9' },
                        ]}
                      >
                        <Ionicons
                          name={ACCOUNT_ICONS[acc.name] || 'wallet'}
                          size={17}
                          color={isSelected ? '#FFFFFF' : '#475569'}
                        />
                      </View>
                      <View>
                        <Text style={styles.accName}>{acc.name}</Text>
                        <Text style={styles.accSub}>
                          In {formatCurrency(acc.inflow, cur)} • Out{' '}
                          {formatCurrency(acc.outflow, cur)}
                        </Text>
                      </View>
                    </View>
                    <Text
                      style={[
                        styles.accBal,
                        { color: acc.balance >= 0 ? '#0F172A' : '#F43F5E' },
                      ]}
                    >
                      {formatCurrency(acc.balance, cur)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {active && (
              <View style={styles.card}>
                <View style={styles.cardHeader}>
                  <Text style={styles.cardTitle}>{active.name} 6-Month Trend</Text>
                  <Text style={styles.trendCur}>{formatCurrency(active.balance, cur)}</Text>
                </View>

                <View style={styles.trendRow}>
                  {active.trend.map((pt) => (
                    <View key={pt.month} style={styles.trendCol}>
                      <View
                        style={[
                          styles.trendBar,
                          {
                            height: Math.max(
                              6,
                              Math.round((Math.abs(pt.balance) / maxAbs) * 70)
                            ),
                            backgroundColor: pt.balance >= 0 ? '#4F46E5' : '#F43F5E',
                          },
                        ]}
                      />
                      <Text style={styles.trendLabel}>{pt.label}</Text>
                    </View>
                  ))}
                </View>

                <Text style={styles.subHeading}>
                  {formatMonthLabel(month)} Expense Categories
                </Text>
                {active.categoryBreakdown.length === 0 ? (
                  <Text style={styles.emptyText}>
                    No expenses on {active.name} this month.
                  </Text>
                ) : (
                  active.categoryBreakdown.map((c) => (
                    <View key={c.name} style={styles.catRow}>
                      <Text style={styles.catName}>{c.name}</Text>
                      <Text style={styles.catVal}>{formatCurrency(c.value, cur)}</Text>
                    </View>
                  ))
                )}
              </View>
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
  headerCard: { backgroundColor: '#0F172A', borderRadius: 24, padding: 16, gap: 14 },
  headerTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { color: '#FFFFFF', fontSize: 18, fontWeight: '800' },
  monthPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.1)',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 10,
  },
  monthText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
  transferBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#4F46E5',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
  },
  transferText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  netRow: { flexDirection: 'row', gap: 8 },
  netBox: { flex: 1, backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: 14, padding: 10, alignItems: 'center' },
  netLabel: { color: '#94A3B8', fontSize: 11, fontWeight: '600' },
  netVal: { fontSize: 13, fontWeight: '800', marginTop: 3 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 8,
  },
  accRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 10,
    borderRadius: 14,
  },
  accRowActive: { backgroundColor: '#EEF2FF' },
  accLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  accIcon: { width: 36, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  accName: { fontSize: 14, fontWeight: '700', color: '#0F172A' },
  accSub: { fontSize: 11, color: '#94A3B8', marginTop: 1 },
  accBal: { fontSize: 14, fontWeight: '800' },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardTitle: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  trendCur: { fontSize: 14, fontWeight: '800', color: '#4F46E5' },
  trendRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', height: 96, paddingTop: 10 },
  trendCol: { flex: 1, alignItems: 'center' },
  trendBar: { width: 16, borderRadius: 6 },
  trendLabel: { fontSize: 11, color: '#64748B', marginTop: 6, fontWeight: '600' },
  subHeading: { fontSize: 13, fontWeight: '700', color: '#334155', marginTop: 6 },
  emptyText: { fontSize: 12, color: '#94A3B8', paddingVertical: 8 },
  catRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#F8FAFC',
  },
  catName: { fontSize: 13, fontWeight: '600', color: '#334155' },
  catVal: { fontSize: 13, fontWeight: '800', color: '#0F172A' },
});
