import { useState, useEffect } from 'react';
import {
  ArrowLeft, Search, Download, ExternalLink,
  CheckCircle2, XCircle, Clock, ShieldCheck,
  LayoutDashboard, Package, BarChart3, Wallet,
  Settings, HelpCircle, Plus, Loader2,
  TrendingUp, TrendingDown, ShoppingBag, Star
} from 'lucide-react';
import { motion } from 'motion/react';
import { Link } from 'react-router-dom';
import { cn } from '../lib/utils';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabaseClient';
import { useLanguage } from '../context/LanguageContext';

const STATUS_CFG: Record<string, { label: string; cls: string; icon: typeof CheckCircle2 }> = {
  completed:  { label: 'completed',  cls: 'bg-green-500/10 text-green-400',  icon: CheckCircle2 },
  delivering: { label: 'delivering', cls: 'bg-blue-500/10 text-blue-400',    icon: Clock },
  paid:       { label: 'paid',       cls: 'bg-yellow-500/10 text-yellow-400',icon: Clock },
  refunded:   { label: 'refunded',   cls: 'bg-orange-500/10 text-orange-400',icon: TrendingDown },
  disputed:   { label: 'dispute',    cls: 'bg-red-500/10 text-red-400',      icon: XCircle },
  cancelled:  { label: 'cancelled',  cls: 'bg-gray-500/10 text-gray-400',    icon: XCircle },
};

