import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Package, MagnifyingGlass, Plus, PencilSimple, TrashSimple, WarningCircle, Check, X } from '@phosphor-icons/react';
import { motion, AnimatePresence } from 'framer-motion';
import clsx from 'clsx';
import { useAuthStore } from '../store/authStore';
import { ErrorToast } from '../components/ErrorToast';
import { toDisplayDate } from '../utils/dateFormat';

const fadeUp = { hidden: { opacity: 0, y: 24 }, visible: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 100, damping: 20 } } };

const ProductModal = ({ isOpen, onClose, onSave, onDelete, product }) => {
  const [f, setF] = useState({ product_name: '', category: 'Fertilizer', brand: '', quantity: 0, unit: 'Kilogram', supplier: '', purchase_date: '', location: '', notes: '' });
  const [imageFile, setImageFile] = useState(null);
  const [validationError, setValidationError] = useState(null);
  
  useEffect(() => { product ? setF({ ...product }) : setF({ product_name: '', category: 'Fertilizer', brand: '', quantity: 0, unit: 'Kilogram', supplier: '', purchase_date: '', location: '', notes: '' }); }, [product, isOpen]);
  useEffect(() => { if (isOpen) setImageFile(null); }, [isOpen]);
  
  useEffect(() => {
    const handleEscape = (e) => {
      if (e.key === 'Escape' && isOpen) onClose();
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [isOpen, onClose]);

  const validateForm = () => {
    if (!f.product_name?.trim()) { setValidationError('Product name is required'); return false; }
    if (f.product_name.length > 100) { setValidationError('Product name must be <= 100 characters'); return false; }
    if (f.quantity < 0) { setValidationError('Quantity cannot be negative'); return false; }
    setValidationError(null);
    return true;
  };

  const handleSaveClick = () => {
    if (!validateForm()) return;
    onSave({ ...f, imageFile });
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-950/30 backdrop-blur-sm">
        <motion.div role="dialog" aria-modal="true" aria-labelledby="modal-title" initial={{ opacity: 0, scale: 0.95, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} transition={{ type: 'spring', stiffness: 100, damping: 20 }} className="bg-white w-full max-w-2xl rounded-[2.5rem] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
          <div className="px-10 py-8 border-b border-slate-100 flex items-center justify-between">
            <h3 id="modal-title" className="text-xl font-bold text-slate-900 tracking-tighter">{product ? 'Edit Product' : 'Register New Product'}</h3>
            <button onClick={onClose} className="p-2.5 hover:bg-slate-50 rounded-2xl transition-colors" aria-label="Close dialog"><X size={20} weight="bold" className="text-slate-400" /></button>
          </div>
          <div className="p-10 overflow-y-auto">
            {validationError && <div className="mb-6 p-4 bg-rose-50 border border-rose-100 rounded-2xl"><p className="text-sm font-bold text-rose-600">{validationError}</p></div>}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="col-span-full">
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 ml-1">Product Name</label>
                <input type="text" maxLength={100} className="input-premium" placeholder="e.g. Urea Nitrogen 46-0-0" value={f.product_name} onChange={e => setF({ ...f, product_name: e.target.value })} />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 ml-1">Category</label>
                <select className="input-premium" value={f.category} onChange={e => setF({ ...f, category: e.target.value })}>
                  <option>Fertilizer</option><option>Pesticide</option><option>Herbicide</option><option>Equipment</option><option>Others</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 ml-1">Unit</label>
                <select className="input-premium" value={f.unit} onChange={e => setF({ ...f, unit: e.target.value })}>
                  <option>Kilogram</option><option>Liter</option><option>Unit (pcs)</option><option>Bag</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 ml-1">Initial Quantity</label>
                <input type="number" min="0" step="0.01" className="input-premium data-font" value={f.quantity} onChange={e => setF({ ...f, quantity: e.target.value })} />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 ml-1">Supplier</label>
                <input type="text" maxLength={100} className="input-premium" value={f.supplier} onChange={e => setF({ ...f, supplier: e.target.value })} />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 ml-1">Product Image</label>
                <input type="file" accept="image/png,image/jpeg,image/jpg,image/gif,image/webp" className="input-premium file:mr-4 file:rounded-xl file:border-0 file:bg-emerald-50 file:px-3 file:py-2 file:text-xs file:font-bold file:uppercase file:tracking-widest file:text-emerald-700" onChange={e => setImageFile(e.target.files?.[0] || null)} />
              </div>
              <div className="col-span-full">
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 ml-1">Notes</label>
                <textarea maxLength={500} className="input-premium min-h-[100px]" placeholder="Storage conditions, batch ref..." value={f.notes} onChange={e => setF({ ...f, notes: e.target.value })} />
              </div>
            </div>
          </div>
          <div className="px-10 py-6 bg-slate-50/50 border-t border-slate-100 flex items-center justify-between gap-3">
            {product && onDelete && <button onClick={() => onDelete(product.id, onClose)} className="px-6 py-3 bg-rose-50 border border-rose-100 text-rose-600 rounded-2xl font-bold tracking-tight transition-all hover:bg-rose-100 active:scale-[0.98]">Remove Product</button>}
            <div className="flex gap-3">
              <button onClick={onClose} className="px-6 py-3 bg-white border border-slate-200 text-slate-600 rounded-2xl font-bold tracking-tight transition-all hover:bg-slate-50 active:scale-[0.98]">Cancel</button>
              <button onClick={handleSaveClick} className="btn-premium flex items-center gap-2"><Check size={18} weight="bold" />{product ? 'Save Changes' : 'Create Product'}</button>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};

const Inventory = () => {
  const { canAccess } = useAuthStore();
  const canEditInventory = canAccess('inventory', 'edit');
  const canRemoveInventory = canAccess('inventory', 'remove');
  const [products, setProducts] = useState([]);
  const [search, setSearch] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [deleteConfirm, setDeleteConfirm] = useState(null);

  const fetchProducts = async () => { try { const r = await axios.get('/api/inventory'); setProducts(r.data); } catch (e) { setError(e.response?.data?.message || 'Failed to load inventory'); } finally { setIsLoading(false); } };
  useEffect(() => { fetchProducts(); }, []);

  const uploadProductImage = async (productId, imageFile) => {
    const formData = new FormData();
    formData.append('product_id', productId);
    formData.append('image', imageFile);
    await axios.post('/api/upload', formData, { headers: { 'Content-Type': 'multipart/form-data' } });
  };

  const handleSave = async (data) => {
    const { imageFile, ...payload } = data;
    try {
      if (editingProduct) {
        await axios.put(`/api/inventory/${editingProduct.id}`, payload);
        if (imageFile) await uploadProductImage(editingProduct.id, imageFile);
      } else {
        const res = await axios.post('/api/inventory', payload);
        if (imageFile && res.data?.id) await uploadProductImage(res.data.id, imageFile);
      }
      fetchProducts();
      setIsModalOpen(false);
      setEditingProduct(null);
    }
    catch (e) { setError(e.response?.data?.message || 'Error saving product'); }
  };

  const handleDelete = async (id) => {
    try {
      await axios.delete(`/api/inventory/${id}`);
      fetchProducts();
      setDeleteConfirm(null);
    } catch (e) { setError(e.response?.data?.message || 'Error deleting product'); }
  };

  const filtered = products.filter(p => p.product_name.toLowerCase().includes(search.toLowerCase()) || p.category.toLowerCase().includes(search.toLowerCase()));

  if (isLoading) return <div className="space-y-4">{[...Array(3)].map((_, i) => <div key={i} className="bento-card h-20 animate-pulse bg-slate-50" />)}</div>;

  return (
    <>
      <motion.div variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.08 } } }} initial="hidden" animate="visible" className="space-y-6">
        <motion.div variants={fadeUp} className="bento-card flex flex-col md:flex-row md:items-center justify-between gap-4">
          <h2 className="text-2xl font-bold text-slate-900 tracking-tighter">Inventory Ledger</h2>
          <div className="flex items-center gap-3">
            <div className="relative group flex-1 md:w-80">
              <MagnifyingGlass className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-emerald-500 transition-colors" size={20} weight="bold" />
              <input type="text" placeholder="Search products..." className="w-full pl-12 pr-4 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl text-sm font-medium focus:outline-none focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 transition-all" value={search} onChange={e => setSearch(e.target.value)} />
            </div>
            {canEditInventory && <button onClick={() => { setEditingProduct(null); setIsModalOpen(true); }} className="btn-premium whitespace-nowrap flex items-center gap-2"><Plus size={20} weight="bold" />New Item</button>}
          </div>
        </motion.div>

        <motion.div variants={fadeUp} className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map(p => (
            <article key={p.id} className="bento-card p-6 hover:-translate-y-0.5 hover:shadow-xl transition-all duration-200">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  {p.image_path ? (
                    <img src={p.image_path} alt={p.product_name} className="w-11 h-11 rounded-2xl object-cover border border-slate-100 shrink-0" />
                  ) : (
                    <div className="w-11 h-11 bg-slate-50 rounded-2xl flex items-center justify-center text-slate-400 border border-slate-100 shrink-0">
                      <Package size={22} weight="duotone" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="font-bold text-slate-900 tracking-tight truncate">{p.product_name}</p>
                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest data-font">ID-{p.id.toString().padStart(4, '0')}</p>
                  </div>
                </div>
                <span className="px-2.5 py-1 bg-slate-50 text-slate-600 rounded-lg font-bold text-[10px] uppercase tracking-widest border border-slate-100">{p.category}</span>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-3">
                <div className="rounded-2xl border border-slate-100 bg-slate-50/70 px-3 py-2.5">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Remaining</p>
                  <div className="mt-1 flex items-center gap-1.5">
                    <span className={clsx("text-xl font-bold data-font tabular-nums", p.quantity < 10 ? "text-rose-500" : "text-slate-900")}>{p.quantity}</span>
                    <span className="text-xs font-semibold text-slate-500">{p.unit}</span>
                    {p.quantity < 10 && <WarningCircle size={14} weight="fill" className="text-rose-500" />}
                  </div>
                </div>
                <div className="rounded-2xl border border-slate-100 bg-slate-50/70 px-3 py-2.5">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Purchase Date</p>
                  <p className="mt-1 text-sm font-semibold text-slate-700 data-font">{p.purchase_date ? toDisplayDate(p.purchase_date) : 'N/A'}</p>
                </div>
              </div>

              {(canEditInventory || canRemoveInventory) && (
                <div className="mt-5 flex items-center justify-end gap-2">
                  {canEditInventory && <button onClick={() => { setEditingProduct(p); setIsModalOpen(true); }} className="px-3 py-2 text-xs font-bold tracking-widest uppercase text-emerald-700 bg-emerald-50 border border-emerald-100 rounded-xl hover:bg-emerald-100 transition-colors inline-flex items-center gap-1.5"><PencilSimple size={15} weight="bold" />Edit</button>}
                  {canRemoveInventory && <button onClick={() => setDeleteConfirm(p.id)} className="px-3 py-2 text-xs font-bold tracking-widest uppercase text-rose-600 bg-rose-50 border border-rose-100 rounded-xl hover:bg-rose-100 transition-colors inline-flex items-center gap-1.5"><TrashSimple size={15} weight="bold" />Delete</button>}
                </div>
              )}
            </article>
          ))}
          {filtered.length === 0 && <div className="md:col-span-2 xl:col-span-3 bento-card py-24 text-center"><Package size={48} weight="duotone" className="mx-auto mb-4 text-slate-200" /><p className="text-slate-400 text-sm font-medium">No products found in the inventory.</p></div>}
        </motion.div>
        <ProductModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} onSave={handleSave} onDelete={handleDelete} product={editingProduct} />
      </motion.div>

      <ErrorToast message={error} onDismiss={() => setError(null)} />

      <AnimatePresence>
        {deleteConfirm && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-950/30 backdrop-blur-sm">
            <motion.div role="dialog" aria-modal="true" initial={{ opacity: 0, scale: 0.95, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} className="bg-white rounded-[2.5rem] shadow-2xl p-8 max-w-md">
              <h3 className="text-lg font-bold text-slate-900 mb-2">Delete Product?</h3>
              <p className="text-sm text-slate-600 mb-6">This action cannot be undone.</p>
              <div className="flex gap-3 justify-end">
                <button onClick={() => setDeleteConfirm(null)} className="px-4 py-2.5 bg-slate-100 text-slate-600 rounded-xl font-bold hover:bg-slate-200 transition-colors">Cancel</button>
                <button onClick={() => handleDelete(deleteConfirm)} className="px-4 py-2.5 bg-rose-600 text-white rounded-xl font-bold hover:bg-rose-700 transition-colors">Delete</button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

export default Inventory;
