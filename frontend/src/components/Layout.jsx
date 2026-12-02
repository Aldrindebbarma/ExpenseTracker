import { NavLink, Outlet } from 'react-router-dom';
import { CalendarDays, BarChart3, Landmark, Settings, Plus, Wallet } from 'lucide-react';

export default function Layout({ onOpenAddModal }) {
  const navItems = [
    { to: '/', label: 'Transactions', icon: CalendarDays },
    { to: '/stats', label: 'Stats', icon: BarChart3 },
    { to: '/accounts', label: 'Accounts', icon: Landmark },
    { to: '/profile', label: 'Settings', icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-[#F4F6FB] text-slate-900 flex flex-col md:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 bg-slate-950 text-white flex-col p-6 justify-between shrink-0 sticky top-0 h-screen">
        <div>
          <div className="flex items-center gap-2.5 mb-8">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 flex items-center justify-center shadow-lg shadow-indigo-600/30">
              <Wallet className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold tracking-tight leading-tight">ExpenseFlow</h1>
              <p className="text-[11px] text-slate-400">Personal Ledger</p>
            </div>
          </div>

          <nav className="space-y-1.5">
            {navItems.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition ${
                    isActive
                      ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/25'
                      : 'text-slate-400 hover:bg-slate-900 hover:text-white'
                  }`
                }
              >
                <Icon className="w-5 h-5" />
                {label}
              </NavLink>
            ))}
          </nav>
        </div>

        <button
          onClick={() => onOpenAddModal('expense')}
          className="flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold py-3 rounded-xl transition shadow-lg shadow-indigo-600/25"
        >
          <Plus className="w-5 h-5" /> New Entry
        </button>
      </aside>

      {/* Main Content */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 pt-[calc(1.25rem+env(safe-area-inset-top))] pb-[calc(6.5rem+env(safe-area-inset-bottom))] md:pt-7 md:pb-10 md:px-8">
        <Outlet />
      </main>

      {/* Mobile Bottom Nav with Centered Raised Indigo FAB */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 bg-slate-950 text-slate-400 h-[calc(4.25rem+env(safe-area-inset-bottom))] pb-[env(safe-area-inset-bottom)] px-4 flex items-center justify-between rounded-t-3xl shadow-2xl z-40">
        {navItems.slice(0, 2).map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              `flex flex-col items-center flex-1 text-[11px] font-semibold transition ${
                isActive ? 'text-indigo-400' : 'text-slate-400'
              }`
            }
          >
            <Icon className="w-5 h-5 mb-0.5" />
            {label}
          </NavLink>
        ))}

        <button
          onClick={() => onOpenAddModal('expense')}
          aria-label="Add Transaction"
          className="-mt-9 w-14 h-14 rounded-full bg-indigo-600 hover:bg-indigo-500 text-white flex items-center justify-center shadow-lg shadow-indigo-600/40 border-4 border-[#F4F6FB] transition active:scale-95 shrink-0"
        >
          <Plus className="w-7 h-7" />
        </button>

        {navItems.slice(2).map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `flex flex-col items-center flex-1 text-[11px] font-semibold transition ${
                isActive ? 'text-indigo-400' : 'text-slate-400'
              }`
            }
          >
            <Icon className="w-5 h-5 mb-0.5" />
            {label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
