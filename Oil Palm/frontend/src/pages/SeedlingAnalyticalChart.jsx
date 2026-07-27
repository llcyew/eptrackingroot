import React, { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { motion } from 'framer-motion';
import clsx from 'clsx';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Tooltip,
  Legend
} from 'chart.js';
import { Line } from 'react-chartjs-2';
import { toDisplayDate } from '../utils/dateFormat';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Tooltip, Legend);

const fadeUp = {
  hidden: { opacity: 0, y: 24 },
  visible: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 100, damping: 20 } }
};

const formatQty = (value) => {
  if (Number.isInteger(value)) return value.toString();
  return Number(value).toFixed(1).replace(/\.0$/, '');
};

const resolveSeedlingQty = (row) => Math.abs(Number(row.quantity_change ?? row.quantity ?? row.received_quantity ?? 0));

const resolveSeedlingDirection = (row) => {
  const txType = String(row.transaction_type || '').toUpperCase();
  if (['IN', 'RESTOCK'].includes(txType)) return 'IN';
  if (['OUT', 'PLANT'].includes(txType)) return 'OUT';
  return 'UNKNOWN';
};

const ymd = (dateText) => String(dateText || '').slice(0, 10);

const SeedlingAnalyticalChart = () => {
  const [transactions, setTransactions] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchData = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const txRes = await axios.get('/api/seedlings/transactions');
      setTransactions(Array.isArray(txRes.data) ? txRes.data : []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load seedling analytics data');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const seedlingDaily = useMemo(() => {
    const filtered = transactions
      .map((row) => ({
        ...row,
        _dir: resolveSeedlingDirection(row),
        _qty: resolveSeedlingQty(row),
        _date: ymd(row.created_at)
      }))
      .filter((row) => row._dir !== 'UNKNOWN' && row._qty > 0 && row._date);

    const dailyMap = new Map();
    filtered.forEach((row) => {
      const current = dailyMap.get(row._date) || { date: row._date, inQty: 0, outQty: 0 };
      if (row._dir === 'IN') current.inQty += row._qty;
      if (row._dir === 'OUT') current.outQty += row._qty;
      dailyMap.set(row._date, current);
    });

    return Array.from(dailyMap.values()).sort((a, b) => String(a.date).localeCompare(String(b.date)));
  }, [transactions]);

  const analytics = useMemo(() => {
    const sorted = [...seedlingDaily].sort((a, b) => String(a.date).localeCompare(String(b.date)));

    let cumulativeIn = 0;
    let cumulativeOut = 0;

    const rows = sorted.map((row) => {
      cumulativeIn += Number(row.inQty || 0);
      cumulativeOut += Number(row.outQty || 0);

      const seedlings_in = Number(row.inQty || 0);
      const seedlings_out = Number(row.outQty || 0);
      const daily_balance = seedlings_in - seedlings_out;
      const cumulative_balance = cumulativeIn - cumulativeOut;
      const status = cumulative_balance < 0 ? 'ERROR' : 'OK';

      return {
        date: row.date,
        seedlings_in,
        seedlings_out,
        cumulative_in: cumulativeIn,
        cumulative_out: cumulativeOut,
        daily_balance,
        cumulative_balance,
        status
      };
    });

    const firstError = rows.find((row) => row.cumulative_balance < 0) || null;

    const monthMap = new Map();
    rows.forEach((row) => {
      const month = row.date.slice(0, 7);
      const current = monthMap.get(month) || {
        month,
        total_in: 0,
        total_out: 0,
        ending_balance: 0,
        error_flag: false
      };

      current.total_in += row.seedlings_in;
      current.total_out += row.seedlings_out;
      current.ending_balance = row.cumulative_balance;
      if (row.cumulative_balance < 0) current.error_flag = true;
      monthMap.set(month, current);
    });

    const monthlySummary = Array.from(monthMap.values()).sort((a, b) => String(a.month).localeCompare(String(b.month)));

    return {
      rows,
      firstError,
      monthlySummary,
      status: firstError ? 'ERROR' : 'OK'
    };
  }, [seedlingDaily]);

  const lineChartData = useMemo(() => ({
    labels: analytics.rows.map((row) => toDisplayDate(row.date)),
    datasets: [
      {
        label: 'Cumulative IN',
        data: analytics.rows.map((row) => row.cumulative_in),
        borderColor: '#10b981',
        backgroundColor: 'rgba(16, 185, 129, 0.15)',
        borderWidth: 3,
        pointRadius: 0,
        tension: 0.2
      },
      {
        label: 'Cumulative OUT',
        data: analytics.rows.map((row) => row.cumulative_out),
        borderColor: '#e11d48',
        backgroundColor: 'rgba(225, 29, 72, 0.15)',
        borderWidth: 3,
        pointRadius: 0,
        tension: 0.2
      },
      {
        label: 'ERROR points',
        data: analytics.rows.map((row) => (row.cumulative_balance < 0 ? row.cumulative_out : null)),
        borderColor: '#ef4444',
        backgroundColor: '#ef4444',
        pointRadius: 5,
        pointHoverRadius: 6,
        showLine: false
      }
    ]
  }), [analytics.rows]);

  const commonChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: { position: 'top' }
    },
    scales: {
      x: {
        ticks: { maxRotation: 0, autoSkip: true, maxTicksLimit: 12 },
        grid: { color: 'rgba(148, 163, 184, 0.15)' }
      },
      y: {
        beginAtZero: true,
        grid: { color: 'rgba(148, 163, 184, 0.15)' }
      }
    }
  };

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 gap-6">
        <div className="bento-card h-40 animate-pulse bg-slate-50" />
        <div className="bento-card h-72 animate-pulse bg-slate-50" />
      </div>
    );
  }

  if (error) {
    return (
      <motion.div variants={fadeUp} initial="hidden" animate="visible" className="bento-card border-l-[4px] border-rose-500 bg-rose-50 p-8">
        <h3 className="text-lg font-bold text-rose-900 mb-2">Failed to Load Seedling Analytical Chart</h3>
        <p className="text-sm text-rose-700 mb-4">{error}</p>
        <button onClick={fetchData} className="px-4 py-2 bg-rose-600 text-white rounded-lg font-bold text-sm hover:bg-rose-700 transition-colors">Retry</button>
      </motion.div>
    );
  }

  return (
    <motion.div variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.08 } } }} initial="hidden" animate="visible" className="space-y-6 pb-12">
      <motion.div variants={fadeUp} className={clsx('rounded-2xl border px-4 py-3', analytics.status === 'ERROR' ? 'bg-rose-50 border-rose-200' : 'bg-emerald-50 border-emerald-200')}>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div>
            <p className="text-[10px] uppercase tracking-widest font-bold text-slate-500">Status</p>
            <p className={clsx('text-sm font-bold mt-1', analytics.status === 'ERROR' ? 'text-rose-700' : 'text-emerald-700')}>{analytics.status}</p>
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-widest font-bold text-slate-500">First Error Date</p>
            <p className="text-sm font-bold text-slate-800 mt-1">{analytics.firstError ? toDisplayDate(analytics.firstError.date) : '-'}</p>
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-widest font-bold text-slate-500">Affected Month</p>
            <p className="text-sm font-bold text-slate-800 mt-1">{analytics.firstError ? analytics.firstError.date.slice(0, 7) : '-'}</p>
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-widest font-bold text-slate-500">Deficit</p>
            <p className={clsx('text-sm font-bold mt-1', analytics.firstError ? 'text-rose-700' : 'text-slate-800')}>
              {analytics.firstError ? formatQty(analytics.firstError.cumulative_balance) : '0'}
            </p>
          </div>
        </div>
      </motion.div>

      <motion.div variants={fadeUp} className="bento-card">
        <h3 className="text-lg font-bold text-slate-900 tracking-tighter mb-4">Cumulative In/Out Chart</h3>
        <div className="h-[340px]">
          <Line data={lineChartData} options={commonChartOptions} />
        </div>
      </motion.div>

    </motion.div>
  );
};

export default SeedlingAnalyticalChart;
