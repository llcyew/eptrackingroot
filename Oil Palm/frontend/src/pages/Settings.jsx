import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { Gear, Database, ArrowsLeftRight, ShieldCheck, CloudArrowUp, ChartLineUp, ToggleLeft, ToggleRight, CheckCircle, TrashSimple } from '@phosphor-icons/react';
import { motion } from 'framer-motion';
import clsx from 'clsx';
import { useModuleStore } from '../store/moduleStore';
import { toDisplayDateTime } from '../utils/dateFormat';

const fadeUp = { hidden: { opacity: 0, y: 24 }, visible: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 100, damping: 20 } } };

const Toggle = ({ enabled, onChange, label, description, icon: Icon }) => (
  <motion.div
    variants={fadeUp}
    onClick={() => onChange(!enabled)}
    className="bento-card flex items-center justify-between cursor-pointer group hover:border-emerald-200/50"
  >
    <div className="flex items-start gap-5">
      <div className={clsx('p-4 rounded-2xl border transition-all duration-300', enabled ? 'bg-emerald-50 border-emerald-100 text-emerald-600' : 'bg-slate-50 border-slate-100 text-slate-300')}>
        <Icon size={24} weight="duotone" />
      </div>
      <div>
        <h4 className="text-base font-bold text-slate-900 tracking-tighter group-hover:text-emerald-600 transition-colors">{label}</h4>
        <p className="text-xs text-slate-400 max-w-sm mt-1 leading-relaxed">{description}</p>
      </div>
    </div>
    <div className={clsx('transition-all duration-300', enabled ? 'text-emerald-500' : 'text-slate-200')}>
      {enabled ? <ToggleRight size={36} weight="fill" /> : <ToggleLeft size={36} weight="bold" />}
    </div>
  </motion.div>
);

const permissionModules = [
  { key: 'inventory', label: 'Inventory' },
  { key: 'stock_movement', label: 'Stock Movement' },
  { key: 'register_master', label: 'Register Master' },
  { key: 'seedling_tracking', label: 'Seedling Tracking' },
  { key: 'field_management', label: 'Field Management' }
];

const defaultPermissions = {
  inventory: { view: true, edit: false, remove: false },
  stock_movement: { view: true, edit: false, remove: false },
  register_master: { view: true, edit: false, remove: false },
  seedling_tracking: { view: true, edit: false, remove: false },
  field_management: { view: true, edit: false, remove: false }
};

