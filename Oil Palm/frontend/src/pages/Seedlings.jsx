import React, { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { motion } from 'framer-motion';
import { ArrowDown, ArrowUp, WarningCircle } from '@phosphor-icons/react';
import { useAuthStore } from '../store/authStore';
import { useModuleStore } from '../store/moduleStore';
import DateInput from '../components/DateInput';
import { ErrorToast } from '../components/ErrorToast';
import { toApiDate, toDisplayDate, todayDisplayDate } from '../utils/dateFormat';

const fadeUp = {
  hidden: { opacity: 0, y: 16 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { type: 'spring', stiffness: 100, damping: 20 }
  }
};

const Seedlings = () => {
  const { canAccess } = useAuthStore();
  const { isModuleEnabled } = useModuleStore();
  const canEdit = canAccess('seedling_tracking', 'edit');

  const [stats, setStats] = useState({
    total_in_stock: 0,
    variety_count: 0,
    planting_count: 0
  });
  const [stock, setStock] = useState([]);
  const [plots, setPlots] = useState([]);
  const [seedlingSuppliers, setSeedlingSuppliers] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [anomalies, setAnomalies] = useState({ total_anomalies: 0, anomalies: [] });

  const [inForm, setInForm] = useState({ received_date: todayDisplayDate(), supplier: '', over: '', shortage: '', received_quantity: '', notes: '' });
  const [outForm, setOutForm] = useState({ plot_id: '', quantity: '', date: todayDisplayDate() });

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  
  const [editingRowId, setEditingRowId] = useState(null);
  const [editForm, setEditForm] = useState({ date: '', quantity: '', plot_id: '', notes: '' });
  const [isUpdatingRow, setIsUpdatingRow] = useState(false);

  const fetchData = async () => {
    setIsLoading(true);
    setError(null);

    try {
      const overviewRes = await axios.get('/api/seedlings/overview');
      const overview = overviewRes.data || {};

      setStats(overview.stats || {});
      setStock(overview.stock || []);
      setPlots(overview.plots || []);
      setSeedlingSuppliers(overview.seedlingSuppliers || []);
      setTransactions(overview.transactions || []);
      setAnomalies(overview.anomalies || { total_anomalies: 0, anomalies: [] });
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load seedling data');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isModuleEnabled('Seedling Tracking')) {
      fetchData();
    } else {
      setIsLoading(false);
    }
  }, [isModuleEnabled]);

  const plotOptions = useMemo(
    () => plots.map((plot) => ({
      value: plot.id,
      label: `${plot.estate_name} / ${plot.block_name} / ${plot.name}`
    })),
    [plots]
  );

  const totalStock = useMemo(
    () => stock.reduce((sum, item) => sum + (Number(item.quantity_in_stock) || 0), 0),
    [stock]
  );

  const calculatedInTotal = useMemo(() => {
    const ordered = Math.round(Number(inForm.received_quantity || 0));
    const over = Math.round(Number(inForm.over || 0));
    const shortage = Math.round(Number(inForm.shortage || 0));
    if (!Number.isFinite(ordered) || !Number.isFinite(over) || !Number.isFinite(shortage)) return 0;
    return Math.round(ordered + over - shortage);
  }, [inForm.received_quantity, inForm.over, inForm.shortage]);

  const transactionRows = useMemo(() => {
    const rows = Array.isArray(transactions) ? transactions : [];
    return [...rows].sort((a, b) => new Date(String(b.created_at || '')).getTime() - new Date(String(a.created_at || '')).getTime());
  }, [transactions]);

  const getQuantity = (entry) => {
    const raw = Number(entry?.quantity_change ?? entry?.quantity ?? entry?.received_quantity ?? 0);
    if (!Number.isFinite(raw)) return 0;
    return Math.abs(raw);
  };

  const getInQty = (entry) => {
    const txType = String(entry?.transaction_type || '').toUpperCase();
    return ['IN', 'RESTOCK', 'CREATE_BATCH'].includes(txType) ? getQuantity(entry) : 0;
  };

  const getOutQty = (entry) => {
    const txType = String(entry?.transaction_type || '').toUpperCase();
    return ['OUT', 'PLANT'].includes(txType) ? getQuantity(entry) : 0;
  };

  const getPlotName = (plotId) => {
    if (!plotId) return '-';
    const plot = plots.find(p => p.id === plotId);
    return plot ? `${plot.name} (${plot.section || 'N/A'})` : '-';
  };

  const getTransactionPlotLabel = (entry) => {
    if (entry?.plot_name) {
      const estate = entry.estate_name || '-';
      const block = entry.block_name || '-';
      return `${entry.plot_name} (${estate} / ${block})`;
    }

    // Fallback for old payloads: map planting_record.id -> known plots list.
    return getPlotName(entry?.plot_id);
  };

  const getSource = (entry) => {
    const notes = String(entry?.notes || '');
    const supplierMatch = notes.match(/Supplier:\s*([^|]+)/i);
    if (supplierMatch?.[1]) return supplierMatch[1].trim();
    if (entry?.username) return entry.username;
    return '-';
  };

  const ledgerMonths = useMemo(() => {
    const rows = Array.isArray(transactions) ? [...transactions] : [];
    const txAsc = rows.sort((a, b) => new Date(String(a.created_at || '')).getTime() - new Date(String(b.created_at || '')).getTime());
    const monthMap = new Map();

    txAsc.forEach((entry) => {
      const dateText = String(entry.created_at || '');
      const monthKey = dateText.slice(0, 7);
      if (!monthKey || monthKey.length !== 7) return;
      const monthData = monthMap.get(monthKey) || [];
      monthData.push(entry);
      monthMap.set(monthKey, monthData);
    });

    const monthKeys = Array.from(monthMap.keys()).sort((a, b) => a.localeCompare(b));
    let carryBalance = 0;
    const months = [];

    monthKeys.forEach((monthKey) => {
      const monthEntries = monthMap.get(monthKey) || [];
      let runningBalance = carryBalance;
      let monthIn = 0;
      let monthOut = 0;

      const openingRow = {
        id: `open-${monthKey}`,
        date: `${monthKey}-01`,
        source: 'Balance B/F',
        inQty: carryBalance > 0 ? carryBalance : 0,
        outQty: 0,
        balance: carryBalance,
        user: '-',
        details: carryBalance > 0 ? `Brought forward from previous month: ${carryBalance}` : 'Opening balance',
        isOpening: true
      };

      const transactionRowsForMonth = monthEntries.map((entry) => {
        const inQty = getInQty(entry);
        const outQty = getOutQty(entry);
        runningBalance = runningBalance + inQty - outQty;
        monthIn += inQty;
        monthOut += outQty;

        return {
          id: entry.id,
          date: entry.created_at,
          source: getSource(entry),
          inQty,
          outQty,
          balance: runningBalance,
          user: entry.username || '-',
          plot_id: entry.plot_id || null,
          plot_name: getTransactionPlotLabel(entry),
          details: String(entry.notes || '-').trim() || '-',
          isOpening: false
        };
      });

      const closingRow = {
        id: `close-${monthKey}`,
        date: `${monthKey}-31`,
        source: 'Month Closing',
        inQty: 0,
        outQty: 0,
        balance: runningBalance,
        user: '-',
        details: `Closing balance for ${monthKey}`,
        isClosing: true
      };

      months.push({
        monthKey,
        openingBalance: carryBalance,
        monthIn,
        monthOut,
        closingBalance: runningBalance,
        rows: [openingRow, ...transactionRowsForMonth, closingRow]
      });

      // Bring forward only when there is remaining balance.
      carryBalance = runningBalance > 0 ? runningBalance : 0;
    });

    return months.sort((a, b) => b.monthKey.localeCompare(a.monthKey));
  }, [transactions]);

  const handleRecordIn = async (event) => {
    event.preventDefault();
    if (!canEdit) return;

    try {
      const receivedDateApi = toApiDate(inForm.received_date);
      if (!receivedDateApi) {
        setError('Please select a valid received date');
        return;
      }

      await axios.post('/api/seedlings/in', {
        received_date: receivedDateApi,
        supplier: inForm.supplier,
        over: inForm.over || 0,
        shortage: inForm.shortage || 0,
        received_quantity: inForm.received_quantity,
        notes: inForm.notes
      });
      setInForm({ received_date: todayDisplayDate(), supplier: '', over: '', shortage: '', received_quantity: '', notes: '' });
      setSuccess('Seedling buy-in recorded');
      await fetchData();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to record seedlings in');
    }
  };

  const handleRecordOut = async (event) => {
    event.preventDefault();
    if (!canEdit) return;

    try {
      const outDateApi = toApiDate(outForm.date);
      if (!outDateApi) {
        setError('Please select a valid date');
        return;
      }

      await axios.post('/api/seedlings/out', {
        plot_id: outForm.plot_id,
        quantity: outForm.quantity,
        date: outDateApi
      });
      setOutForm({ plot_id: '', quantity: '', date: todayDisplayDate() });
      setSuccess('Seedlings out recorded');
      await fetchData();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to record seedlings out');
    }
  };

  const handleStartEdit = (row) => {
    if (!canEdit || row.isOpening || row.isClosing) return;
    setEditingRowId(row.id);
    setEditForm({ date: toDisplayDate(row.date), quantity: Math.abs(row.inQty || row.outQty), plot_id: row.plot_id || '', notes: row.details });
  };

  const handleSaveEdit = async () => {
    if (!editingRowId) return;
    setIsUpdatingRow(true);

    try {
      if (!editForm.date) {
        setError('Date is required');
        setIsUpdatingRow(false);
        return;
      }

      const apiDate = toApiDate(editForm.date);
      if (!apiDate) {
        setError('Invalid date format');
        setIsUpdatingRow(false);
        return;
      }

      if (!editForm.plot_id) {
        setError('Plot is required');
        setIsUpdatingRow(false);
        return;
      }

      const quantity = Math.max(0, parseInt(editForm.quantity) || 0);
      if (quantity <= 0) {
        setError('Quantity must be greater than 0');
        setIsUpdatingRow(false);
        return;
      }

      await axios.patch(`/api/seedlings/transactions/${editingRowId}`, {
        date: apiDate,
        quantity,
        plot_id: parseInt(editForm.plot_id),
        notes: editForm.notes
      });
      setSuccess('Transaction updated');
      setEditingRowId(null);
      setEditForm({ date: '', quantity: '', plot_id: '', notes: '' });
      await fetchData();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update transaction');
    } finally {
      setIsUpdatingRow(false);
    }
  };

  const handleCancelEdit = () => {
    setEditingRowId(null);
    setEditForm({ date: '', quantity: '', plot_id: '', notes: '' });
  };

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bento-card h-64 animate-pulse bg-slate-50" />
        <div className="bento-card h-64 animate-pulse bg-slate-50" />
      </div>
    );
  }

  return (
    <>
      <motion.div
        variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.08 } } }}
        initial="hidden"
        animate="visible"
        className="space-y-6 pb-12"
      >
        {anomalies.total_anomalies > 0 && (
          <motion.div variants={fadeUp} className="p-3 rounded-2xl bg-red-50 border-2 border-red-200 flex items-start gap-2.5">
            <WarningCircle size={24} weight="bold" className="text-red-600 flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-red-900">Supply Discrepancies Detected</p>
              <p className="text-sm text-red-800 mt-1">{anomalies.total_anomalies} order(s) have over or under supply.</p>
            </div>
          </motion.div>
        )}

        <motion.div variants={fadeUp} className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bento-card p-4"><p className="text-[10px] uppercase tracking-widest text-slate-400 font-bold">In Stock</p><p className="mt-2 text-2xl font-bold text-emerald-600">{stats.total_in_stock ?? totalStock}</p></div>
          <div className="bento-card p-4"><p className="text-[10px] uppercase tracking-widest text-slate-400 font-bold">Varieties</p><p className="mt-2 text-2xl font-bold text-slate-900">{stats.variety_count || 0}</p></div>
          <div className="bento-card p-4"><p className="text-[10px] uppercase tracking-widest text-slate-400 font-bold">Anomalies</p><p className="mt-2 text-2xl font-bold text-rose-600">{anomalies.total_anomalies || 0}</p></div>
          <div className="bento-card p-4"><p className="text-[10px] uppercase tracking-widest text-slate-400 font-bold">Plantings</p><p className="mt-2 text-2xl font-bold text-slate-900">{stats.planting_count || 0}</p></div>
        </motion.div>

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          <motion.div variants={fadeUp} className="bento-card">
            <div className="flex items-center gap-3 mb-6">
              <div className="p-3 bg-sky-50 text-sky-600 rounded-2xl border border-sky-100"><ArrowDown size={22} weight="bold" /></div>
              <h2 className="text-xl font-bold text-slate-900 tracking-tighter">Seedlings Buy In</h2>
            </div>
            <form className="space-y-4" onSubmit={handleRecordIn}>
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 ml-1">Received Date</label>
                <DateInput required className="input-premium" value={inForm.received_date} onChange={(nextValue) => setInForm({ ...inForm, received_date: nextValue })} />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 ml-1">Supplier</label>
                <select className="input-premium" value={inForm.supplier} onChange={(e) => setInForm({ ...inForm, supplier: e.target.value })}>
                  <option value="">Select seedling supplier...</option>
                  {seedlingSuppliers.map((sup) => (
                    <option key={sup.id} value={sup.value}>{sup.value}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 ml-1">Ordered Quantity (DO)</label>
                <input required type="number" min="1" step="1" className="input-premium data-font" value={inForm.received_quantity} onChange={(e) => setInForm({ ...inForm, received_quantity: e.target.value })} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 ml-1">Over</label>
                  <input type="number" min="0" step="1" className="input-premium data-font" value={inForm.over} onChange={(e) => setInForm({ ...inForm, over: e.target.value })} placeholder="0" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 ml-1">Shortage</label>
                  <input type="number" min="0" step="1" className="input-premium data-font" value={inForm.shortage} onChange={(e) => setInForm({ ...inForm, shortage: e.target.value })} placeholder="0" />
                </div>
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 ml-1">Total Amount (Auto)</label>
                <input type="number" className="input-premium data-font" value={Number.isFinite(calculatedInTotal) ? calculatedInTotal : 0} readOnly disabled />
                <p className="text-[11px] text-slate-500 mt-1">Calculated as DO quantity + over - shortage.</p>
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 ml-1">Notes</label>
                <textarea className="input-premium min-h-[88px]" value={inForm.notes} onChange={(e) => setInForm({ ...inForm, notes: e.target.value })} />
              </div>
              <button type="submit" disabled={!canEdit} className="btn-premium w-full py-3 text-sm flex items-center justify-center gap-2 disabled:opacity-50"><ArrowDown size={16} weight="bold" />Record In</button>
            </form>
          </motion.div>

          <motion.div variants={fadeUp} className="bento-card">
            <div className="flex items-center gap-3 mb-6">
              <div className="p-3 bg-amber-50 text-amber-600 rounded-2xl border border-amber-100"><ArrowUp size={22} weight="bold" /></div>
              <h2 className="text-xl font-bold text-slate-900 tracking-tighter">Seedlings Out</h2>
            </div>
            <form className="space-y-4" onSubmit={handleRecordOut}>
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 ml-1">Plot</label>
                <select required className="input-premium" value={outForm.plot_id} onChange={(e) => setOutForm({ ...outForm, plot_id: e.target.value })}>
                  <option value="">Select plot...</option>
                  {plotOptions.map((plot) => (
                    <option key={plot.value} value={plot.value}>{plot.label}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 ml-1">Quantity</label>
                  <input required type="number" min="1" step="1" className="input-premium data-font" value={outForm.quantity} onChange={(e) => setOutForm({ ...outForm, quantity: e.target.value })} />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 ml-1">Date</label>
                  <DateInput required className="input-premium" value={outForm.date} onChange={(nextValue) => setOutForm({ ...outForm, date: nextValue })} />
                </div>
              </div>
              <button type="submit" disabled={!canEdit} className="btn-premium w-full py-3 text-sm flex items-center justify-center gap-2 disabled:opacity-50"><ArrowUp size={16} weight="bold" />Record Out</button>
            </form>
          </motion.div>
        </div>

        <motion.div variants={fadeUp} className="bento-card">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-bold text-slate-900 tracking-tighter">Transaction Details (In & Out)</h3>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500 bg-slate-50 border border-slate-100 rounded-xl px-2.5 py-1">
                {transactionRows.length} transactions
              </span>
              {editingRowId && (
                <button
                  onClick={handleCancelEdit}
                  className="px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-slate-600 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors"
                >
                  Cancel Edit
                </button>
              )}
            </div>
          </div>

          <div className="overflow-auto rounded-2xl border border-slate-100" style={{ overscrollBehavior: 'contain' }}>
            <table className="w-full min-w-[1280px] text-left">
              <thead>
                <tr className="bg-white sticky top-0 z-10 border-b border-slate-100 text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                  <th className="px-2 py-1.5">Date</th>
                  <th className="px-2 py-1.5">Plot</th>
                  <th className="px-2 py-1.5">Source</th>
                  <th className="px-2 py-1.5">In</th>
                  <th className="px-2 py-1.5">Out</th>
                  <th className="px-2 py-1.5">Balance</th>
                  <th className="px-2 py-1.5">Status</th>
                  <th className="px-2 py-1.5">User</th>
                  <th className="px-2 py-1.5">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50 bg-white">
                {ledgerMonths.map((month) => (
                  <React.Fragment key={month.monthKey}>
                    <tr className="bg-slate-100/70">
                      <td colSpan="9" className="px-2 py-2 text-[11px] font-bold uppercase tracking-widest text-slate-600">
                        {month.monthKey} | Opening: {month.openingBalance} | In: {month.monthIn} | Out: {month.monthOut} | Closing: {month.closingBalance}
                      </td>
                    </tr>
                    <tr className="bg-slate-50 border-b border-slate-100 text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                      <td className="px-2 py-1.5">Date</td>
                      <td className="px-2 py-1.5">Plot</td>
                      <td className="px-2 py-1.5">Source</td>
                      <td className="px-2 py-1.5">In</td>
                      <td className="px-2 py-1.5">Out</td>
                      <td className="px-2 py-1.5">Balance</td>
                      <td className="px-2 py-1.5">Status</td>
                      <td className="px-2 py-1.5">User</td>
                      <td className="px-2 py-1.5">Action</td>
                    </tr>
                    {month.rows.map((row) => (
                      <tr key={row.id} className={row.isOpening ? 'bg-sky-50/40' : row.isClosing ? 'bg-indigo-50/40' : row.inQty > 0 ? 'bg-emerald-50/30' : row.outQty > 0 ? 'bg-amber-50/30' : 'bg-white'}>
                        {editingRowId === row.id ? (
                          <>
                            <td className="px-2 py-1.5 text-xs font-semibold text-slate-700 whitespace-nowrap">
                              <DateInput
                                value={editForm.date}
                                onChange={(val) => setEditForm({ ...editForm, date: val })}
                                className="w-24 px-2 py-1 border border-slate-300 rounded text-xs"
                              />
                            </td>
                            <td className="px-2 py-1.5 text-xs text-slate-600 whitespace-nowrap">
                              <select
                                value={editForm.plot_id || ''}
                                onChange={(e) => setEditForm({ ...editForm, plot_id: e.target.value })}
                                className="w-32 px-2 py-1 border border-slate-300 rounded text-xs"
                              >
                                <option value="">Select Plot</option>
                                {plots.map((plot) => (
                                  <option key={plot.id} value={plot.id}>
                                    {plot.name} ({plot.section || 'N/A'})
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="px-2 py-1.5 text-xs text-slate-600 whitespace-nowrap">{row.source}</td>
                            <td className="px-2 py-1.5 text-xs data-font font-bold text-emerald-700 whitespace-nowrap">
                              {row.inQty > 0 && (
                                <input
                                  type="number"
                                  min="0"
                                  value={editForm.quantity || 0}
                                  onChange={(e) => setEditForm({ ...editForm, quantity: parseInt(e.target.value) || 0 })}
                                  className="w-16 px-2 py-1 border border-slate-300 rounded text-xs"
                                />
                              )}
                              {row.inQty === 0 && '-'}
                            </td>
                            <td className="px-2 py-1.5 text-xs data-font font-bold text-amber-700 whitespace-nowrap">
                              {row.outQty > 0 && (
                                <input
                                  type="number"
                                  min="0"
                                  value={editForm.quantity || 0}
                                  onChange={(e) => setEditForm({ ...editForm, quantity: parseInt(e.target.value) || 0 })}
                                  className="w-16 px-2 py-1 border border-slate-300 rounded text-xs"
                                />
                              )}
                              {row.outQty === 0 && '-'}
                            </td>
                            <td className="px-2 py-1.5 text-xs data-font font-bold text-slate-800 whitespace-nowrap">{row.balance}</td>
                            <td className="px-2 py-1.5">
                              <span className={row.balance < 0
                                ? 'px-2 py-1 rounded-md text-[10px] font-bold uppercase tracking-widest border bg-rose-50 text-rose-700 border-rose-200'
                                : 'px-2 py-1 rounded-md text-[10px] font-bold uppercase tracking-widest border bg-emerald-50 text-emerald-700 border-emerald-200'}
                              >
                                {row.balance < 0 ? 'ERROR' : 'OK'}
                              </span>
                            </td>
                            <td className="px-2 py-1.5 text-xs text-slate-600 whitespace-nowrap">{row.user}</td>
                            <td className="px-2 py-1.5 text-xs whitespace-nowrap flex gap-1">
                              <button
                                onClick={() => handleSaveEdit(row.id)}
                                disabled={isUpdatingRow}
                                className="px-2 py-1 text-[10px] font-bold uppercase tracking-widest text-white bg-emerald-600 rounded hover:bg-emerald-700 transition-colors disabled:opacity-50"
                              >
                                Save
                              </button>
                              <button
                                onClick={handleCancelEdit}
                                disabled={isUpdatingRow}
                                className="px-2 py-1 text-[10px] font-bold uppercase tracking-widest text-slate-600 bg-white border border-slate-200 rounded hover:bg-slate-50 transition-colors disabled:opacity-50"
                              >
                                Cancel
                              </button>
                            </td>
                          </>
                        ) : (
                          <>
                            <td className="px-2 py-1.5 text-xs font-semibold text-slate-700 whitespace-nowrap">{toDisplayDate(row.date)}</td>
                            <td className="px-2 py-1.5 text-xs text-slate-600 whitespace-nowrap">{row.plot_name}</td>
                            <td className="px-2 py-1.5 text-xs text-slate-600 whitespace-nowrap">{row.source}</td>
                            <td className="px-2 py-1.5 text-xs data-font font-bold text-emerald-700 whitespace-nowrap">{row.inQty > 0 ? row.inQty : '-'}</td>
                            <td className="px-2 py-1.5 text-xs data-font font-bold text-amber-700 whitespace-nowrap">{row.outQty > 0 ? row.outQty : '-'}</td>
                            <td className="px-2 py-1.5 text-xs data-font font-bold text-slate-800 whitespace-nowrap">{row.balance}</td>
                            <td className="px-2 py-1.5">
                              <span className={row.balance < 0
                                ? 'px-2 py-1 rounded-md text-[10px] font-bold uppercase tracking-widest border bg-rose-50 text-rose-700 border-rose-200'
                                : 'px-2 py-1 rounded-md text-[10px] font-bold uppercase tracking-widest border bg-emerald-50 text-emerald-700 border-emerald-200'}
                              >
                                {row.balance < 0 ? 'ERROR' : 'OK'}
                              </span>
                            </td>
                            <td className="px-2 py-1.5 text-xs text-slate-600 whitespace-nowrap">{row.user}</td>
                            <td className="px-2 py-1.5 text-xs whitespace-nowrap">
                              {!row.isOpening && !row.isClosing && (
                                <button
                                  onClick={() => handleStartEdit(row)}
                                  className="px-2 py-1 text-[10px] font-bold uppercase tracking-widest text-slate-600 bg-white border border-slate-200 rounded hover:bg-slate-50 transition-colors"
                                >
                                  Edit
                                </button>
                              )}
                            </td>
                          </>
                        )}
                      </tr>
                    ))}
                    <tr className="h-3 bg-white border-b-4 border-slate-200">
                      <td colSpan="9"></td>
                    </tr>
                  </React.Fragment>
                ))}
                {!ledgerMonths.length && (
                  <tr>
                    <td colSpan="9" className="px-3 py-7 text-center text-sm text-slate-400">No transaction data found.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </motion.div>

      </motion.div>

      <ErrorToast message={error} onDismiss={() => setError(null)} />
      <ErrorToast message={success} onDismiss={() => setSuccess(null)} />
    </>
  );
};

export default Seedlings;
