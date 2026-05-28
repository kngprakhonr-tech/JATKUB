import { useState, useEffect } from 'react';
import {
  ArrowUpRight, ArrowDownLeft, ShoppingCart,
  Search, Filter, Download, Loader2,
  TrendingUp, Wallet,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { supabase } from '../lib/supabaseClient';

interface Tx {
  id: string;
  type: string;
  amount: number;
  method: string | null;
  status: string;
  description: string | null;
  created_at: string;
}

export default function TransactionsPage() {
  const { user } = useAuth();
  const { t, lang } = useLanguage();
  const [txs, setTxs] = useState<Tx[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [showFilter, setShowFilter] = useState(false);

  const TYPE_CFG = {
    Deposit:  { label: t('tx.typeDeposit'),  icon: ArrowDownLeft, color: 'text-green-400',       bg: 'bg-green-500/10',       sign: '+' },
    Withdraw: { label: t('tx.typeWithdraw'), icon: ArrowUpRight,  color: 'text-red-400',         bg: 'bg-red-500/10',         sign: '-' },
    Purchase: { label: t('tx.typePurchase'), icon: ShoppingCart,  color: 'text-yellow-400',      bg: 'bg-yellow-500/10',      sign: '-' },
    Payout:   { label: t('tx.typePayout'),   icon: TrendingUp,    color: 'text-brand-primary',   bg: 'bg-brand-primary/10',   sign: '+' },
  } as Record<string, { label: string; icon: any; color: string; bg: string; sign: string }>;

  const STATUS_CFG = {
    Completed: { label: t('tx.statusCompleted'), cls: 'bg-green-500/10 text-green-400' },
    Pending:   { label: t('tx.statusPending'),   cls: 'bg-yellow-500/10 text-yellow-400' },
    Rejected:  { label: t('tx.statusRejected'),  cls: 'bg-red-500/10 text-red-400' },
    Failed:    { label: t('tx.statusFailed'),    cls: 'bg-red-500/10 text-red-400' },
  } as Record<string, { label: string; cls: string }>;

  const FILTERS = [
    { key: 'all',      label: t('tx.filterAll') },
    { key: 'Deposit',  label: t('tx.typeDeposit') },
    { key: 'Withdraw', label: t('tx.typeWithdraw') },
    { key: 'Purchase', label: t('tx.typePurchase') },
  ];

  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data } = await supabase
        .from('transactions')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });
      setTxs((data || []) as Tx[]);
      setLoading(false);
    })();
  }, [user]);

  const totalDeposit  = txs.filter(tx => tx.type === 'Deposit'  && tx.status === 'Completed').reduce((s, tx) => s + tx.amount, 0);
  const totalWithdraw = txs.filter(tx => tx.type === 'Withdraw' && tx.status === 'Completed').reduce((s, tx) => s + tx.amount, 0);
  const totalSpent    = txs.filter(tx => tx.type === 'Purchase' && tx.status === 'Completed').reduce((s, tx) => s + tx.amount, 0);
  const totalPayout   = txs.filter(tx => tx.type === 'Payout'   && tx.status === 'Completed').reduce((s, tx) => s + tx.amount, 0);

  const filtered = txs.filter(tx => {
    const matchType = typeFilter === 'all' || tx.type === typeFilter;
    const matchSearch = !search ||
      (tx.description || '').toLowerCase().includes(search.toLowerCase()) ||
      (tx.method || '').toLowerCase().includes(search.toLowerCase()) ||
      tx.type.toLowerCase().includes(search.toLowerCase());
    return matchType && matchSearch;
  });

  const exportCSV = () => {
    const rows = filtered.map(tx => [
      tx.id, tx.type, tx.amount, tx.method || '', tx.status,
      tx.description || '', new Date(tx.created_at).toLocaleString('th-TH'),
    ]);
    const csv = [['ID','Type','Amount','Method','Status','Description','Date'], ...rows]
      .map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const a = Object.assign(document.createElement('a'), {
      href: URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' })),
      download: `transactions-${new Date().toISOString().slice(0,10)}.csv`,
    });
    a.click();
  };

  const fmtDate = (iso: string) => {
    const d = new Date(iso);
    const diff = Date.now() - d.getTime();
    if (diff < 60000)    return t('time.justNow');
    if (diff < 3600000)  return `${Math.floor(diff/60000)} ${t('time.minAgo')}`;
    if (diff < 86400000) return `${Math.floor(diff/3600000)} ${t('time.hrAgo')}`;
    return d.toLocaleDateString(lang === 'th' ? 'th-TH' : 'en-GB', { day: 'numeric', month: 'short', year: '2-digit', hour: '2-digit', minute: '2-digit' });
  };

  const STATS = [
    { label: t('tx.statDeposit'),  value: totalDeposit,  icon: ArrowDownLeft, color: 'text-green-400',      bg: 'bg-green-500/10' },
    { label: t('tx.statWithdraw'), value: totalWithdraw, icon: ArrowUpRight,  color: 'text-red-400',        bg: 'bg-red-500/10' },
    { label: t('tx.statSpent'),    value: totalSpent,    icon: ShoppingCart,  color: 'text-yellow-400',     bg: 'bg-yellow-500/10' },
    { label: t('tx.statPayout'),   value: totalPayout,   icon: TrendingUp,    color: 'text-brand-primary',  bg: 'bg-brand-primary/10' },
  ];

  return (
    <div className="min-h-screen pt-20 pb-12 px-4 bg-brand-dark">
      <div className="max-w-3xl mx-auto space-y-6">

        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-display font-black">{t('tx.title')}</h1>
            <p className="text-sm text-gray-500 mt-0.5">{t('tx.sub')}</p>
          </div>
          <button onClick={exportCSV} disabled={filtered.length === 0}
            className="flex items-center gap-2 px-4 py-2 bg-white/5 border border-white/10 rounded-xl text-xs font-bold hover:bg-white/10 transition-colors disabled:opacity-40">
            <Download className="w-4 h-4" /> {t('tx.export')}
          </button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {STATS.map(s => (
            <div key={s.label} className="bg-brand-surface border border-white/5 rounded-2xl p-4 space-y-2">
              <div className={cn('w-8 h-8 rounded-xl flex items-center justify-center', s.bg)}>
                <s.icon className={cn('w-4 h-4', s.color)} />
              </div>
              <p className={cn('text-xl font-display font-black', s.color)}>
                ฿{s.value.toLocaleString(undefined, { maximumFractionDigits: 0 })}
              </p>
              <p className="text-[11px] text-gray-500">{s.label}</p>
            </div>
          ))}
        </div>

        {/* Search + filter */}
        <div className="flex gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
            <input
              type="text" placeholder={t('tx.search')}
              value={search} onChange={e => setSearch(e.target.value)}
              className="w-full bg-brand-surface border border-white/10 rounded-xl py-2.5 pl-10 pr-4 text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
            />
          </div>
          <button onClick={() => setShowFilter(v => !v)}
            className={cn('flex items-center gap-2 px-4 py-2.5 border rounded-xl text-sm font-bold transition-all',
              showFilter ? 'bg-brand-primary/10 border-brand-primary/30 text-brand-primary' : 'bg-white/5 border-white/10 text-gray-400 hover:bg-white/10')}>
            <Filter className="w-4 h-4" /> {t('tx.filter')}
          </button>
        </div>

        <AnimatePresence>
          {showFilter && (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}
              className="flex gap-2 flex-wrap overflow-hidden">
              {FILTERS.map(f => (
                <button key={f.key} onClick={() => setTypeFilter(f.key)}
                  className={cn('px-4 py-2 rounded-xl text-sm font-bold border transition-all',
                    typeFilter === f.key ? 'bg-brand-primary text-brand-dark border-transparent' : 'bg-white/5 border-white/10 text-gray-400 hover:border-white/20')}>
                  {f.label}
                </button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>

        {/* List */}
        {loading ? (
          <div className="flex justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-brand-primary" /></div>
        ) : filtered.length === 0 ? (
          <div className="py-20 text-center space-y-3 opacity-30">
            <Wallet className="w-12 h-12 mx-auto" />
            <p className="text-sm">{t('tx.empty')}</p>
          </div>
        ) : (
          <div className="bg-brand-surface border border-white/5 rounded-2xl overflow-hidden divide-y divide-white/5">
            {filtered.map((tx, i) => {
              const cfg  = TYPE_CFG[tx.type] || TYPE_CFG.Deposit;
              const sCfg = STATUS_CFG[tx.status] || STATUS_CFG.Pending;
              const Icon = cfg.icon;
              const isPositive = cfg.sign === '+';
              return (
                <motion.div key={tx.id} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.02 }}
                  className="flex items-center gap-4 px-5 py-4 hover:bg-white/3 transition-colors">
                  <div className={cn('w-10 h-10 rounded-xl flex items-center justify-center shrink-0', cfg.bg)}>
                    <Icon className={cn('w-5 h-5', cfg.color)} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-bold text-sm">{cfg.label}</p>
                      <span className={cn('text-[10px] font-bold px-2 py-0.5 rounded-full', sCfg.cls)}>{sCfg.label}</span>
                    </div>
                    <p className="text-xs text-gray-500 truncate">
                      {tx.description || tx.method || cfg.label} · {fmtDate(tx.created_at)}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className={cn('font-display font-black text-lg', isPositive ? 'text-green-400' : 'text-red-400')}>
                      {cfg.sign}฿{tx.amount.toLocaleString()}
                    </p>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}

        <p className="text-center text-xs text-gray-600">{filtered.length} {t('tx.count')}</p>
      </div>
    </div>
  );
}