export default function SalesHistoryPage() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [sales, setSales] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data: rawOrders, error } = await supabase
        .from('orders')
        .select('*, product:products(name, title, image_url, images)')
        .eq('seller_id', user.id)
        .order('created_at', { ascending: false });

      if (!error && rawOrders) {
        const buyerIds = [...new Set(rawOrders.map((o: any) => o.buyer_id).filter(Boolean))];
        let buyerMap: Record<string, string> = {};
        if (buyerIds.length > 0) {
          const { data: profiles } = await supabase
            .from('profiles').select('id, username, display_name').in('id', buyerIds);
          if (profiles)
            buyerMap = Object.fromEntries(profiles.map((p: any) => [p.id, p.display_name || p.username]));
        }
        setSales(rawOrders.map((o: any) => ({
          ...o,
          buyerName: buyerMap[o.buyer_id] || o.buyer_id?.slice(0, 8) || 'Unknown',
        })));
      }
      setIsLoading(false);
    })();
  }, [user]);

  // ── Stats ────────────────────────────────────────────────────────
  const totalRevenue   = sales.filter(s => s.status === 'completed').reduce((s, o) => s + Number(o.seller_payout || o.amount * 0.95), 0);
  const totalOrders    = sales.length;
  const completedOrders = sales.filter(s => s.status === 'completed').length;
  const pendingAmount  = sales.filter(s => ['paid','delivering'].includes(s.status)).reduce((s, o) => s + Number(o.amount), 0);
  const completionRate = totalOrders > 0 ? Math.round((completedOrders / totalOrders) * 100) : 0;
  const avgOrderValue  = totalOrders > 0 ? sales.reduce((s, o) => s + Number(o.amount), 0) / totalOrders : 0;

  // ── Mini chart (last 7 days) ─────────────────────────────────────
  const chartData = (() => {
    const days = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(); d.setDate(d.getDate() - (6 - i));
      return { label: d.toLocaleDateString('th-TH', { weekday: 'short' }), date: d.toDateString(), value: 0 };
    });
    sales.filter(s => s.status === 'completed').forEach(s => {
      const d = new Date(s.created_at).toDateString();
      const day = days.find(x => x.date === d);
      if (day) day.value += Number(s.seller_payout || s.amount * 0.95);
    });
    return days;
  })();
  const chartMax = Math.max(...chartData.map(d => d.value), 1);

  // ── Filter ───────────────────────────────────────────────────────
  const filtered = sales.filter(s => {
    const name = (s.product?.name || s.product?.title || '').toLowerCase();
    const buyer = (s.buyerName || '').toLowerCase();
    const matchSearch = name.includes(searchQuery.toLowerCase()) || buyer.includes(searchQuery.toLowerCase());
    const matchStatus = statusFilter === 'all' || s.status === statusFilter;
    return matchSearch && matchStatus;
  });

  const exportCSV = () => {
    const rows = filtered.map(s => [
      s.id, s.product?.name || s.product?.title || '—', s.buyerName,
      new Date(s.created_at).toLocaleDateString('th-TH'),
      Number(s.amount).toFixed(2), s.status,
    ]);
    const csv = [['Order ID','Item','Buyer','Date','Amount','Status'], ...rows]
      .map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const a = Object.assign(document.createElement('a'), {
      href: URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' })),
      download: `sales-${new Date().toISOString().slice(0,10)}.csv`,
    });
    a.click();
  };

  return (
    <div className="flex min-h-screen pt-16 bg-brand-dark">
      {/* Sidebar */}
      <aside className="w-64 border-r border-white/5 bg-brand-surface/50 hidden lg:flex flex-col p-6 gap-8">
        <Link to="/" className="flex items-center gap-3 px-2 group">
          <div className="w-10 h-10 bg-brand-primary/20 rounded-xl flex items-center justify-center group-hover:bg-brand-primary/30 transition-colors">
            <ShieldCheck className="text-brand-primary w-6 h-6" />
          </div>
          <div>
            <h3 className="font-bold text-sm">JATKUBX</h3>
            <p className="text-[10px] text-gray-500 font-bold uppercase tracking-widest">Seller Hub</p>
          </div>
        </Link>
        <nav className="space-y-1">
          <NavItem icon={LayoutDashboard} label={t('sidebar.dashboard')} to="/seller-hub" />
          <NavItem icon={Package}         label={t('sidebar.inventory')} to="/inventory" />
          <NavItem icon={BarChart3}       label={t('sales.title')}       to="/sales-history" active />
          <NavItem icon={Wallet}          label={t('sidebar.payouts')}   to="/wallet" />
          <div className="pt-4 mt-4 border-t border-white/5">
            <Link to="/" className="flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium text-gray-400 hover:bg-white/5 hover:text-white transition-all">
              <ArrowLeft className="w-5 h-5" /> {t('sidebar.exitHub')}
            </Link>
          </div>
        </nav>
        <div className="mt-auto space-y-2">
          <NavItem icon={Settings}   label={t('sidebar.settings')} to="/profile" />
          <NavItem icon={HelpCircle} label={t('sidebar.support')}  to="/support" />
        </div>
      </aside>

      {/* Main */}
      <div className="flex-1 p-6 lg:p-8 overflow-y-auto">
        <div className="max-w-6xl mx-auto space-y-8">

          {/* Header */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Link to="/seller-hub" className="p-2 hover:bg-white/5 rounded-xl text-gray-400 transition-colors">
                <ArrowLeft className="w-5 h-5" />
              </Link>
              <div>
                <h1 className="text-2xl font-display font-black">{t('sales.title')}</h1>
                <p className="text-sm text-gray-500">{t('sales.sub')}</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Link to="/sell" className="hidden sm:flex items-center gap-2 px-4 py-2 bg-brand-primary text-brand-dark font-bold rounded-xl text-sm hover:scale-105 transition-transform">
                <Plus className="w-4 h-4" /> {t('sales.newListing')}
              </Link>
              <button onClick={exportCSV} disabled={filtered.length === 0}
                className="flex items-center gap-2 px-4 py-2 bg-white/5 border border-white/10 rounded-xl text-xs font-bold hover:bg-white/10 transition-colors disabled:opacity-40">
                <Download className="w-4 h-4" /> {t('sales.export')}
              </button>
            </div>
          </div>

          {isLoading ? (
            <div className="flex justify-center py-24"><Loader2 className="w-8 h-8 animate-spin text-brand-primary" /></div>
          ) : (
            <>
              {/* Stats Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard
                  label={t('sales.revenue')}
                  value={`฿${totalRevenue.toLocaleString(undefined, { maximumFractionDigits: 0 })}`}
                  icon={TrendingUp} color="text-green-400" bg="bg-green-500/10"
                  sub={`${completedOrders} ${t('sales.completedOrders')}`}
                />
                <StatCard
                  label={t('sales.orders')}
                  value={String(totalOrders)}
                  icon={ShoppingBag} color="text-brand-primary" bg="bg-brand-primary/10"
                  sub={`Avg ฿${avgOrderValue.toLocaleString(undefined, { maximumFractionDigits: 0 })} ${t('sales.perOrder')}`}
                />
                <StatCard
                  label={t('sales.rate')}
                  value={`${completionRate}%`}
                  icon={Star} color="text-yellow-400" bg="bg-yellow-500/10"
                  sub={`${completedOrders} / ${totalOrders} ${t('sales.ordersLabel')}`}
                />
                <StatCard
                  label={t('sales.pending')}
                  value={`฿${pendingAmount.toLocaleString(undefined, { maximumFractionDigits: 0 })}`}
                  icon={Clock} color="text-orange-400" bg="bg-orange-500/10"
                  sub={`${sales.filter(s => ['paid','delivering'].includes(s.status)).length} ${t('sales.ordersLabel')}`}
                />
              </div>

              {/* Chart */}
              <div className="bg-brand-surface border border-white/5 rounded-2xl p-6">
                <h3 className="text-sm font-bold text-gray-400 uppercase tracking-widest mb-6">{t('sales.chart')}</h3>
                <div className="flex items-end gap-3 h-32">
                  {chartData.map((d, i) => (
                    <div key={i} className="flex-1 flex flex-col items-center gap-2">
                      <span className="text-[10px] text-gray-500 font-bold">
                        {d.value > 0 ? `฿${(d.value / 1000).toFixed(1)}K` : ''}
                      </span>
                      <div className="w-full rounded-t-lg bg-white/5 relative overflow-hidden" style={{ height: '80px' }}>
                        <motion.div
                          initial={{ height: 0 }}
                          animate={{ height: `${(d.value / chartMax) * 100}%` }}
                          transition={{ duration: 0.6, delay: i * 0.05, ease: 'easeOut' }}
                          className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-brand-primary to-brand-primary/50 rounded-t-lg"
                        />
                      </div>
                      <span className="text-[10px] text-gray-500">{d.label}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Filter row */}
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                  <input
                    type="text" placeholder={t('sales.search')}
                    value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
                    className="w-full bg-brand-surface border border-white/10 rounded-xl py-2.5 pl-11 pr-4 text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary/50 transition-all"
                  />
                </div>
                <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}
                  className="px-4 py-2.5 bg-[#1a1a1a] text-white border border-white/10 rounded-xl text-sm font-bold focus:outline-none focus:ring-1 focus:ring-brand-primary/50 cursor-pointer">
                  {[
                    { value: 'all', label: t('sales.allStatus') },
                    { value: 'completed', label: t('status.completed') },
                    { value: 'delivering', label: t('status.delivering') },
                    { value: 'paid', label: t('status.paid') },
                    { value: 'refunded', label: t('status.refunded') },
                    { value: 'cancelled', label: t('status.cancelled') },
                  ].map(o => (
                    <option key={o.value} value={o.value} style={{ backgroundColor: '#1a1a1a', color: '#f3f4f6' }}>{o.label}</option>
                  ))}
                </select>
              </div>

              {/* Table */}
              <div className="bg-brand-surface border border-white/5 rounded-2xl overflow-hidden">
                {filtered.length === 0 ? (
                  <div className="py-20 text-center space-y-3 opacity-30">
                    <BarChart3 className="w-12 h-12 mx-auto" />
                    <p className="text-sm">{t('sales.empty')}</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead>
                        <tr className="text-[10px] font-bold text-gray-500 uppercase tracking-widest border-b border-white/5">
                          <th className="text-left px-6 py-4">{t('sales.colProduct')}</th>
                          <th className="text-left px-6 py-4">{t('sales.colBuyer')}</th>
                          <th className="text-left px-6 py-4">{t('sales.colDate')}</th>
                          <th className="text-right px-6 py-4">{t('sales.colAmount')}</th>
                          <th className="text-right px-6 py-4">{t('sales.colNet')}</th>
                          <th className="text-left px-6 py-4">{t('sales.colStatus')}</th>
                          <th className="px-6 py-4" />
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5">
                        {filtered.map((sale) => {
                          const name  = sale.product?.name || sale.product?.title || 'Unknown';
                          const img   = sale.product?.image_url || sale.product?.images?.[0] || `https://picsum.photos/seed/${sale.id}/80/80`;
                          const date  = new Date(sale.created_at).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' });
                          const cfg   = STATUS_CFG[sale.status] || STATUS_CFG.cancelled;
                          const Icon  = cfg.icon;
                          const payout = Number(sale.seller_payout || sale.amount * 0.95);
                          return (
                            <motion.tr key={sale.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                              className="hover:bg-white/3 transition-colors">
                              <td className="px-6 py-4">
                                <div className="flex items-center gap-3">
                                  <img src={img} className="w-10 h-10 rounded-xl object-cover bg-white/5 shrink-0" alt="" />
                                  <div>
                                    <p className="font-bold text-sm leading-snug line-clamp-1">{name}</p>
                                    <p className="text-[10px] text-gray-500 font-mono">#{sale.id.slice(0,8).toUpperCase()}</p>
                                  </div>
                                </div>
                              </td>
                              <td className="px-6 py-4">
                                <div className="flex items-center gap-2">
                                  <img src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${sale.buyerName}`} className="w-6 h-6 rounded-full bg-white/10" alt="" />
                                  <span className="text-sm">{sale.buyerName}</span>
                                </div>
                              </td>
                              <td className="px-6 py-4 text-sm text-gray-400 whitespace-nowrap">{date}</td>
                              <td className="px-6 py-4 text-right">
                                <span className="font-bold text-sm">฿{Number(sale.amount).toLocaleString()}</span>
                              </td>
                              <td className="px-6 py-4 text-right">
                                <span className={cn('font-display font-black text-base', sale.status === 'completed' ? 'text-green-400' : 'text-gray-500')}>
                                  {sale.status === 'completed' ? `฿${payout.toLocaleString(undefined, { maximumFractionDigits: 0 })}` : '—'}
                                </span>
                              </td>
                              <td className="px-6 py-4">
                                <span className={cn('inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold', cfg.cls)}>
                                  <Icon className="w-3 h-3" /> {t(`status.${cfg.label}`)}
                                </span>
                              </td>
                              <td className="px-6 py-4">
                                <Link to={`/messages?orderId=${sale.id}`}
                                  className="p-1.5 hover:bg-white/10 rounded-lg transition-colors text-gray-500 hover:text-brand-primary inline-block">
                                  <ExternalLink className="w-4 h-4" />
                                </Link>
                              </td>
                            </motion.tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
                <div className="px-6 py-3 border-t border-white/5 flex items-center justify-between">
                  <p className="text-xs text-gray-500">
                    {t('sales.showing')} {filtered.length} {t('sales.of')} {sales.length} {t('sales.items')}
                  </p>
                  {filtered.length > 0 && (
                    <p className="text-xs text-gray-500">
                      {t('sales.total')}: <span className="text-brand-primary font-bold">
                        ฿{filtered.reduce((s, o) => s + Number(o.amount), 0).toLocaleString()}
                      </span>
                    </p>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function StatCard({ label, value, icon: Icon, color, bg, sub }: {
  label: string; value: string; icon: any; color: string; bg: string; sub: string;
}) {
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
      className="bg-brand-surface border border-white/5 rounded-2xl p-5 space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-xs text-gray-500 font-medium leading-tight">{label}</p>
        <div className={cn('w-9 h-9 rounded-xl flex items-center justify-center shrink-0', bg)}>
          <Icon className={cn('w-4 h-4', color)} />
        </div>
      </div>
      <p className={cn('text-2xl font-display font-black', color)}>{value}</p>
      <p className="text-[11px] text-gray-500">{sub}</p>
    </motion.div>
  );
}

function NavItem({ icon: Icon, label, to = '#', active = false }: { icon: any; label: string; to?: string; active?: boolean }) {
  return (
    <Link to={to} className={cn(
      'flex items-center gap-3 px-4 py-3 rounded-xl transition-all font-medium text-sm',
      active ? 'bg-brand-primary/10 text-brand-primary border border-brand-primary/20' : 'text-gray-400 hover:bg-white/5 hover:text-white'
    )}>
      <Icon className="w-5 h-5" />{label}
    </Link>
  );
}

