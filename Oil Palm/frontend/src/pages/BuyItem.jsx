import React, { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { useLocation } from 'react-router-dom';
import { Package, CalendarBlank, PlusCircle, WarningCircle, CheckCircle, ArrowUpRight } from '@phosphor-icons/react';
import { motion } from 'framer-motion';
import clsx from 'clsx';
import { useAuthStore } from '../store/authStore';
import { ErrorToast } from '../components/ErrorToast';
import DateInput from '../components/DateInput';
import { toApiDate, todayDisplayDate } from '../utils/dateFormat';

const fadeUp = { hidden: { opacity: 0, y: 24 }, visible: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 100, damping: 20 } } };

const BuyItem = () => {
  const location = useLocation();
  const { canAccess } = useAuthStore();
  const canEditStock = canAccess('stock_movement', 'edit');
  const [products, setProducts] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [form, setForm] = useState({ product_id: '', purchase_date: todayDisplayDate(), invoice_number: '', supplier: '', quantity: '' });
  const [isLoading, setIsLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  const fetchProducts = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [invRes, suppRes] = await Promise.all([
        axios.get('/api/inventory'),
        axios.get('/api/registers?type=supplier')
      ]);
      setProducts(invRes.data);
      setSuppliers(suppRes.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load data');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts();
  }, []);

  useEffect(() => {
    const productId = location.state?.productId;
    if (productId) {
      setForm((current) => ({ ...current, product_id: String(productId) }));
    }
  }, [location.state]);

  const selectedProduct = useMemo(
    () => products.find((item) => String(item.id) === String(form.product_id)),
    [products, form.product_id]
  );

  const amount = Number(form.quantity || 0);
  const currentStock = Number(selectedProduct?.quantity || 0);
  const projectedStock = currentStock + (Number.isFinite(amount) ? amount : 0);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!canEditStock) return;
    if (!form.product_id || !form.purchase_date || !form.quantity) {
      setError('Select a product, purchase date, and amount');
      return;
    }

    const purchaseDateApi = toApiDate(form.purchase_date);
    if (!purchaseDateApi) {
      setError('Please select a valid purchase date');
      return;
    }

    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      await axios.post('/api/stock/buy', { ...form, purchase_date: purchaseDateApi });

      setSuccess('Purchase recorded and stock updated successfully');
      setForm((prev) => ({ ...prev, quantity: '' }));
      await fetchProducts();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to record purchase');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <motion.div variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.08 } } }} initial="hidden" animate="visible" className="grid grid-cols-1 xl:grid-cols-[1fr_1.2fr] gap-6">
        <motion.div variants={fadeUp} className="space-y-6">
          <div className="bento-card">
            <div className="flex items-center gap-3 mb-8">
              <div className="p-3 bg-emerald-50 text-emerald-600 rounded-2xl border border-emerald-100"><PlusCircle size={24} weight="bold" /></div>
              <div>
                <h2 className="text-xl font-bold text-slate-900 tracking-tighter">Buy Item</h2>
                <p className="text-xs text-slate-400 font-medium mt-1">Add stock using purchase date, product, and amount.</p>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 ml-1">Item Description</label>
                <select required className="input-premium" value={form.product_id} onChange={(e) => setForm({ ...form, product_id: e.target.value })}>
                  <option value="">Choose from inventory...</option>
                  {products.map((product) => (
                    <option key={product.id} value={product.id}>
                      {product.product_name} - {product.category}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 ml-1">Date Purchase</label>
                  <div className="relative">
                    <CalendarBlank size={18} weight="bold" className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                    <DateInput required className="input-premium pl-11" value={form.purchase_date} onChange={(nextValue) => setForm({ ...form, purchase_date: nextValue })} />
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 ml-1">Amount</label>
                  <input required type="number" min="0.01" step="0.01" className="input-premium data-font" placeholder="0.00" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 ml-1">Invoice Number</label>
                <input
                  type="text"
                  className="input-premium"
                  placeholder="e.g. INV-2026-001"
                  value={form.invoice_number}
                  onChange={(e) => setForm({ ...form, invoice_number: e.target.value })}
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 ml-1">Supplier</label>
                <select className="input-premium" value={form.supplier} onChange={(e) => setForm({ ...form, supplier: e.target.value })}>
                  <option value="">Select or manage in Registry Master...</option>
                  {suppliers.map((sup) => (
                    <option key={sup.id} value={sup.value}>{sup.value}</option>
                  ))}
                </select>
              </div>

              <button type="submit" disabled={submitting || !canEditStock} className="btn-premium w-full py-4 text-sm flex items-center justify-center gap-3 mt-2 disabled:opacity-50 disabled:cursor-not-allowed">
                {submitting ? 'Saving...' : <><CheckCircle size={20} weight="bold" />Record Purchase</>}
              </button>

              {!canEditStock && <p className="text-xs text-amber-600 font-semibold">You have view-only access for buying stock.</p>}
            </form>
          </div>

          {success && (
            <motion.div variants={fadeUp} className="bento-card border-l-[4px] border-emerald-500 bg-emerald-50">
              <p className="text-sm font-bold text-emerald-800">{success}</p>
            </motion.div>
          )}

          {selectedProduct && (
            <div className="bento-card border-l-[4px] border-emerald-500">
              <div className="flex items-center gap-3 mb-4">
                <Package size={20} weight="bold" className="text-emerald-600" />
                <h3 className="font-bold text-slate-900 tracking-tighter">Inventory Snapshot</h3>
              </div>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-[10px] uppercase tracking-widest font-bold text-slate-400">Current Stock</p>
                  <p className="mt-1 text-lg font-bold text-slate-900 data-font">{currentStock} {selectedProduct.unit}</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-widest font-bold text-slate-400">After Purchase</p>
                  <p className={clsx('mt-1 text-lg font-bold data-font', projectedStock < 10 ? 'text-rose-500' : 'text-emerald-600')}>
                    {projectedStock} {selectedProduct.unit}
                  </p>
                </div>
                <div className="col-span-full rounded-2xl bg-slate-50 border border-slate-100 p-4">
                  <div className="flex items-center gap-2 text-slate-500 text-xs font-bold uppercase tracking-widest mb-2">
                    <WarningCircle size={14} weight="bold" /> Description
                  </div>
                  <p className="text-sm text-slate-700 leading-relaxed">{selectedProduct.product_name}</p>
                </div>
              </div>
            </div>
          )}
        </motion.div>

        <motion.div variants={fadeUp} className="space-y-6">
          <div className="bento-card">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-bold text-slate-900 tracking-tighter">Stock Purchase Guidance</h3>
              <span className="px-3 py-1.5 bg-emerald-50 text-emerald-600 rounded-xl text-[10px] font-bold uppercase tracking-widest border border-emerald-100">Auto Calculate</span>
            </div>
            <div className="space-y-4 text-sm text-slate-600 leading-relaxed">
              <p>Select the inventory item, enter the purchase date, and set the amount to receive the calculated stock total instantly.</p>
              <p>The purchase entry is recorded as <span className="font-bold text-emerald-600">BUY</span> in the movement history, while the stock balance updates automatically.</p>
              <div className="rounded-2xl bg-slate-50 border border-slate-100 p-4 flex items-start gap-3">
                <ArrowUpRight size={18} weight="bold" className="text-slate-400 mt-0.5" />
                <div>
                  <p className="font-bold text-slate-900">Tip</p>
                  <p className="text-xs text-slate-500 mt-1">Use the stock history page if you need to review or edit purchase records later.</p>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </motion.div>

      <ErrorToast message={error} onDismiss={() => setError(null)} />
    </>
  );
};

export default BuyItem;
