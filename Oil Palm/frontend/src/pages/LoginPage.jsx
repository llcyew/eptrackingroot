import React, { useState } from 'react';
import axios from 'axios';
import { useAuthStore } from '../store/authStore';
import { Eye, EyeSlash, Package, SignIn, ShieldCheck, WarningCircle } from '@phosphor-icons/react';
import { motion } from 'framer-motion';

const LoginPage = () => {
  const [mode, setMode] = useState('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const login = useAuthStore(state => state.login);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');
    setNotice('');
    try {
      if (mode === 'register') {
        if (password !== confirmPassword) {
          setError('Password confirmation does not match.');
          return;
        }
        await axios.post('/api/auth/register', { username, password });
        setNotice('Registration submitted. Please wait for admin approval.');
        setPassword('');
        setConfirmPassword('');
        setMode('login');
      } else {
        const res = await axios.post('/api/auth/login', { username, password });
        login(res.data.user, res.data.token);
      }
    } catch (err) {
      if (err.response?.data?.message) {
        setError(err.response.data.message);
      } else if (err.response?.status === 404) {
        setError('Login API not found. Check the deployed backend URL.');
      } else if (err.request) {
        setError('Cannot reach the backend API. Check the deployed backend URL and CORS settings.');
      } else {
        setError('Authentication failed. Verify your credentials.');
      }
    } finally { setIsLoading(false); }
  };

  return (
    <div className="min-h-[100dvh] grid lg:grid-cols-[1.1fr_1fr] bg-[#f9fafb]">
      {/* Left — Branding Panel */}
      <div className="hidden lg:flex relative overflow-hidden bg-slate-950 flex-col justify-end p-16 text-white">
        <div className="absolute inset-0 opacity-[0.03] bg-[radial-gradient(circle_at_30%_40%,rgba(255,255,255,1),transparent_60%)]" />
        <div className="absolute top-24 left-24 w-40 h-40 bg-emerald-500/10 blur-[80px] rounded-full" />
        <div className="absolute bottom-32 right-24 w-56 h-56 bg-emerald-400/5 blur-[100px] rounded-full" />

        <div className="relative z-10">
          <div className="w-14 h-14 bg-emerald-600 rounded-2xl flex items-center justify-center shadow-2xl shadow-emerald-500/30 mb-10">
            <Package size={32} weight="bold" />
          </div>
          <h1 className="text-5xl font-bold tracking-tighter leading-[1.05] mb-6 max-w-md">
            Control your estate inputs from anywhere.
          </h1>
          <p className="text-slate-400 text-lg leading-relaxed max-w-[50ch] mb-12">
            Track fertilizers, pesticides, seedlings, and field activity across estates with a Supabase-backed audit trail.
          </p>
          <div className="flex items-center gap-4 p-5 bg-white/[0.04] rounded-2xl border border-white/[0.06] max-w-sm">
            <ShieldCheck size={28} weight="duotone" className="text-emerald-400 shrink-0" />
            <div>
              <p className="font-bold text-sm tracking-tight">Secure Inventory Access</p>
              <p className="text-xs text-slate-500 mt-0.5">Verified users, module permissions, and audit logging.</p>
            </div>
          </div>
        </div>
      </div>

      {/* Right — Login Form */}
      <motion.div
        initial={{ opacity: 0, x: 40 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ type: 'spring', stiffness: 100, damping: 20 }}
        className="flex items-center justify-center p-8 lg:p-20"
      >
        <div className="w-full max-w-md">
          <div className="lg:hidden flex items-center gap-3 mb-12">
            <div className="w-10 h-10 bg-emerald-600 rounded-xl flex items-center justify-center text-white">
              <Package size={24} weight="bold" />
            </div>
            <h1 className="font-bold text-xl text-slate-900 tracking-tighter">Palm Pro</h1>
          </div>

          <div className="mb-10">
            <h2 className="text-3xl font-bold text-slate-900 tracking-tighter mb-2">{mode === 'login' ? 'Sign in' : 'Create account'}</h2>
            <p className="text-slate-500 text-sm">{mode === 'login' ? 'Access your estate management dashboard' : 'New accounts need admin approval before first login'}</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 ml-1" htmlFor="username">Username</label>
              <input id="username" type="text" placeholder="Enter username" className="input-premium" value={username} onChange={e => setUsername(e.target.value)} required />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 ml-1" htmlFor="password">Password</label>
              <div className="relative">
                <input id="password" type={showPassword ? 'text' : 'password'} placeholder="Enter password" className="input-premium pr-12" value={password} onChange={e => setPassword(e.target.value)} required />
                <button
                  type="button"
                  className="absolute right-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-xl text-slate-400 transition-colors hover:text-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                  onClick={() => setShowPassword((value) => !value)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  title={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeSlash size={20} weight="bold" /> : <Eye size={20} weight="bold" />}
                </button>
              </div>
            </div>

            {mode === 'register' && (
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2 ml-1" htmlFor="confirmPassword">Confirm Password</label>
                <div className="relative">
                  <input id="confirmPassword" type={showConfirmPassword ? 'text' : 'password'} placeholder="Re-enter password" className="input-premium pr-12" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} required />
                  <button
                    type="button"
                    className="absolute right-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-xl text-slate-400 transition-colors hover:text-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                    onClick={() => setShowConfirmPassword((value) => !value)}
                    aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                    title={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                  >
                    {showConfirmPassword ? <EyeSlash size={20} weight="bold" /> : <Eye size={20} weight="bold" />}
                  </button>
                </div>
              </div>
            )}

            {error && (
              <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} className="flex items-center gap-3 p-4 bg-rose-50 border border-rose-100 text-rose-600 rounded-2xl text-sm">
                <WarningCircle size={20} weight="bold" />
                <span className="font-bold">{error}</span>
              </motion.div>
            )}

            {notice && (
              <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} className="flex items-center gap-3 p-4 bg-emerald-50 border border-emerald-100 text-emerald-700 rounded-2xl text-sm">
                <ShieldCheck size={20} weight="bold" />
                <span className="font-bold">{notice}</span>
              </motion.div>
            )}

            <button type="submit" disabled={isLoading} className="btn-premium w-full py-4 text-base flex items-center justify-center gap-3 mt-2">
              {isLoading ? <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <><SignIn size={22} weight="bold" /> {mode === 'login' ? 'Authenticate' : 'Submit Registration'}</>}
            </button>

            <button
              type="button"
              onClick={() => {
                setMode(mode === 'login' ? 'register' : 'login');
                setError('');
                setNotice('');
                setPassword('');
                setConfirmPassword('');
                setShowPassword(false);
                setShowConfirmPassword(false);
              }}
              className="w-full text-xs font-bold uppercase tracking-widest text-slate-500 hover:text-emerald-600 transition-colors"
            >
              {mode === 'login' ? 'Need an account? Create one' : 'Already approved? Back to sign in'}
            </button>
          </form>

          <p className="mt-12 text-center text-[10px] text-slate-400 font-bold uppercase tracking-widest">Palm Pro v1.0.0 — Estate OS</p>
        </div>
      </motion.div>
    </div>
  );
};

export default LoginPage;
