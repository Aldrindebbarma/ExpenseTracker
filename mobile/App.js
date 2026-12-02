import { useState } from 'react';
import { ActivityIndicator, StyleSheet, TouchableOpacity, View } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import TransactionModal from './src/components/TransactionModal';
import AuthScreen from './src/screens/AuthScreen';
import TransactionsScreen from './src/screens/TransactionsScreen';
import StatsScreen from './src/screens/StatsScreen';
import AccountsScreen from './src/screens/AccountsScreen';
import ProfileScreen from './src/screens/ProfileScreen';

const Tab = createBottomTabNavigator();
const EmptyScreen = () => null;

function MainTabs({ onOpenAddModal, onEditTx, refreshKey, onTriggerRefresh }) {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: '#818CF8',
        tabBarInactiveTintColor: '#94A3B8',
        tabBarStyle: styles.tabBar,
        tabBarLabelStyle: styles.tabLabel,
        tabBarIcon: ({ color, size }) => {
          const icons = {
            Transactions: 'calendar',
            Stats: 'pie-chart',
            Accounts: 'wallet',
            Settings: 'settings',
          };
          return <Ionicons name={icons[route.name] || 'ellipse'} size={size} color={color} />;
        },
      })}
    >
      <Tab.Screen name="Transactions">
        {() => (
          <TransactionsScreen
            refreshKey={refreshKey}
            onEdit={onEditTx}
            onChanged={onTriggerRefresh}
          />
        )}
      </Tab.Screen>
      <Tab.Screen name="Stats">
        {() => <StatsScreen refreshKey={refreshKey} />}
      </Tab.Screen>
      <Tab.Screen
        name="Add"
        component={EmptyScreen}
        options={{
          tabBarLabel: () => null,
          tabBarButton: () => (
            <TouchableOpacity
              onPress={() => onOpenAddModal('expense')}
              activeOpacity={0.85}
              style={styles.fab}
            >
              <Ionicons name="add" size={30} color="#FFFFFF" />
            </TouchableOpacity>
          ),
        }}
      />
      <Tab.Screen name="Accounts">
        {() => (
          <AccountsScreen
            refreshKey={refreshKey}
            onOpenTransfer={() => onOpenAddModal('transfer')}
          />
        )}
      </Tab.Screen>
      <Tab.Screen name="Settings" component={ProfileScreen} />
    </Tab.Navigator>
  );
}

function RootNavigator() {
  const { user, loading } = useAuth();
  const [modalVisible, setModalVisible] = useState(false);
  const [defaultType, setDefaultType] = useState('expense');
  const [editingTx, setEditingTx] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const triggerRefresh = () => setRefreshKey((k) => k + 1);

  const openAddModal = (type = 'expense') => {
    setEditingTx(null);
    setDefaultType(type);
    setModalVisible(true);
  };

  const openEditModal = (tx) => {
    setEditingTx(tx);
    setDefaultType(tx.type || 'expense');
    setModalVisible(true);
  };

  if (loading) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color="#4F46E5" />
      </View>
    );
  }

  return (
    <NavigationContainer>
      {user ? (
        <MainTabs
          onOpenAddModal={openAddModal}
          onEditTx={openEditModal}
          refreshKey={refreshKey}
          onTriggerRefresh={triggerRefresh}
        />
      ) : (
        <AuthScreen />
      )}

      <TransactionModal
        visible={modalVisible}
        editing={editingTx}
        defaultType={defaultType}
        onClose={() => setModalVisible(false)}
        onSaved={triggerRefresh}
        onDuplicate={(copyTx) => {
          setEditingTx(copyTx);
          setDefaultType(copyTx.type || 'expense');
        }}
      />
    </NavigationContainer>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <StatusBar style="dark" />
        <RootNavigator />
      </AuthProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F4F6FB',
  },
  tabBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 70,
    backgroundColor: '#020617',
    borderTopWidth: 0,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingBottom: 10,
    paddingTop: 8,
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  fab: {
    top: -24,
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: '#4F46E5',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 4,
    borderColor: '#F4F6FB',
    shadowColor: '#4F46E5',
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 6,
  },
});