const Settings = () => {
  const { modules, fetchModules, updateModule } = useModuleStore();
  const [pendingUsers, setPendingUsers] = useState([]);
  const [approvingId, setApprovingId] = useState(null);
  const [removingPendingId, setRemovingPendingId] = useState(null);
  const [users, setUsers] = useState([]);
  const [permissionDrafts, setPermissionDrafts] = useState({});
  const [savingUserId, setSavingUserId] = useState(null);
  const [removingUserId, setRemovingUserId] = useState(null);
  const [backupPath, setBackupPath] = useState('');
  const [backupMessage, setBackupMessage] = useState('');
  const [isBackingUp, setIsBackingUp] = useState(false);
  const [backupSnapshots, setBackupSnapshots] = useState([]);
  const [selectedSnapshot, setSelectedSnapshot] = useState('');
  const [isRestoring, setIsRestoring] = useState(false);
  const [restoreMessage, setRestoreMessage] = useState('');

  const fetchPendingUsers = async () => {
    try {
      const response = await axios.get('/api/auth/pending-users');
      setPendingUsers(response.data || []);
    } catch (e) {
      console.error(e);
    }
  };

  const fetchUsers = async () => {
    try {
      const response = await axios.get('/api/auth/users');
      const rows = response.data || [];
      setUsers(rows);

      const nextDrafts = {};
      rows.forEach((user) => {
        nextDrafts[user.id] = user.permissions || defaultPermissions;
      });
      setPermissionDrafts(nextDrafts);
    } catch (e) {
      console.error(e);
    }
  };

  const fetchBackupSnapshots = async () => {
    try {
      const response = await axios.get('/api/system/backup/desktop/list');
      const snapshots = response.data?.snapshots || [];
      setBackupSnapshots(snapshots);
      if (!selectedSnapshot && snapshots.length > 0) {
        setSelectedSnapshot(snapshots[0].folder);
      }
    } catch (_e) {
      setBackupSnapshots([]);
    }
  };

  useEffect(() => {
    fetchModules();
    fetchPendingUsers();
    fetchUsers();
    fetchBackupSnapshots();
  }, []);

  const handleToggle = async (id, current) => {
    try {
      await updateModule(id, !current);
    } catch (e) {
      alert('Error updating module');
    }
  };

  const handleApproveUser = async (id) => {
    setApprovingId(id);
    try {
      await axios.patch(`/api/auth/approve/${id}`);
      fetchPendingUsers();
      fetchUsers();
    } catch (e) {
      alert(e.response?.data?.message || 'Error approving user');
    } finally {
      setApprovingId(null);
    }
  };

  const handleRemovePendingUser = async (id) => {
    if (!window.confirm('Remove this pending account request?')) return;
    setRemovingPendingId(id);
    try {
      await axios.delete(`/api/auth/pending-users/${id}`);
      fetchPendingUsers();
      fetchUsers();
    } catch (e) {
      alert(e.response?.data?.message || 'Error removing pending user');
    } finally {
      setRemovingPendingId(null);
    }
  };

  const handlePermissionChange = (userId, moduleKey, permissionKey, value) => {
    setPermissionDrafts((prev) => ({
      ...prev,
      [userId]: {
        ...(prev[userId] || defaultPermissions),
        [moduleKey]: {
          ...((prev[userId] || defaultPermissions)[moduleKey] || { view: true, edit: false, remove: false }),
          [permissionKey]: value
        }
      }
    }));
  };

  const handleSavePermissions = async (userId) => {
    setSavingUserId(userId);
    try {
      await axios.put(`/api/auth/permissions/${userId}`, { permissions: permissionDrafts[userId] || defaultPermissions });
      fetchUsers();
    } catch (e) {
      alert(e.response?.data?.message || 'Error updating permissions');
    } finally {
      setSavingUserId(null);
    }
  };

  const handleRemoveUser = async (userId, username) => {
    if (!window.confirm(`Remove user @${username}?`)) return;
    setRemovingUserId(userId);
    try {
      await axios.delete(`/api/auth/users/${userId}`);
      fetchPendingUsers();
      fetchUsers();
    } catch (e) {
      alert(e.response?.data?.message || 'Error removing user');
    } finally {
      setRemovingUserId(null);
    }
  };

  const find = (name) => modules.find((m) => m.name === name)?.id;
  const on = (name) => !!modules.find((m) => m.name === name)?.enabled;

  const handleBackupToDesktop = async () => {
    setIsBackingUp(true);
    setBackupMessage('');

    try {
      const response = await axios.post('/api/system/backup/desktop');
      setBackupPath(response.data?.file || '');
      setBackupMessage(response.data?.message || 'Backup created');
      fetchBackupSnapshots();
    } catch (e) {
      setBackupMessage(e.response?.data?.message || 'Failed to create backup');
      setBackupPath('');
    } finally {
      setIsBackingUp(false);
    }
  };

  const handleRestoreBackup = async () => {
    if (!selectedSnapshot) {
      setRestoreMessage('Select a backup snapshot first.');
      return;
    }

    const confirmed = window.confirm('Restore this backup now? Current data will be replaced. A safety backup will be created first.');
    if (!confirmed) return;

    setIsRestoring(true);
    setRestoreMessage('');
    try {
      const response = await axios.post('/api/system/backup/desktop/restore', { snapshotPath: selectedSnapshot });
      setRestoreMessage(response.data?.message || 'Backup restored and database reloaded.');
    } catch (e) {
      setRestoreMessage(e.response?.data?.message || 'Failed to restore backup');
    } finally {
      setIsRestoring(false);
    }
  };

  return (
    <motion.div variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.08 } } }} initial="hidden" animate="visible" className="space-y-8 pb-12">
      <motion.div variants={fadeUp} className="bento-card relative overflow-hidden">
        <div className="absolute top-0 right-0 w-80 h-80 -mr-20 -mt-20 bg-emerald-50 rounded-full" />
        <div className="relative z-10">
          <div className="flex items-center gap-4 mb-4">
            <div className="w-12 h-12 bg-slate-950 rounded-2xl flex items-center justify-center text-white"><Gear size={28} weight="bold" /></div>
            <h2 className="text-3xl font-bold tracking-tighter text-slate-900">System Architecture</h2>
          </div>
          <p className="text-slate-500 max-w-2xl leading-relaxed">Configure modules, approve pending accounts, and assign user permissions.</p>
        </div>
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Toggle label="Inventory Manager" description="Core product explorer and tracking features." icon={Database} enabled={on('Inventory Management')} onChange={() => handleToggle(find('Inventory Management'), on('Inventory Management'))} />
        <Toggle label="Stock Movements" description="Track incoming and outgoing stock with automated audit logging." icon={ArrowsLeftRight} enabled={on('Stock Movements')} onChange={() => handleToggle(find('Stock Movements'), on('Stock Movements'))} />
        <Toggle label="Seedling Tracking" description="Track batches, FIFO planting, and remaining seedlings." icon={CloudArrowUp} enabled={on('Seedling Tracking')} onChange={() => handleToggle(find('Seedling Tracking'), on('Seedling Tracking'))} />
        <Toggle label="Field Management" description="Maintain estate, block, and plot hierarchy for planting." icon={Database} enabled={on('Field Management')} onChange={() => handleToggle(find('Field Management'), on('Field Management'))} />
        <Toggle label="Analytics Dashboard" description="Real-time visualization of stock trends and usage statistics." icon={ChartLineUp} enabled={on('Analytics Dashboard')} onChange={() => handleToggle(find('Analytics Dashboard'), on('Analytics Dashboard'))} />
        <Toggle label="System Logs" description="Record security events, changes, and login history." icon={ShieldCheck} enabled={on('System Logs')} onChange={() => handleToggle(find('System Logs'), on('System Logs'))} />
        <Toggle label="Image Uploads" description="Product imaging and receipt scanning functionality." icon={CloudArrowUp} enabled={on('Image Uploads')} onChange={() => handleToggle(find('Image Uploads'), on('Image Uploads'))} />
      </div>

      <motion.div variants={fadeUp} className="bento-card">
        <div className="flex items-center justify-between gap-4 mb-4">
          <div>
            <h3 className="text-xl font-bold tracking-tighter text-slate-900">Database Backup</h3>
            <p className="text-xs text-slate-500 mt-1">Create and restore full snapshots (database, uploads, env, logs).</p>
          </div>
          <button
            onClick={handleBackupToDesktop}
            disabled={isBackingUp}
            className="px-4 py-2 text-xs font-bold uppercase tracking-widest text-emerald-700 bg-emerald-50 border border-emerald-100 rounded-xl hover:bg-emerald-100 transition-colors disabled:opacity-50"
          >
            {isBackingUp ? 'Backing up...' : 'Backup to Desktop'}
          </button>
        </div>

        {backupMessage && <p className="text-xs text-slate-600 mb-2">{backupMessage}</p>}
        {backupPath && <p className="text-xs font-bold text-emerald-700 break-all">Saved at: {backupPath}</p>}

        <div className="mt-5 pt-5 border-t border-slate-100 space-y-3">
          <p className="text-[11px] font-bold uppercase tracking-widest text-slate-500">Restore From Backup</p>
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto] gap-3 items-center">
            <select className="input-premium" value={selectedSnapshot} onChange={(e) => setSelectedSnapshot(e.target.value)}>
              <option value="">Select backup snapshot...</option>
              {backupSnapshots.map((snap) => (
                <option key={snap.folder} value={snap.folder}>
                  {snap.name} ({toDisplayDateTime(snap.createdAt)})
                </option>
              ))}
            </select>
            <button
              onClick={handleRestoreBackup}
              disabled={isRestoring || !selectedSnapshot}
              className="px-4 py-2 text-xs font-bold uppercase tracking-widest text-rose-700 bg-rose-50 border border-rose-100 rounded-xl hover:bg-rose-100 transition-colors disabled:opacity-50"
            >
              {isRestoring ? 'Restoring...' : 'Restore Backup'}
            </button>
          </div>
          {restoreMessage && <p className="text-xs text-slate-600">{restoreMessage}</p>}
          <p className="text-[11px] text-amber-600 font-semibold">The backend reloads the restored database automatically after restore.</p>
        </div>
      </motion.div>

      <motion.div variants={fadeUp} className="bento-card">
        <div className="flex items-center justify-between gap-4 mb-6">
          <div>
            <h3 className="text-xl font-bold tracking-tighter text-slate-900">Pending Account Approvals</h3>
            <p className="text-xs text-slate-500 mt-1">New registrations must be approved before login access is granted.</p>
          </div>
          <span className="px-3 py-1.5 bg-amber-50 border border-amber-100 text-amber-700 rounded-xl text-[10px] font-bold uppercase tracking-widest">{pendingUsers.length} pending</span>
        </div>
        <div className="space-y-2">
          {pendingUsers.map((user) => (
            <div key={user.id} className="flex items-center justify-between gap-3 p-4 rounded-2xl border border-slate-100 bg-slate-50/60">
              <div>
                <p className="font-bold text-slate-900 tracking-tight">@{user.username}</p>
                <p className="text-[10px] uppercase tracking-widest text-slate-400 font-bold">Requested {toDisplayDateTime(user.created_at)}</p>
              </div>
              <div className="flex items-center gap-2">
                <button onClick={() => handleApproveUser(user.id)} disabled={approvingId === user.id} className="px-4 py-2 text-xs font-bold uppercase tracking-widest text-emerald-700 bg-emerald-50 border border-emerald-100 rounded-xl hover:bg-emerald-100 transition-colors inline-flex items-center gap-2 disabled:opacity-50">
                  <CheckCircle size={14} weight="bold" />
                  {approvingId === user.id ? 'Approving...' : 'Approve'}
                </button>
                <button onClick={() => handleRemovePendingUser(user.id)} disabled={removingPendingId === user.id} className="px-4 py-2 text-xs font-bold uppercase tracking-widest text-rose-600 bg-rose-50 border border-rose-100 rounded-xl hover:bg-rose-100 transition-colors inline-flex items-center gap-2 disabled:opacity-50">
                  <TrashSimple size={14} weight="bold" />
                  {removingPendingId === user.id ? 'Removing...' : 'Remove'}
                </button>
              </div>
            </div>
          ))}
          {pendingUsers.length === 0 && <p className="text-sm text-slate-400 py-8 text-center">No pending accounts.</p>}
        </div>
      </motion.div>

      <motion.div variants={fadeUp} className="bento-card">
        <div className="flex items-center justify-between gap-4 mb-6">
          <div>
            <h3 className="text-xl font-bold tracking-tighter text-slate-900">User Module Permissions</h3>
            <p className="text-xs text-slate-500 mt-1">All users listed below. Default is View enabled, Edit and Remove disabled.</p>
          </div>
        </div>

        <div className="space-y-4">
          {users.map((user) => {
            const rowPermissions = permissionDrafts[user.id] || defaultPermissions;
            const isAdmin = user.role === 'admin';
            return (
              <div key={user.id} className="border border-slate-100 rounded-2xl p-4 bg-slate-50/60">
                <div className="flex items-center justify-between gap-4 mb-3">
                  <div>
                    <p className="font-bold text-slate-900 tracking-tight">@{user.username}</p>
                    <p className="text-[10px] uppercase tracking-widest text-slate-400 font-bold">{user.role} / {user.approved ? 'Approved' : 'Pending'}</p>
                  </div>
                  {!isAdmin && (
                    <div className="flex items-center gap-2">
                      <button onClick={() => handleSavePermissions(user.id)} disabled={savingUserId === user.id} className="px-4 py-2 text-xs font-bold uppercase tracking-widest text-emerald-700 bg-emerald-50 border border-emerald-100 rounded-xl hover:bg-emerald-100 transition-colors disabled:opacity-50">
                        {savingUserId === user.id ? 'Saving...' : 'Save'}
                      </button>
                      <button onClick={() => handleRemoveUser(user.id, user.username)} disabled={removingUserId === user.id} className="px-4 py-2 text-xs font-bold uppercase tracking-widest text-rose-600 bg-rose-50 border border-rose-100 rounded-xl hover:bg-rose-100 transition-colors disabled:opacity-50 inline-flex items-center gap-1.5">
                        <TrashSimple size={14} weight="bold" />{removingUserId === user.id ? 'Removing...' : 'Remove'}
                      </button>
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  {permissionModules.map((module) => {
                    const perms = rowPermissions[module.key] || { view: true, edit: false, remove: false };
                    return (
                      <div key={`${user.id}-${module.key}`} className="grid grid-cols-[1.2fr_1fr_1fr_1fr] items-center gap-3 p-3 rounded-xl border border-slate-100 bg-white/60">
                        <p className="text-sm font-semibold text-slate-800">{module.label}</p>
                        <label className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                          <input type="checkbox" checked={!!perms.view} disabled={isAdmin} onChange={(e) => handlePermissionChange(user.id, module.key, 'view', e.target.checked)} />View
                        </label>
                        <label className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                          <input type="checkbox" checked={!!perms.edit} disabled={isAdmin} onChange={(e) => handlePermissionChange(user.id, module.key, 'edit', e.target.checked)} />Edit
                        </label>
                        <label className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                          <input type="checkbox" checked={!!perms.remove} disabled={isAdmin} onChange={(e) => handlePermissionChange(user.id, module.key, 'remove', e.target.checked)} />Remove
                        </label>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
          {users.length === 0 && <p className="text-sm text-slate-400 py-6 text-center">No users found.</p>}
        </div>
      </motion.div>
    </motion.div>
  );
};

export default Settings;
