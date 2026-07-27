import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { Database, Plus, TrashSimple } from '@phosphor-icons/react';
import { motion } from 'framer-motion';
import { useAuthStore } from '../store/authStore';

const fadeUp = { hidden: { opacity: 0, y: 24 }, visible: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 100, damping: 20 } } };

const registerTypes = [
  { key: 'car_plate', label: 'Car Plate', placeholder: 'e.g. B 1234 XYZ' },
  { key: 'driver', label: 'Driver', placeholder: 'e.g. Ahmad Bin Ali' },
  { key: 'fertiliser', label: 'Fertiliser', placeholder: 'e.g. Sato Kali 15-15-6-4' },
  { key: 'pesticide', label: 'Pesticide', placeholder: 'e.g. Roundup 480SL' },
  { key: 'location', label: 'Location', placeholder: 'e.g. Block A12' },
  { key: 'supplier', label: 'Supplier', placeholder: 'e.g. Palm Seeds Sdn Bhd' },
  { key: 'seedling_supplier', label: 'Seedling Supplier', placeholder: 'e.g. Sunrise Seedlings Enterprise' }
];

const RegisterMaster = () => {
  const { canAccess } = useAuthStore();
  const canEdit = canAccess('register_master', 'edit');
  const canRemove = canAccess('register_master', 'remove');
  const [registers, setRegisters] = useState([]);
  const [inputs, setInputs] = useState({ car_plate: '', driver: '', fertiliser: '', pesticide: '', location: '', supplier: '', seedling_supplier: '' });

  const fetchRegisters = async () => {
    const res = await axios.get('/api/registers');
    setRegisters(res.data);
  };

  useEffect(() => { fetchRegisters(); }, []);

  const rowsByType = (type) => registers.filter((row) => row.type === type);

  const handleCreate = async (type) => {
    const value = inputs[type]?.trim();
    if (!value) return;
    try {
      await axios.post('/api/registers', { type, value });
      setInputs((prev) => ({ ...prev, [type]: '' }));
      fetchRegisters();
    } catch (err) {
      alert(err.response?.data?.message || 'Register create failed');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this register entry?')) return;
    try {
      await axios.delete(`/api/registers/${id}`);
      fetchRegisters();
    } catch (err) {
      alert(err.response?.data?.message || 'Register delete failed');
    }
  };

  return (
    <motion.div variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.08 } } }} initial="hidden" animate="visible" className="space-y-6">
      <motion.div variants={fadeUp} className="bento-card flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <div className="p-3 bg-emerald-50 text-emerald-600 rounded-2xl border border-emerald-100"><Database size={24} weight="bold" /></div>
            <h2 className="text-2xl font-bold text-slate-900 tracking-tighter">Register Master Data</h2>
          </div>
          <p className="text-sm text-slate-500 mt-4 max-w-2xl">Central list for transport, chemical, location, and supplier references used across Stock Movement and Seedling Tracking.</p>
        </div>
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {registerTypes.map((typeMeta) => (
          <motion.section key={typeMeta.key} variants={fadeUp} className="bento-card">
            <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-3">{typeMeta.label}</p>
            <div className="flex gap-2 mb-4">
              <input
                type="text"
                className="input-premium"
                placeholder={typeMeta.placeholder}
                value={inputs[typeMeta.key]}
                disabled={!canEdit}
                onChange={(e) => setInputs((prev) => ({ ...prev, [typeMeta.key]: e.target.value }))}
              />
              <button
                type="button"
                disabled={!canEdit}
                onClick={() => handleCreate(typeMeta.key)}
                className="px-4 py-2 bg-emerald-50 text-emerald-700 border border-emerald-100 rounded-xl text-xs font-bold uppercase tracking-widest inline-flex items-center gap-1.5 hover:bg-emerald-100 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Plus size={14} weight="bold" />Add
              </button>
            </div>
            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {rowsByType(typeMeta.key).map((row) => (
                <div key={row.id} className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50 border border-slate-100">
                  <span className="text-xs font-semibold text-slate-700 truncate">{row.value}</span>
                  <button
                    type="button"
                    disabled={!canRemove}
                    onClick={() => handleDelete(row.id)}
                    className="p-1.5 text-slate-400 hover:text-rose-500 rounded-lg hover:bg-rose-50 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <TrashSimple size={14} weight="bold" />
                  </button>
                </div>
              ))}
              {rowsByType(typeMeta.key).length === 0 && <p className="text-xs text-slate-400">No entries yet.</p>}
            </div>
          </motion.section>
        ))}
      </div>
    </motion.div>
  );
};

export default RegisterMaster;
