import React, { useEffect, useState, memo } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import { Package, ChartLineUp, WarningCircle, ArrowUpRight, ArrowDownRight, Database } from '@phosphor-icons/react';
import { motion } from 'framer-motion';
import clsx from 'clsx';
import { toDisplayDateTime } from '../utils/dateFormat';

/* Isolated breathing dot — no parent re-renders */
const BreathingDot = memo(({ color = 'bg-emerald-500' }) => (
  <span className="relative flex h-2.5 w-2.5">
    <span className={clsx("animate-ping absolute inline-flex h-full w-full rounded-full opacity-40", color)} />
    <span className={clsx("relative inline-flex rounded-full h-2.5 w-2.5", color)} />
  </span>
));

const stagger = { hidden: {}, visible: { transition: { staggerChildren: 0.08 } } };
const fadeUp = {
  hidden: { opacity: 0, y: 24 },
  visible: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 100, damping: 20 } }
};

const formatQty = (value) => {
  if (Number.isInteger(value)) return value.toString();
  return Number(value).toFixed(1).replace(/\.0$/, '');
};


const MetricTile = ({ title, value, icon: Icon, accent, small = false }) => {
  if (small) {
    return (
      <motion.div variants={fadeUp} className="bento-card p-3 lg:p-4">
        <div className="flex items-center gap-2">
          <div className={clsx("p-2 rounded-lg border", accent === 'bg-emerald-500' ? 'bg-emerald-50 text-emerald-600 border-emerald-100' : accent === 'bg-rose-500' ? 'bg-rose-50 text-rose-500 border-rose-100' : 'bg-slate-50 text-slate-600 border-slate-100')}>
            <Icon size={16} weight="duotone" />
          </div>
          <div className="min-w-0">
            <p className="text-[8px] font-bold text-slate-400 uppercase tracking-widest leading-none">{title}</p>
            <h4 className="text-base lg:text-xl font-bold text-slate-900 tracking-tighter data-font leading-none mt-0.5">{value}</h4>
          </div>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div variants={fadeUp} className="bento-card relative overflow-hidden group">
      <div className={clsx("absolute -top-10 -right-10 w-28 h-28 rounded-full opacity-[0.04] group-hover:scale-150 transition-transform duration-700", accent)} />
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-3">{title}</p>
          <h3 className="text-4xl font-bold text-slate-900 tracking-tighter data-font">{value}</h3>
        </div>
        <div className={clsx("p-3.5 rounded-2xl border", accent === 'bg-emerald-500' ? 'bg-emerald-50 text-emerald-600 border-emerald-100' : accent === 'bg-rose-500' ? 'bg-rose-50 text-rose-500 border-rose-100' : 'bg-slate-50 text-slate-600 border-slate-100')}>
          <Icon size={24} weight="duotone" />
        </div>
      </div>
    </motion.div>
  );
};

const Dashboard = () => {
  const navigate = useNavigate();
  const [stats, setStats] = useState({ totalProducts: 0, lowStock: 0, recentMovements: [], totalMovements: 0, inventoryItems: [], lowStockItems: [], seedlingStats: {}, fieldStats: {} });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchData = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [inv, stk, seedlingsRes, fieldsRes] = await Promise.allSettled([
        axios.get('/api/inventory'),
        axios.get('/api/stock/history'),
        axios.get('/api/seedlings/stats'),
        axios.get('/api/fields/stats')
      ]);

      const inventory = inv.status === 'fulfilled' ? inv.value.data : [];
      const stockHistory = stk.status === 'fulfilled' ? stk.value.data : [];
      const sortedInventory = [...inventory].sort((a, b) => a.product_name.localeCompare(b.product_name));
      const lowStockItems = sortedInventory.filter(i => i.quantity < 10);
      setStats({
        totalProducts: sortedInventory.length,
        lowStock: lowStockItems.length,
        recentMovements: stockHistory.slice(0, 5),
        totalMovements: stockHistory.length,
        inventoryItems: sortedInventory,
        lowStockItems,
        seedlingStats: seedlingsRes.status === 'fulfilled' ? seedlingsRes.value.data : {},
        fieldStats: fieldsRes.status === 'fulfilled' ? fieldsRes.value.data : {}
      });
    } catch (e) { 
      setError(e.response?.data?.message || e.message || 'Failed to load dashboard data');
    }
    finally { setIsLoading(false); }
  };

  useEffect(() => {
    fetchData();
  }, []);


  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="bento-card h-40 animate-pulse bg-slate-50" />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <motion.div variants={fadeUp} initial="hidden" animate="visible" className="bento-card border-l-[4px] border-rose-500 bg-rose-50 p-8">
        <div className="flex items-start justify-between">
          <div>
            <h3 className="text-lg font-bold text-rose-900 mb-2">Failed to Load Dashboard</h3>
            <p className="text-sm text-rose-700 mb-4">{error}</p>
            <button
              onClick={fetchData}
              className="px-4 py-2 bg-rose-600 text-white rounded-lg font-bold text-sm hover:bg-rose-700 transition-colors"
            >
              Retry
            </button>
          </div>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div variants={stagger} initial="hidden" animate="visible" className="space-y-8 pb-12">
      {/* Top corner metrics — minimized */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 lg:gap-4">
        <MetricTile title="Total Items" value={stats.totalProducts} icon={Package} accent="bg-emerald-500" small />
        <MetricTile title="Low Stock" value={stats.lowStock} icon={WarningCircle} accent="bg-rose-500" small />
        <MetricTile title="Movements" value={stats.totalMovements} icon={ChartLineUp} accent="bg-slate-500" small />
        <MetricTile title="Seedlings" value={stats.seedlingStats.remaining_seedlings || 0} icon={Package} accent="bg-emerald-500" small />
        <MetricTile title="Fields" value={stats.fieldStats.plot_count || 0} icon={Database} accent="bg-slate-500" small />
      </div>

      <motion.div variants={fadeUp} className="bento-card">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h3 className="text-lg font-bold text-slate-900 tracking-tighter">Seedling Analytical Chart</h3>
            <p className="text-xs text-slate-500 mt-1">Moved into dedicated menu for cleaner dashboard view.</p>
          </div>
          <button type="button" onClick={() => navigate('/seedling-analytical-chart')} className="text-[10px] font-bold uppercase tracking-widest text-slate-600 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 hover:bg-slate-100 transition-colors">
            Open Menu
          </button>
        </div>
      </motion.div>

      {/* Current Stock Balance — clickable cards */}
      <motion.div variants={fadeUp}>
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-lg font-bold text-slate-900 tracking-tighter">Current Stock Balance</h3>
          <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500 bg-slate-50 border border-slate-100 rounded-xl px-3 py-1.5">{stats.totalProducts} items tracked</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {stats.inventoryItems.length > 0 ? stats.inventoryItems.map((item) => (
            <motion.div
              key={item.id}
              onClick={() => navigate('/buy', { state: { productId: item.id } })}
              whileHover={{ scale: 1.02 }}
              className="bento-card p-6 cursor-pointer transition-all hover:shadow-xl"
            >
              <div className="flex items-start justify-between mb-4">
                <div className="flex-1">
                  <h4 className="text-sm font-bold text-slate-900 truncate">{item.product_name}</h4>
                  <p className="text-xs text-slate-400 uppercase tracking-wider mt-1">{item.category}</p>
                </div>
                <div className={clsx('px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-widest border whitespace-nowrap ml-2', item.quantity < 10 ? 'bg-rose-50 text-rose-600 border-rose-100' : 'bg-emerald-50 text-emerald-600 border-emerald-100')}>
                  {item.quantity < 10 ? 'Low' : 'OK'}
                </div>
              </div>
              <div className="flex items-end justify-between">
                <div>
                  <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mb-1">Remaining</p>
                  <p className="text-2xl font-bold text-slate-900 data-font tracking-tighter">{formatQty(item.quantity)}</p>
                </div>
                <p className="text-sm text-slate-500 font-semibold">{item.unit}</p>
              </div>
            </motion.div>
          )) : (
            <div className="col-span-full text-center py-12 text-slate-400">No inventory records yet.</div>
          )}
        </div>
      </motion.div>

      {/* Recent Activity + Critical Alerts — 50/50 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <motion.div
          variants={fadeUp}
          onClick={() => navigate('/stock')}
          className="bento-card cursor-pointer transition-all hover:shadow-xl"
        >
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-bold text-slate-900 tracking-tighter">Recent Activity</h3>
            <div className="flex items-center gap-2"><BreathingDot /><span className="text-[10px] font-bold text-emerald-600 uppercase tracking-widest">Live</span></div>
          </div>
          <div className="space-y-1">
            {stats.recentMovements.length > 0 ? stats.recentMovements.map((m, i) => (
              <div key={i} className="flex items-center gap-4 p-4 rounded-2xl hover:bg-slate-50 transition-colors">
                <div className={clsx("w-9 h-9 rounded-xl flex items-center justify-center", m.type === 'IN' ? 'bg-emerald-50 text-emerald-600' : m.type === 'OUT' ? 'bg-rose-50 text-rose-500' : 'bg-blue-50 text-blue-600')}>
                  {m.type === 'OUT' ? <ArrowDownRight size={18} weight="bold" /> : <ArrowUpRight size={18} weight="bold" />}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-slate-900 truncate">{m.product_name}</p>
                  <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">{m.type} / {m.quantity} units / {m.driver_name || 'No Driver'} / {m.car_plate || 'No Plate'}</p>
                </div>
                <span className="data-font text-[10px] text-slate-400 font-bold tabular-nums">{toDisplayDateTime(m.created_at)}</span>
              </div>
            )) : <p className="text-center py-12 text-slate-400 text-sm">No recent movements logged yet.</p>}
          </div>
        </motion.div>

        <motion.div variants={fadeUp} className="bento-card">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-bold text-slate-900 tracking-tighter">Critical Alerts</h3>
            <span className="px-3 py-1.5 bg-rose-50 text-rose-600 rounded-xl text-[10px] font-bold uppercase tracking-widest border border-rose-100">{stats.lowStock} items</span>
          </div>
          <div className="space-y-4">
            {stats.lowStockItems.length > 0 ? stats.lowStockItems.slice(0, 5).map((item) => (
              <div key={item.id} className="p-5 border-l-[3px] border-rose-500 bg-rose-50/40 rounded-r-2xl">
                <h4 className="font-bold text-slate-900 tracking-tight">{item.product_name}</h4>
                <p className="text-xs text-slate-500 mt-1">Remaining: <span className="data-font font-bold text-rose-600">{formatQty(item.quantity)} {item.unit}</span> (Below threshold: 10)</p>
              </div>
            )) : <p className="text-center py-12 text-slate-400 text-sm">No critical low-stock items right now.</p>}
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
};

export default Dashboard;
