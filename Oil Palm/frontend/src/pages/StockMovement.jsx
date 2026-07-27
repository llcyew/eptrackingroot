import React, { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import { ArrowsLeftRight, ArrowUpRight, ArrowDownRight, Package, Clock, CheckCircle, Info, CalendarBlank, CaretDown, PencilSimple, X, TrashSimple } from '@phosphor-icons/react';
import { motion } from 'framer-motion';
import clsx from 'clsx';
import { useAuthStore } from '../store/authStore';
import DateInput from '../components/DateInput';
import { toApiDate, toDisplayDate, toDisplayDateTime, todayDisplayDate } from '../utils/dateFormat';

const fadeUp = { hidden: { opacity: 0, y: 24 }, visible: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 100, damping: 20 } } };

const StockMovement = () => {
  const { canAccess } = useAuthStore();
  const canEditStock = canAccess('stock_movement', 'edit');
  const canRemoveStock = canAccess('stock_movement', 'remove');
  const [products, setProducts] = useState([]);
  const [history, setHistory] = useState([]);
  const [registers, setRegisters] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [f, setF] = useState({ product_id: '', type: 'OUT', purchase_date: todayDisplayDate(), quantity: '', from_location: '', to_location: '', car_plate: '', driver_name: '' });
  const [proofFile, setProofFile] = useState(null);
  const [editingHistory, setEditingHistory] = useState(null);
  const [historyForm, setHistoryForm] = useState({ purchase_date: '', driver_name: '', car_plate: '', from_location: '', to_location: '' });
  const [isUpdatingHistory, setIsUpdatingHistory] = useState(false);

  const fetchData = async () => {
    const [inv, hist, reg] = await Promise.all([
      axios.get('/api/inventory'),
      axios.get('/api/stock/history'),
      axios.get('/api/registers')
    ]);
    setProducts(inv.data);
    setHistory(hist.data);
    setRegisters(reg.data);
  };
  useEffect(() => { fetchData(); }, []);

  const getRegistersByType = (type) => registers.filter((row) => row.type === type);
  const mergeOptionValues = (...lists) => Array.from(new Set(lists.flat().filter(Boolean)));
  const driverOptions = mergeOptionValues(getRegistersByType('driver').map((row) => row.value), history.map((row) => row.driver_name), f.driver_name, historyForm.driver_name);
  const carPlateOptions = mergeOptionValues(getRegistersByType('car_plate').map((row) => row.value), history.map((row) => row.car_plate), f.car_plate, historyForm.car_plate);
  const locationOptions = mergeOptionValues(
    getRegistersByType('location').map((row) => row.value),
    history.flatMap((row) => [row.from_location, row.to_location]),
    [f.from_location, f.to_location, historyForm.from_location, historyForm.to_location]
  );

  const sortedHistory = useMemo(() => {
    return [...history].sort((a, b) => {
      const aMovementDate = new Date(a.history_timestamp || a.purchase_date || a.created_at || 0).getTime();
      const bMovementDate = new Date(b.history_timestamp || b.purchase_date || b.created_at || 0).getTime();
      if (aMovementDate !== bMovementDate) return bMovementDate - aMovementDate;

      const aCreatedAt = new Date(a.created_at || 0).getTime();
      const bCreatedAt = new Date(b.created_at || 0).getTime();
      if (aCreatedAt !== bCreatedAt) return bCreatedAt - aCreatedAt;

      return Number(b.id || 0) - Number(a.id || 0);
    });
  }, [history]);

  const handleSubmit = async (e) => {
    e.preventDefault(); setIsLoading(true);
    try {
      const purchaseDateApi = toApiDate(f.purchase_date);
      if (!purchaseDateApi) throw new Error('Please select a valid movement date');

      const response = await axios.post('/api/stock/move', { ...f, purchase_date: purchaseDateApi });
      if (proofFile && response.data?.movementId) {
        const formData = new FormData();
        formData.append('movement_id', response.data.movementId);
        formData.append('image', proofFile);
        await axios.post('/api/upload/movement', formData, { headers: { 'Content-Type': 'multipart/form-data' } });
      }
      setProofFile(null);
      setF({ product_id: '', type: 'OUT', purchase_date: todayDisplayDate(), quantity: '', from_location: '', to_location: '', car_plate: '', driver_name: '' });
      fetchData();
    }
    catch (err) { alert(err.response?.data?.message || 'Movement failed'); }
    finally { setIsLoading(false); }
  };

  const openEditHistory = (row) => {
    setEditingHistory(row);
    setHistoryForm({
      product_id: row.product_id || '',
      type: row.type || 'OUT',
      purchase_date: toDisplayDate(row.purchase_date || row.history_timestamp || row.created_at),
      quantity: row.quantity || '',
      driver_name: row.driver_name || '',
      car_plate: row.car_plate || '',
      from_location: row.from_location || '',
      to_location: row.to_location || ''
    });
  };

  const handleUpdateHistory = async (e) => {
    e.preventDefault();
    if (!editingHistory) return;
    setIsUpdatingHistory(true);
    try {
      const purchaseDateApi = toApiDate(historyForm.purchase_date);
      if (!purchaseDateApi) throw new Error('Please select a valid movement date');

      await axios.patch(`/api/stock/history/${editingHistory.id}`, { ...historyForm, purchase_date: purchaseDateApi });
      setEditingHistory(null);
      fetchData();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to update movement history');
    } finally {
      setIsUpdatingHistory(false);
    }
  };

  const handleDeleteHistory = async (row) => {
    if (!canRemoveStock) return;
    if (!window.confirm('Remove this movement history record? Stock will be recalculated.')) return;
    try {
      await axios.delete(`/api/stock/history/${row.id}`);
      if (editingHistory?.id === row.id) setEditingHistory(null);
      fetchData();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to remove movement history');
    }
  };


  return (
    <motion.div variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.08 } } }} initial="hidden" animate="visible" className="grid grid-cols-1 xl:grid-cols-[1fr_2fr] gap-6">
      {/* Form Panel */}
      <motion.div variants={fadeUp} className="space-y-6">
        <div className="bento-card">
          <div className="flex items-center gap-3 mb-8">
            <div className="p-3 bg-emerald-50 text-emerald-600 rounded-2xl border border-emerald-100"><ArrowsLeftRight size={24} weight="bold" /></div>
            <h2 className="text-xl font-bold text-slate-900 tracking-tighter">Log Movement</h2>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 ml-1">Select Product</label>
              <select required className="input-premium" value={f.product_id} onChange={e => setF({ ...f, product_id: e.target.value })}>
                <option value="">Choose a product...</option>
                {products.map(p => <option key={p.id} value={p.id}>{p.product_name} (Stock: {p.quantity})</option>)}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 ml-1">Movement Type</label>
              <div className="grid grid-cols-2 gap-2">
                {['OUT', 'TRANSFER'].map(type => (
                  <button key={type} type="button" onClick={() => setF({ ...f, type })} className={clsx(
                    "px-3 py-2.5 rounded-2xl text-xs font-bold tracking-tight transition-all border active:scale-[0.98]",
                    f.type === type ? "bg-slate-950 text-white border-slate-950 shadow-lg shadow-slate-900/20" : "bg-white text-slate-400 border-slate-100 hover:bg-slate-50"
                  )}>{type}</button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 ml-1">Quantity</label>
              <input required type="number" step="0.01" className="input-premium data-font" placeholder="0.00" value={f.quantity} onChange={e => setF({ ...f, quantity: e.target.value })} />
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 ml-1">Movement Date</label>
              <DateInput required className="input-premium" value={f.purchase_date} onChange={(nextValue) => setF({ ...f, purchase_date: nextValue })} />
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 ml-1">Driver Name</label>
              <select required={f.type !== 'BUY'} disabled={f.type === 'BUY'} className="input-premium" value={f.driver_name} onChange={e => setF({ ...f, driver_name: e.target.value })}>
                <option value="">Select driver...</option>
                {driverOptions.map((value) => <option key={value} value={value}>{value}</option>)}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 ml-1">Transport Car Plate</label>
              <select required={f.type !== 'BUY'} disabled={f.type === 'BUY'} className="input-premium" value={f.car_plate} onChange={e => setF({ ...f, car_plate: e.target.value })}>
                <option value="">Select car plate...</option>
                {carPlateOptions.map((value) => <option key={value} value={value}>{value}</option>)}
              </select>
            </div>

            {f.type === 'TRANSFER' ? (
              <div className="space-y-4">
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 ml-1">From Location</label>
                  <select className="input-premium" value={f.from_location} onChange={e => setF({ ...f, from_location: e.target.value })}>
                    <option value="">Select location...</option>
                    {locationOptions.map((value) => <option key={value} value={value}>{value}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 ml-1">Destination</label>
                  <select className="input-premium" value={f.to_location} onChange={e => setF({ ...f, to_location: e.target.value })}>
                    <option value="">Select location...</option>
                    {locationOptions.map((value) => <option key={value} value={value}>{value}</option>)}
                  </select>
                </div>
              </div>
            ) : (
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 ml-1">Location / Block Ref</label>
                <select className="input-premium" value={f.to_location || f.from_location} onChange={e => setF({ ...f, to_location: e.target.value, from_location: e.target.value })}>
                  <option value="">Select location...</option>
                  {locationOptions.map((value) => <option key={value} value={value}>{value}</option>)}
                </select>
              </div>
            )}

            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 ml-1">Reference Photo</label>
              <input
                type="file"
                accept="image/png,image/jpeg,image/jpg,image/gif,image/webp"
                className="input-premium file:mr-4 file:rounded-xl file:border-0 file:bg-emerald-50 file:px-3 file:py-2 file:text-xs file:font-bold file:uppercase file:tracking-widest file:text-emerald-700"
                onChange={(e) => setProofFile(e.target.files?.[0] || null)}
              />
              <p className="mt-2 text-[11px] text-slate-400">Optional proof image for this movement record.</p>
            </div>

            <button type="submit" disabled={isLoading || !canEditStock} className="btn-premium w-full py-4 text-sm flex items-center justify-center gap-3 mt-4 disabled:opacity-50 disabled:cursor-not-allowed">
              {isLoading ? 'Processing...' : <><CheckCircle size={20} weight="bold" />Complete Movement</>}
            </button>
            {!canEditStock && <p className="text-xs text-amber-600 font-semibold">You have view-only access for Stock Movement.</p>}
          </form>
        </div>

        <div className="p-6 bg-emerald-50/50 border border-emerald-100 rounded-[2rem]">
          <div className="flex items-start gap-4">
            <Info size={20} weight="bold" className="text-emerald-600 mt-0.5 shrink-0" />
            <div>
              <h4 className="font-bold text-emerald-900 text-sm tracking-tight">Auto-Audit Logging</h4>
              <p className="text-xs text-emerald-700/70 leading-relaxed mt-1">Every movement is tracked with your user ID and timestamped for compliance.</p>
            </div>
          </div>
        </div>

      </motion.div>

      {/* History Table */}
      <motion.div variants={fadeUp} className="space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3"><Clock size={22} weight="bold" className="text-slate-400" /><h3 className="text-xl font-bold text-slate-900 tracking-tighter">Movement History</h3></div>
          <button className="flex items-center gap-2 px-4 py-2.5 bg-white border border-slate-100 rounded-2xl text-[10px] font-bold text-slate-500 uppercase tracking-widest hover:bg-slate-50 transition-colors active:scale-[0.98]"><CalendarBlank size={14} weight="bold" />Filter<CaretDown size={12} weight="bold" /></button>
        </div>

        <div className="bento-card p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead><tr className="border-b border-slate-100 text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                <th className="px-8 py-5">Timestamp</th><th className="px-6 py-5">Product</th><th className="px-6 py-5">Type</th><th className="px-6 py-5">Qty</th><th className="px-6 py-5">Invoice / Proof</th><th className="px-6 py-5">Driver</th><th className="px-6 py-5">Car Plate</th><th className="px-6 py-5">Staff</th><th className="px-6 py-5">Route</th><th className="px-6 py-5 text-right">Action</th>
              </tr></thead>
              <tbody className="divide-y divide-slate-50">
                {sortedHistory.map(h => (
                  <tr key={h.id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="px-8 py-5"><p className="text-xs font-bold text-slate-900 data-font tabular-nums">{toDisplayDate(h.history_timestamp || h.created_at)}</p><p className="text-[10px] text-slate-400 data-font">{h.history_timestamp ? 'Movement date' : toDisplayDateTime(h.created_at)}</p></td>
                    <td className="px-6 py-5"><div className="flex items-center gap-2"><Package size={16} weight="duotone" className="text-slate-400" /><p className="text-xs font-bold text-slate-800 tracking-tight">{h.product_name}</p></div></td>
                    <td className="px-6 py-5"><span className={clsx("px-2.5 py-1 rounded-lg text-[9px] font-bold uppercase tracking-widest", h.type === 'BUY' || h.type === 'IN' ? 'bg-emerald-50 text-emerald-600 border border-emerald-100' : h.type === 'OUT' ? 'bg-rose-50 text-rose-500 border border-rose-100' : 'bg-blue-50 text-blue-600 border border-blue-100')}>{h.type === 'IN' ? 'BUY' : h.type}</span></td>
                    <td className="px-6 py-5 text-xs font-bold text-slate-900 data-font tabular-nums">{h.quantity}</td>
                    <td className="px-6 py-5">
                      <div className="space-y-2">
                        <p className="text-xs font-bold text-slate-700">{h.invoice_number || '-'}</p>
                        {h.proof_image_path ? (
                          <a href={h.proof_image_path} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-emerald-600 hover:text-emerald-700">
                            Proof Image
                          </a>
                        ) : (
                          <p className="text-[10px] text-slate-400 uppercase tracking-widest">No proof</p>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-5 text-xs text-slate-700 font-bold">{h.driver_name || '-'}</td>
                    <td className="px-6 py-5 text-xs text-slate-700 font-bold data-font">{h.car_plate || '-'}</td>
                    <td className="px-6 py-5 text-xs text-slate-500 font-bold">@{h.staff_name}</td>
                    <td className="px-6 py-5 text-[10px] text-slate-400 data-font">{h.from_location || '-'} {h.to_location ? `> ${h.to_location}` : ''}</td>
                    <td className="px-6 py-5 text-right">
                      <div className="flex justify-end gap-2">
                        {canEditStock && (
                          <button onClick={() => openEditHistory(h)} className="px-3 py-2 text-xs font-bold uppercase tracking-widest text-emerald-700 bg-emerald-50 border border-emerald-100 rounded-xl hover:bg-emerald-100 transition-colors inline-flex items-center gap-1.5">
                            <PencilSimple size={14} weight="bold" />Edit
                          </button>
                        )}
                        {canRemoveStock && (
                          <button onClick={() => handleDeleteHistory(h)} className="px-3 py-2 text-xs font-bold uppercase tracking-widest text-rose-600 bg-rose-50 border border-rose-100 rounded-xl hover:bg-rose-100 transition-colors inline-flex items-center gap-1.5">
                            <TrashSimple size={14} weight="bold" />Remove
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {sortedHistory.length === 0 && <tr><td colSpan="10" className="py-24 text-center text-slate-400 text-sm font-medium">No history available yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>

        {editingHistory && (
          <div className="fixed inset-0 z-[70] bg-slate-950/30 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white w-full max-w-lg rounded-[2rem] shadow-2xl border border-slate-100 overflow-hidden">
              <div className="px-8 py-6 border-b border-slate-100 flex items-center justify-between">
                <h4 className="text-lg font-bold tracking-tighter text-slate-900">Edit Movement History</h4>
                <button onClick={() => setEditingHistory(null)} className="p-2 rounded-xl hover:bg-slate-50 text-slate-400"><X size={18} weight="bold" /></button>
              </div>
              <form onSubmit={handleUpdateHistory} className="p-8 space-y-4">
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 ml-1">Product</label>
                  <select required className="input-premium" value={historyForm.product_id || ''} onChange={(e) => setHistoryForm({ ...historyForm, product_id: e.target.value })}>
                    <option value="">Choose product...</option>
                    {products.map((p) => <option key={p.id} value={p.id}>{p.product_name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 ml-1">Movement Type</label>
                  <select required className="input-premium" value={historyForm.type || 'OUT'} onChange={(e) => setHistoryForm({ ...historyForm, type: e.target.value })}>
                    <option value="BUY">BUY</option>
                    <option value="OUT">OUT</option>
                    <option value="TRANSFER">TRANSFER</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 ml-1">Movement Date</label>
                  <DateInput required className="input-premium" value={historyForm.purchase_date || ''} onChange={(nextValue) => setHistoryForm({ ...historyForm, purchase_date: nextValue })} />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 ml-1">Quantity</label>
                  <input required type="number" step="0.01" className="input-premium data-font" value={historyForm.quantity || ''} onChange={(e) => setHistoryForm({ ...historyForm, quantity: e.target.value })} />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 ml-1">Driver Name</label>
                  <select required={historyForm.type !== 'BUY'} disabled={historyForm.type === 'BUY'} className="input-premium" value={historyForm.driver_name || ''} onChange={(e) => setHistoryForm({ ...historyForm, driver_name: e.target.value })}>
                    <option value="">Select driver...</option>
                    {driverOptions.map((value) => <option key={value} value={value}>{value}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 ml-1">Car Plate</label>
                  <select required={historyForm.type !== 'BUY'} disabled={historyForm.type === 'BUY'} className="input-premium" value={historyForm.car_plate || ''} onChange={(e) => setHistoryForm({ ...historyForm, car_plate: e.target.value })}>
                    <option value="">Select car plate...</option>
                    {carPlateOptions.map((value) => <option key={value} value={value}>{value}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 ml-1">From Location</label>
                  <select className="input-premium" value={historyForm.from_location || ''} onChange={(e) => setHistoryForm({ ...historyForm, from_location: e.target.value })}>
                    <option value="">Select location...</option>
                    {locationOptions.map((value) => <option key={value} value={value}>{value}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 ml-1">To Location</label>
                  <select className="input-premium" value={historyForm.to_location || ''} onChange={(e) => setHistoryForm({ ...historyForm, to_location: e.target.value })}>
                    <option value="">Select location...</option>
                    {locationOptions.map((value) => <option key={value} value={value}>{value}</option>)}
                  </select>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  {canRemoveStock && <button type="button" onClick={() => handleDeleteHistory(editingHistory)} className="px-4 py-2 text-xs font-bold uppercase tracking-widest text-rose-600 bg-rose-50 border border-rose-100 rounded-xl hover:bg-rose-100 transition-colors">Remove</button>}
                  <button type="button" onClick={() => setEditingHistory(null)} className="px-4 py-2 text-xs font-bold uppercase tracking-widest text-slate-600 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors">Cancel</button>
                  <button type="submit" disabled={isUpdatingHistory} className="px-4 py-2 text-xs font-bold uppercase tracking-widest text-emerald-700 bg-emerald-50 border border-emerald-100 rounded-xl hover:bg-emerald-100 transition-colors disabled:opacity-50">{isUpdatingHistory ? 'Saving...' : 'Save Changes'}</button>
                </div>
              </form>
            </div>
          </div>
        )}
      </motion.div>
    </motion.div>
  );
};

export default StockMovement;
