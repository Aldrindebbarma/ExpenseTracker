import { useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import Layout from './components/Layout';
import TransactionModal from './components/TransactionModal';
import Auth from './pages/Auth';
import Transactions from './pages/Transactions';
import Stats from './pages/Stats';
import Accounts from './pages/Accounts';
import Profile from './pages/Profile';

export default function App() {
  const [modalOpen, setModalOpen] = useState(false);
  const [modalDefaultType, setModalDefaultType] = useState('expense');
  const [editingTx, setEditingTx] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const triggerRefresh = () => setRefreshKey((k) => k + 1);

  const openAddModal = (type = 'expense') => {
    setEditingTx(null);
    setModalDefaultType(type);
    setModalOpen(true);
  };

  const openEditModal = (tx) => {
    setEditingTx(tx);
    setModalDefaultType(tx.type || 'expense');
    setModalOpen(true);
  };

  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/auth" element={<Auth />} />
          <Route
            element={
              <ProtectedRoute>
                <Layout onOpenAddModal={openAddModal} />
              </ProtectedRoute>
            }
          >
            <Route
              path="/"
              element={
                <Transactions
                  refreshKey={refreshKey}
                  onEdit={openEditModal}
                  onChanged={triggerRefresh}
                />
              }
            />
            <Route path="/stats" element={<Stats refreshKey={refreshKey} />} />
            <Route
              path="/accounts"
              element={
                <Accounts
                  refreshKey={refreshKey}
                  onOpenTransfer={() => openAddModal('transfer')}
                />
              }
            />
            <Route path="/profile" element={<Profile />} />
            <Route path="/transactions" element={<Navigate to="/" replace />} />
            <Route path="/budgets" element={<Navigate to="/stats?tab=budgets" replace />} />
          </Route>
        </Routes>

        <TransactionModal
          isOpen={modalOpen}
          editing={editingTx}
          defaultType={modalDefaultType}
          onClose={() => setModalOpen(false)}
          onSaved={triggerRefresh}
          onDuplicate={(copyTx) => {
            setEditingTx(copyTx);
            setModalDefaultType(copyTx.type || 'expense');
          }}
        />
      </BrowserRouter>
    </AuthProvider>
  );
}
