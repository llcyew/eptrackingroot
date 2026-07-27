import React, { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { motion } from 'framer-motion';
import { Database, Plus, TrashSimple, CheckCircle } from '@phosphor-icons/react';
import { useAuthStore } from '../store/authStore';
import { useModuleStore } from '../store/moduleStore';
import { ErrorToast } from '../components/ErrorToast';

const fadeUp = { hidden: { opacity: 0, y: 24 }, visible: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 100, damping: 20 } } };

const Fields = () => {
  const { canAccess } = useAuthStore();
  const { isModuleEnabled } = useModuleStore();
  const canEdit = canAccess('field_management', 'edit');
  const canRemove = canAccess('field_management', 'remove');

  const [hierarchy, setHierarchy] = useState({ estates: [], blocks: [], plots: [] });
  const [stats, setStats] = useState({ estate_count: 0, block_count: 0, plot_count: 0, planting_count: 0 });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [estateForm, setEstateForm] = useState({ name: '', notes: '' });
  const [blockForm, setBlockForm] = useState({ estate_id: '', name: '', notes: '' });
  const [plotForm, setPlotForm] = useState({ block_id: '', name: '', notes: '' });

  const fetchData = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const overviewRes = await axios.get('/api/fields/overview');
      const overview = overviewRes.data || {};

      setHierarchy(overview.hierarchy || { estates: [], blocks: [], plots: [] });
      setStats(overview.stats || { estate_count: 0, block_count: 0, plot_count: 0, planting_count: 0 });
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load field data');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isModuleEnabled('Field Management')) {
      fetchData();
    } else {
      setIsLoading(false);
    }
  }, [isModuleEnabled]);

  const estateOptions = useMemo(() => hierarchy.estates || [], [hierarchy.estates]);
  const blockOptions = useMemo(() => hierarchy.blocks || [], [hierarchy.blocks]);

  const handleCreate = async (endpoint, payload, resetFn) => {
    if (!canEdit) return;
    try {
      await axios.post(endpoint, payload);
      resetFn();
      await fetchData();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save field data');
    }
  };

  const handleDelete = async (endpoint) => {
    if (!canRemove) return;
    if (!window.confirm('Remove this item?')) return;
    try {
      await axios.delete(endpoint);
      await fetchData();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete field data');
    }
  };

  if (isLoading) {
    return <div className="grid grid-cols-1 md:grid-cols-2 gap-6"><div className="bento-card h-64 animate-pulse bg-slate-50" /><div className="bento-card h-64 animate-pulse bg-slate-50" /></div>;
  }

  return (
    <>
      <motion.div variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.08 } } }} initial="hidden" animate="visible" className="space-y-6 pb-12">
        <motion.div variants={fadeUp} className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bento-card p-4"><p className="text-[10px] uppercase tracking-widest text-slate-400 font-bold">Estates</p><p className="mt-2 text-2xl font-bold text-slate-900">{stats.estate_count || estateOptions.length}</p></div>
          <div className="bento-card p-4"><p className="text-[10px] uppercase tracking-widest text-slate-400 font-bold">Blocks</p><p className="mt-2 text-2xl font-bold text-slate-900">{stats.block_count || blockOptions.length}</p></div>
          <div className="bento-card p-4"><p className="text-[10px] uppercase tracking-widest text-slate-400 font-bold">Plots</p><p className="mt-2 text-2xl font-bold text-slate-900">{stats.plot_count || hierarchy.plots.length}</p></div>
          <div className="bento-card p-4"><p className="text-[10px] uppercase tracking-widest text-slate-400 font-bold">Plantings</p><p className="mt-2 text-2xl font-bold text-slate-900">{stats.planting_count}</p></div>
        </motion.div>

        <div className="grid grid-cols-1 xl:grid-cols-[1fr_1fr_1fr] gap-6">
          <motion.div variants={fadeUp} className="bento-card space-y-4">
            <div className="flex items-center gap-3 mb-2"><Database size={22} weight="bold" className="text-emerald-600" /><h2 className="text-xl font-bold tracking-tighter">Estates</h2></div>
            <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); handleCreate('/api/fields/estates', estateForm, () => setEstateForm({ name: '', notes: '' })); }}>
              <input required className="input-premium" placeholder="Estate name" value={estateForm.name} onChange={(e) => setEstateForm({ ...estateForm, name: e.target.value })} />
              <textarea className="input-premium min-h-[90px]" placeholder="Notes" value={estateForm.notes} onChange={(e) => setEstateForm({ ...estateForm, notes: e.target.value })} />
              <button disabled={!canEdit} className="btn-premium w-full py-3 text-sm flex items-center justify-center gap-2 disabled:opacity-50"><Plus size={16} weight="bold" />Add Estate</button>
            </form>
            <div className="space-y-2 pt-2">
              {hierarchy.estates.map((estate) => (
                <div key={estate.id} className="rounded-2xl border border-slate-100 bg-slate-50/60 p-3 flex items-start justify-between gap-3">
                  <div><p className="font-bold text-slate-900">{estate.name}</p><p className="text-xs text-slate-500">{estate.notes || 'No notes'}</p></div>
                  {canRemove && <button onClick={() => handleDelete(`/api/fields/estates/${estate.id}`)} className="text-rose-600"><TrashSimple size={14} weight="bold" /></button>}
                </div>
              ))}
            </div>
          </motion.div>

          <motion.div variants={fadeUp} className="bento-card space-y-4">
            <div className="flex items-center gap-3 mb-2"><Database size={22} weight="bold" className="text-emerald-600" /><h2 className="text-xl font-bold tracking-tighter">Blocks</h2></div>
            <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); handleCreate('/api/fields/blocks', blockForm, () => setBlockForm({ estate_id: '', name: '', notes: '' })); }}>
              <select required className="input-premium" value={blockForm.estate_id} onChange={(e) => setBlockForm({ ...blockForm, estate_id: e.target.value })}>
                <option value="">Select estate</option>
                {hierarchy.estates.map((estate) => <option key={estate.id} value={estate.id}>{estate.name}</option>)}
              </select>
              <input required className="input-premium" placeholder="Block name" value={blockForm.name} onChange={(e) => setBlockForm({ ...blockForm, name: e.target.value })} />
              <textarea className="input-premium min-h-[90px]" placeholder="Notes" value={blockForm.notes} onChange={(e) => setBlockForm({ ...blockForm, notes: e.target.value })} />
              <button disabled={!canEdit} className="btn-premium w-full py-3 text-sm flex items-center justify-center gap-2 disabled:opacity-50"><Plus size={16} weight="bold" />Add Block</button>
            </form>
            <div className="space-y-2 pt-2">
              {hierarchy.blocks.map((block) => (
                <div key={block.id} className="rounded-2xl border border-slate-100 bg-slate-50/60 p-3 flex items-start justify-between gap-3">
                  <div><p className="font-bold text-slate-900">{block.estate_name} / {block.name}</p><p className="text-xs text-slate-500">{block.notes || 'No notes'}</p></div>
                  {canRemove && <button onClick={() => handleDelete(`/api/fields/blocks/${block.id}`)} className="text-rose-600"><TrashSimple size={14} weight="bold" /></button>}
                </div>
              ))}
            </div>
          </motion.div>

          <motion.div variants={fadeUp} className="bento-card space-y-4">
            <div className="flex items-center gap-3 mb-2"><Database size={22} weight="bold" className="text-emerald-600" /><h2 className="text-xl font-bold tracking-tighter">Plots</h2></div>
            <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); handleCreate('/api/fields/plots', plotForm, () => setPlotForm({ block_id: '', name: '', notes: '' })); }}>
              <select required className="input-premium" value={plotForm.block_id} onChange={(e) => setPlotForm({ ...plotForm, block_id: e.target.value })}>
                <option value="">Select block</option>
                {hierarchy.blocks.map((block) => <option key={block.id} value={block.id}>{block.estate_name} / {block.name}</option>)}
              </select>
              <input required className="input-premium" placeholder="Plot name" value={plotForm.name} onChange={(e) => setPlotForm({ ...plotForm, name: e.target.value })} />
              <textarea className="input-premium min-h-[90px]" placeholder="Notes" value={plotForm.notes} onChange={(e) => setPlotForm({ ...plotForm, notes: e.target.value })} />
              <button disabled={!canEdit} className="btn-premium w-full py-3 text-sm flex items-center justify-center gap-2 disabled:opacity-50"><Plus size={16} weight="bold" />Add Plot</button>
            </form>
            <div className="space-y-2 pt-2 max-h-[26rem] overflow-y-auto custom-scrollbar">
              {hierarchy.plots.map((plot) => (
                <div key={plot.id} className="rounded-2xl border border-slate-100 bg-slate-50/60 p-3 flex items-start justify-between gap-3">
                  <div><p className="font-bold text-slate-900">{plot.estate_name} / {plot.block_name} / {plot.name}</p><p className="text-xs text-slate-500">{plot.notes || 'No notes'}</p></div>
                  {canRemove && <button onClick={() => handleDelete(`/api/fields/plots/${plot.id}`)} className="text-rose-600"><TrashSimple size={14} weight="bold" /></button>}
                </div>
              ))}
            </div>
          </motion.div>
        </div>
      </motion.div>

      <ErrorToast message={error} onDismiss={() => setError(null)} />
    </>
  );
};

export default Fields;
