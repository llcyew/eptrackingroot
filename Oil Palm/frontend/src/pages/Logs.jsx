import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { ShieldCheck, MagnifyingGlass, TrashSimple, Database, Clock, Cursor, ArrowsClockwise } from '@phosphor-icons/react';
import { motion } from 'framer-motion';
import clsx from 'clsx';
import { toDisplayDateTime } from '../utils/dateFormat';

const fadeUp = { hidden: { opacity: 0, y: 24 }, visible: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 100, damping: 20 } } };

const Logs = () => {
  const [logs, setLogs] = useState([]);
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  const fetchLogs = async () => { setIsLoading(true); try { const r = await axios.get('/api/logs'); setLogs(r.data); } catch (e) { console.error(e); } finally { setIsLoading(false); } };
  useEffect(() => { fetchLogs(); }, []);

  const handleClear = async () => { if (window.confirm('Clear all audit logs? This is irreversible.')) { await axios.delete('/api/logs'); fetchLogs(); } };
  const filtered = logs.filter(l => l.action.toLowerCase().includes(search.toLowerCase()) || l.details?.toLowerCase().includes(search.toLowerCase()) || l.user_name?.toLowerCase().includes(search.toLowerCase()));

  return (
    <motion.div variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.08 } } }} initial="hidden" animate="visible" className="space-y-6">
      {/* Hero Banner */}
      <motion.div variants={fadeUp} className="bg-slate-950 text-white p-10 lg:p-12 rounded-[2.5rem] relative overflow-hidden">
        <div className="absolute top-0 right-0 w-72 h-72 -mr-36 -mt-36 bg-emerald-500/5 rounded-full blur-[80px]" />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-end justify-between gap-8">
          <div>
            <div className="flex items-center gap-3 mb-4"><ShieldCheck size={28} weight="bold" className="text-emerald-400" /><h2 className="text-3xl font-bold tracking-tighter">System Audit Trail</h2></div>
            <p className="text-slate-400 max-w-lg leading-relaxed text-sm">Every interaction is recorded with user attribution and timestamps for accountability and compliance.</p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button onClick={handleClear} className="px-5 py-3 bg-rose-500/10 text-rose-400 border border-rose-500/20 rounded-2xl text-xs font-bold flex items-center gap-2 hover:bg-rose-500 hover:text-white transition-all active:scale-[0.98]"><TrashSimple size={16} weight="bold" />Clear Log</button>
            <button onClick={fetchLogs} className="px-5 py-3 bg-white/5 text-white border border-white/10 rounded-2xl text-xs font-bold flex items-center gap-2 hover:bg-white/10 transition-all active:scale-[0.98]"><ArrowsClockwise size={16} weight="bold" />Refresh</button>
          </div>
        </div>
      </motion.div>

      {/* Table */}
      <motion.div variants={fadeUp} className="bento-card p-0 overflow-hidden">
        <div className="p-6 border-b border-slate-50">
          <div className="relative group max-w-md">
            <MagnifyingGlass className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-emerald-500 transition-colors" size={20} weight="bold" />
            <input type="text" placeholder="Filter by user, action, or details..." className="w-full pl-12 pr-4 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl text-sm font-medium focus:outline-none focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 transition-all" value={search} onChange={e => setSearch(e.target.value)} />
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead><tr className="border-b border-slate-100 text-[10px] font-bold text-slate-400 uppercase tracking-widest">
              <th className="px-8 py-5">Event</th><th className="px-6 py-5">Actor</th><th className="px-6 py-5">Description</th><th className="px-6 py-5">Timestamp</th>
            </tr></thead>
            <tbody className="divide-y divide-slate-50">
              {filtered.map(l => (
                <tr key={l.id} className="hover:bg-slate-50/60 transition-colors">
                  <td className="px-8 py-5"><div className="flex items-center gap-3">
                    <div className={clsx("w-9 h-9 rounded-xl flex items-center justify-center border", l.action.includes('DELETE') ? 'bg-rose-50 text-rose-500 border-rose-100' : l.action.includes('LOGIN') ? 'bg-emerald-50 text-emerald-600 border-emerald-100' : 'bg-blue-50 text-blue-600 border-blue-100')}>
                      {l.action.includes('DELETE') ? <TrashSimple size={16} weight="bold" /> : l.action.includes('LOGIN') ? <Cursor size={16} weight="bold" /> : <Database size={16} weight="bold" />}
                    </div>
                    <span className="font-bold text-[10px] text-slate-800 uppercase tracking-widest">{l.action}</span>
                  </div></td>
                  <td className="px-6 py-5"><div className="flex items-center gap-2"><div className="w-6 h-6 rounded-lg bg-slate-50 border border-slate-100 flex items-center justify-center text-[9px] font-bold text-slate-500 uppercase">{l.user_name?.charAt(0) || '?'}</div><p className="text-xs font-bold text-slate-900">@{l.user_name || 'system'}</p></div></td>
                  <td className="px-6 py-5 text-sm text-slate-500 max-w-xs"><p className="truncate font-medium">{l.details}</p></td>
                  <td className="px-6 py-5"><div className="flex items-center gap-2 text-xs text-slate-400 font-bold data-font tabular-nums"><Clock size={14} weight="bold" />{toDisplayDateTime(l.created_at)}</div></td>
                </tr>
              ))}
              {filtered.length === 0 && <tr><td colSpan="4" className="py-24 text-center text-slate-400 text-sm font-medium">No logs found for this filter.</td></tr>}
            </tbody>
          </table>
        </div>
      </motion.div>
    </motion.div>
  );
};

export default Logs;
