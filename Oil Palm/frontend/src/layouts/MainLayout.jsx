import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { useModuleStore } from '../store/moduleStore';
import { 
  House, 
  Package, 
  Database,
  ChartLineUp,
  ArrowsLeftRight, 
  ShieldCheck, 
  Gear, 
  SignOut, 
  CaretRight,
  List
} from '@phosphor-icons/react';
import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import clsx from 'clsx';

const SidebarLink = ({ to, icon: Icon, label, enabled = true, onNavigate }) => {
  if (!enabled) return null;
  return (
    <NavLink 
      to={to} 
      onClick={onNavigate}
      className={({ isActive }) => clsx(
        "sidebar-link group",
        isActive 
          ? "bg-emerald-600 text-white shadow-xl shadow-emerald-500/20" 
          : "text-slate-500 hover:bg-white hover:text-slate-900"
      )}
    >
      <Icon size={22} weight="bold" />
      <span className="flex-1">{label}</span>
      <motion.div
        initial={false}
        animate={{ opacity: 1 }}
        className="ml-auto"
      >
        <CaretRight size={14} weight="bold" className="opacity-0 group-hover:opacity-100 transition-opacity" />
      </motion.div>
    </NavLink>
  );
};

const MainLayout = () => {
  const { user, logout, canAccess } = useAuthStore();
  const { isModuleEnabled } = useModuleStore();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="flex h-[100dvh] p-4 lg:p-6 gap-6 overflow-hidden">
      <AnimatePresence>
        {isSidebarOpen && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-slate-950/20 backdrop-blur-sm z-40 lg:hidden"
            onClick={() => setIsSidebarOpen(false)}
          />
        )}
      </AnimatePresence>

      {/* Sidebar - Bento Style */}
      <aside className={clsx(
        "fixed inset-y-0 left-0 w-80 z-50 transform transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] lg:relative lg:translate-x-0",
        isSidebarOpen ? "translate-x-0" : "-translate-x-full"
      )}>
        <div className="flex flex-col h-full rounded-[2.5rem] p-6 lg:p-7 glass-panel overflow-y-auto custom-scrollbar overflow-x-hidden">
          <div className="flex items-center gap-4 mb-8 px-2 flex-shrink-0">
            <div className="w-12 h-12 bg-emerald-600 rounded-2xl flex items-center justify-center text-white shadow-xl shadow-emerald-500/30">
              <Package size={28} weight="bold" />
            </div>
            <div>
              <h1 className="font-bold text-2xl text-slate-900 tracking-tighter leading-none">Palm Pro</h1>
              <p className="text-[10px] uppercase tracking-[0.2em] text-slate-400 font-bold mt-1">Estate OS</p>
            </div>
          </div>

          <nav className="flex-1 space-y-2 pr-1">
            <SidebarLink to="/" icon={House} label="Dashboard" onNavigate={() => setIsSidebarOpen(false)} />
            <SidebarLink 
              to="/inventory" 
              icon={Package} 
              label="Inventory" 
              enabled={isModuleEnabled('Inventory Management') && canAccess('inventory', 'view')}
              onNavigate={() => setIsSidebarOpen(false)}
            />
            <SidebarLink 
              to="/buy" 
              icon={Package} 
              label="Buy Item" 
              enabled={isModuleEnabled('Stock Movements') && canAccess('stock_movement', 'view')}
              onNavigate={() => setIsSidebarOpen(false)}
            />
            <SidebarLink 
              to="/stock" 
              icon={ArrowsLeftRight} 
              label="Stock Movements" 
              enabled={isModuleEnabled('Stock Movements') && canAccess('stock_movement', 'view')}
              onNavigate={() => setIsSidebarOpen(false)}
            />
            <SidebarLink 
              to="/seedlings" 
              icon={Package} 
              label="Seedling Tracking" 
              enabled={(isModuleEnabled('Seedling Tracking') || user?.role === 'admin') && canAccess('seedling_tracking', 'view')}
              onNavigate={() => setIsSidebarOpen(false)}
            />
            <SidebarLink
              to="/seedling-analytical-chart"
              icon={ChartLineUp}
              label="Seedling Analytical Chart"
              enabled={(isModuleEnabled('Seedling Tracking') || user?.role === 'admin') && canAccess('seedling_tracking', 'view')}
              onNavigate={() => setIsSidebarOpen(false)}
            />
            <SidebarLink 
              to="/fields" 
              icon={Database} 
              label="Field Management" 
              enabled={isModuleEnabled('Field Management') && canAccess('field_management', 'view')}
              onNavigate={() => setIsSidebarOpen(false)}
            />
            <SidebarLink 
              to="/registers" 
              icon={Database} 
              label="Register Master" 
              enabled={isModuleEnabled('Register Master') && canAccess('register_master', 'view')}
              onNavigate={() => setIsSidebarOpen(false)}
            />
            {user?.role === 'admin' && (
              <>
                <div className="pt-6 pb-2 px-5">
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Admin Control</p>
                </div>
                <SidebarLink 
                  to="/logs" 
                  icon={ShieldCheck} 
                  label="Audit Logs" 
                  enabled={isModuleEnabled('System Logs')}
                  onNavigate={() => setIsSidebarOpen(false)}
                />
                <SidebarLink to="/settings" icon={Gear} label="System Config" onNavigate={() => setIsSidebarOpen(false)} />
              </>
            )}
          </nav>

          <div className="mt-8 pt-4 border-t border-white/20 flex-shrink-0">
            <div className="p-4 glass-panel rounded-3xl border border-white/60 flex items-center gap-4 group transition-all hover:border-emerald-200/50">
              <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold text-sm">
                {user?.username?.charAt(0).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-bold text-slate-900 text-sm truncate uppercase tracking-tighter">{user?.username}</p>
                <p className="text-[10px] text-slate-400 font-bold uppercase">{user?.role}</p>
              </div>
              <button 
                onClick={handleLogout}
                className="p-2 text-slate-300 hover:text-rose-500 transition-colors"
                title="Logout"
              >
                <SignOut size={20} weight="bold" />
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* Content Container - Bento style center piece */}
      <div className="flex-1 flex flex-col rounded-[2.5rem] overflow-hidden glass-panel">
        {/* Header */}
        <header className="h-20 lg:h-24 px-8 lg:px-12 flex items-center justify-between border-b border-white/40 bg-white/25 backdrop-blur-md sticky top-0 z-30">
          <div className="flex items-center gap-4">
            <button 
              className="lg:hidden p-3 bg-white border border-slate-100 rounded-2xl text-slate-600 shadow-sm"
              onClick={() => setIsSidebarOpen(true)}
            >
              <List size={24} weight="bold" />
            </button>
            <div>
              <h2 className="text-xl lg:text-2xl font-bold text-slate-900 tracking-tighter">
                {window.location.pathname === '/' ? 'Estate Intelligence' : 
                 window.location.pathname === '/inventory' ? 'Inventory Ledger' :
                  window.location.pathname === '/buy' ? 'Buy Item' :
                 window.location.pathname === '/stock' ? 'Movement Tracking' :
                window.location.pathname === '/seedlings' ? 'Seedling Tracking' :
                  window.location.pathname === '/seedling-analytical-chart' ? 'Seedling Analytical Chart' :
                window.location.pathname === '/fields' ? 'Field Management' :
                  window.location.pathname === '/registers' ? 'Register Master' :
                 window.location.pathname === '/logs' ? 'System Audit' : 'Configuration'}
              </h2>
              <div className="flex items-center gap-2 mt-0.5">
                <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" />
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none">System Operational</p>
              </div>
            </div>
          </div>
          
          <div className="hidden md:flex items-center gap-6">
            <div className="text-right">
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none">Security Status</p>
              <p className="text-sm font-bold text-emerald-600 tracking-tighter mt-0.5">Encrypted</p>
            </div>
            <div className="h-8 w-px bg-slate-100" />
            <div className="w-10 h-10 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-center text-slate-400">
               <ShieldCheck size={24} weight="bold" />
            </div>
          </div>
        </header>

        {/* Viewport content */}
        <div className="flex-1 overflow-y-auto p-8 lg:p-12 custom-scrollbar">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            className="max-w-[1400px] mx-auto"
          >
            <Outlet />
          </motion.div>
        </div>
      </div>
    </div>
  );
};

export default MainLayout;
