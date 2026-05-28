import React, { useState, useEffect } from 'react';
import {
  LayoutDashboard, Package, BarChart3, Wallet, Settings, HelpCircle,
  Plus, Search, TrendingUp, Lock, Info, Zap, MessageSquare,
  ShieldCheck, ArrowLeft, Loader2, ExternalLink, ArrowUpRight, ChevronRight,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import {
  BarChart, Bar, XAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell,
} from 'recharts';
import { cn } from '../lib/utils';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import SellerRank from '../components/SellerRank';

interface ActiveListing {
  id: string;
  title: string;
  name: string;
  game_name: string;
  price: number;
  status: string;
  image_url: string | null;
  images: string[] | null;
}

interface EscrowOrder {
  id: string;
  amount: number;
  status: string;
  escrow_status: string;
  created_at: string;
  product: { title: string } | null;
  buyer: { username: string } | null;
}

interface RevenuePoint { date: string; revenue: number }

export default function SellerDashboard() {
  const { user } = useAuth();
  const { t, lang } = useLanguage();
  const navigate = useNavigate();

  const [totalEarnings, setTotalEarnings]   = useState(0);
  const [pendingPayouts, setPendingPayouts] = useState(0);
  const [salesCount, setSalesCount]         = useState(0);
  const [activeListings, setActiveListings] = useState<ActiveListing[]>([]);
  const [escrowOrders, setEscrowOrders]     = useState<EscrowOrder[]>([]);
  const [revenueData, setRevenueData]       = useState<RevenuePoint[]>([]);
  const [loading, setLoading]               = useState(true);
  const [orderSearch, setOrderSearch]       = useState('');

  const [sellerApproved, setSellerApproved] = useState<boolean | null>(null);

  useEffect(() => {
    if (!user) return;
    supabase.from('sellers_onboarding').select('status').eq('user_id', user.id).maybeSingle()
      .then(({ data }) => setSellerApproved(data?.status === 'approved'));
  }, [user]);

  useEffect(() => {
    if (!user) return;
    const load = async () => {
      setLoading(true);
      await Promise.all([fetchEarnings(), fetchListings(), fetchEscrow(), fetchRevenue()]);
      setLoading(false);
    };
    load();
  }, [user]);

  const fetchEarnings = async () => {
    if (!user) return;
    const { data } = await supabase
      .from('orders').select('seller_payout, amount, escrow_status, status')
      .eq('seller_id', user.id);
    if (data) {
      const completed = data.filter(o => o.status === 'completed');
      setTotalEarnings(completed.reduce((s, o) => s + Number(o.seller_payout || o.amount), 0));
      setSalesCount(completed.length);
      const pending = data.filter(o => o.escrow_status === 'holding' && o.status !== 'cancelled' && o.status !== 'refunded');
      setPendingPayouts(pending.reduce((s, o) => s + Number(o.amount), 0));
    }
  };

  const fetchListings = async () => {
    if (!user) return;
    const { data } = await supabase
      .from('products').select('id, title, name, game_name, price, status, image_url, images')
      .eq('seller_id', user.id).in('status', ['active', 'available'])
      .order('created_at', { ascending: false }).limit(5);
    if (data) setActiveListings(data as any);
  };

  const fetchEscrow = async () => {
    if (!user) return;
    const { data } = await supabase
      .from('orders')
      .select('id, buyer_id, amount, status, escrow_status, created_at, product:products(title)')
      .eq('seller_id', user.id)
      .not('status', 'in', '("completed","cancelled","refunded")')
      .order('created_at', { ascending: false }).limit(4);
    if (data) {
      const buyerIds = [...new Set(data.map((o: any) => o.buyer_id).filter(Boolean))];
      let buyerMap: Record<string, string> = {};
      if (buyerIds.length > 0) {
        const { data: profiles } = await supabase.from('profiles').select('id, username, display_name').in('id', buyerIds);
        if (profiles) buyerMap = Object.fromEntries(profiles.map((p: any) => [p.id, p.display_name || p.username]));
      }
      setEscrowOrders(data.map((o: any) => ({
        ...o,
        buyer: { username: buyerMap[o.buyer_id] || o.buyer_id?.slice(0, 8) || '-' },
      })) as unknown as EscrowOrder[]);
    }
  };

  const fetchRevenue = async () => {
    if (!user) return;
    const since = new Date(Date.now() - 14 * 86400000).toISOString();
    const { data } = await supabase
      .from('orders').select('created_at, seller_payout, amount')
      .eq('seller_id', user.id).eq('status', 'completed')
      .gte('created_at', since).order('created_at', { ascending: true });
    if (data) {
      const locale = lang === 'th' ? 'th-TH' : 'en-GB';
      const byDay: Record<string, number> = {};
      data.forEach(o => {
        const day = new Date(o.created_at).toLocaleDateString(locale, { month: 'short', day: 'numeric' });
        byDay[day] = (byDay[day] || 0) + Number(o.seller_payout || o.amount);
      });
      const points: RevenuePoint[] = [];
      for (let i = 13; i >= 0; i--) {
        const d = new Date(Date.now() - i * 86400000);
        const label = d.toLocaleDateString(locale, { month: 'short', day: 'numeric' });
        points.push({ date: label, revenue: byDay[label] || 0 });
      }
      setRevenueData(points);
    }
  };

  const filteredEscrow = escrowOrders.filter(o => {
    if (!orderSearch) return true;
    const q = orderSearch.toLowerCase();
    return (o.product?.title || '').toLowerCase().includes(q) ||
           (o.buyer?.username || '').toLowerCase().includes(q);
  });

  const STATUS_LABEL: Record<string, string> = {
    paid:       t('status.paid'),
    delivering: t('status.delivering'),
    completed:  t('status.completed'),
    cancelled:  t('status.cancelled'),
    refunded:   t('status.refunded'),
    disputed:   t('status.dispute'),
  };

  if (sellerApproved === false) {
    return (
      <div className="flex min-h-screen pt-16 bg-brand-dark items-center justify-center">
        <div className="text-center space-y-4 max-w-sm px-6">
          <ShieldCheck className="w-16 h-16 text-yellow-400 mx-auto" />
          <h2 className="text-2xl font-display font-black">ยังไม่ได้รับอนุมัติ</h2>
          <p className="text-gray-400">คุณต้องได้รับการอนุมัติเป็นผู้ขายก่อนจึงจะเข้าใช้งาน Seller Hub ได้</p>
          <Link to="/verify-seller" className="inline-block px-6 py-3 bg-brand-primary text-brand-dark font-bold rounded-xl hover:scale-[1.02] transition-transform">
            สมัครเป็นผู้ขาย
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen pt-16 bg-brand-dark">

      {/* ── Sidebar ─────────────────────────────────────────── */}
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
          <SideLink icon={LayoutDashboard} label={t('sidebar.dashboard')} to="/seller-hub" active />
          <SideLink icon={Package}         label={t('sidebar.inventory')}  to="/inventory" />
          <SideLink icon={BarChart3}        label={t('sales.title')}        to="/sales-history" />
          <SideLink icon={Wallet}           label={t('nav.wallet')}         to="/wallet" />
          <div className="pt-4 mt-4 border-t border-white/5">
            <Link to="/" className="w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all font-medium text-sm text-gray-400 hover:bg-white/5 hover:text-white">
              <ArrowLeft className="w-5 h-5" />
              {t('dash.exitHub')}
            </Link>
          </div>
        </nav>

        <div>
          <Link to="/sell" className="w-full py-3 bg-brand-secondary text-white font-bold rounded-xl hover:scale-[1.02] transition-transform flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(0,212,255,0.2)]">
            <Plus className="w-4 h-4" />
            {t('dash.listAsset')}
          </Link>
        </div>

        <div className="mt-auto space-y-1">
          <SideLink icon={Settings}   label={t('wallet.settings')} to="/profile" />
          <SideLink icon={HelpCircle} label={t('nav.support')}     to="/support" />
        </div>
      </aside>

      {/* ── Main ────────────────────────────────────────────── */}
      <div className="flex-1 p-6 lg:p-8 overflow-y-auto">
        <div className="max-w-7xl mx-auto space-y-8">

          {/* Top bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <Link to="/" className="p-2 hover:bg-white/5 rounded-xl text-gray-400 transition-colors lg:hidden">
                <ArrowLeft className="w-5 h-5" />
              </Link>
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl overflow-hidden bg-brand-surface border border-white/10 shrink-0 hidden sm:block">
                  <img src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${user?.id}`} alt="Avatar" className="w-full h-full" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h1 className="text-2xl font-display font-black">{t('dash.title')}</h1>
                    <span className="hidden sm:inline text-[10px] font-bold px-2 py-0.5 rounded-full bg-green-500/10 border border-green-500/20 text-green-400 uppercase tracking-wider">✓ Verified</span>
                  </div>
                  <p className="text-sm text-gray-500 mt-0.5">{user?.email}</p>
                </div>
              </div>
            </div>
            <div className="relative hidden md:block">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
              <input
                type="text" placeholder={t('dash.searchOrders')}
                value={orderSearch} onChange={e => setOrderSearch(e.target.value)}
                className="bg-white/5 border border-white/10 rounded-xl py-2 pl-10 pr-4 text-sm focus:outline-none focus:ring-1 focus:ring-brand-primary/50 w-56"
              />
            </div>
          </div>

          {/* ── Quick Actions row ────────────────────────── */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <button
              onClick={() => navigate('/sell')}
              className="group relative flex items-center gap-4 p-5 rounded-2xl bg-brand-primary/10 border border-brand-primary/20 hover:bg-brand-primary/20 hover:border-brand-primary/40 transition-all overflow-hidden"
            >
              <div className="absolute inset-0 bg-gradient-to-r from-brand-primary/0 to-brand-primary/5 opacity-0 group-hover:opacity-100 transition-opacity" />
              <div className="w-10 h-10 bg-brand-primary/20 rounded-xl flex items-center justify-center shrink-0 group-hover:bg-brand-primary/30 transition-colors">
                <Plus className="w-5 h-5 text-brand-primary" />
              </div>
              <span className="font-bold text-sm text-brand-primary flex-1 text-left">{t('dash.newListing')}</span>
              <ChevronRight className="w-4 h-4 text-brand-primary/40 group-hover:text-brand-primary group-hover:translate-x-0.5 transition-all" />
            </button>

            <button
              onClick={() => navigate('/inventory')}
              className="group relative flex items-center gap-4 p-5 rounded-2xl bg-brand-secondary/10 border border-brand-secondary/20 hover:bg-brand-secondary/20 hover:border-brand-secondary/40 transition-all overflow-hidden"
            >
              <div className="absolute inset-0 bg-gradient-to-r from-brand-secondary/0 to-brand-secondary/5 opacity-0 group-hover:opacity-100 transition-opacity" />
              <div className="w-10 h-10 bg-brand-secondary/20 rounded-xl flex items-center justify-center shrink-0 group-hover:bg-brand-secondary/30 transition-colors">
                <Zap className="w-5 h-5 text-brand-secondary" />
              </div>
              <span className="font-bold text-sm text-brand-secondary flex-1 text-left">{t('dash.manageInv')}</span>
              <ChevronRight className="w-4 h-4 text-brand-secondary/40 group-hover:text-brand-secondary group-hover:translate-x-0.5 transition-all" />
            </button>

            <button
              onClick={() => navigate('/wallet')}
              className="group relative flex items-center gap-4 p-5 rounded-2xl bg-white/5 border border-white/10 hover:bg-white/8 hover:border-white/20 transition-all overflow-hidden"
            >
              <div className="absolute inset-0 bg-gradient-to-r from-white/0 to-white/3 opacity-0 group-hover:opacity-100 transition-opacity" />
              <div className="w-10 h-10 bg-white/10 rounded-xl flex items-center justify-center shrink-0 group-hover:bg-white/15 transition-colors">
                <ArrowUpRight className="w-5 h-5 text-gray-300" />
              </div>
              <span className="font-bold text-sm text-gray-300 flex-1 text-left">{t('dash.withdraw')}</span>
              <ChevronRight className="w-4 h-4 text-white/20 group-hover:text-white/50 group-hover:translate-x-0.5 transition-all" />
            </button>
          </div>

          {loading ? (
            <div className="flex justify-center py-32">
              <Loader2 className="w-8 h-8 animate-spin text-brand-primary" />
            </div>
          ) : (
            <>
              {/* ── Stat Cards ──────────────────────────────── */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Total Earnings hero card */}
                <div className="lg:col-span-2 p-8 rounded-[28px] bg-gradient-to-br from-brand-secondary/80 to-brand-primary/60 text-white relative overflow-hidden">
                  <div className="absolute top-0 right-0 w-72 h-72 bg-white/10 rounded-full blur-[80px] -mr-36 -mt-36" />
                  <div className="relative space-y-5">
                    <p className="text-xs font-bold uppercase tracking-widest opacity-70">{t('dash.totalEarnings')}</p>
                    <h2 className="text-6xl font-display font-black">฿{totalEarnings.toLocaleString()}</h2>
                    <p className="text-white/60 text-sm">{salesCount} {t('dash.ordersCount')}</p>
                    <div className="flex gap-3 pt-2">
                      <button onClick={() => navigate('/wallet')}
                        className="px-5 py-2.5 bg-white text-brand-dark font-bold rounded-xl hover:scale-105 transition-transform text-sm">
                        {t('dash.withdraw')}
                      </button>
                      <button onClick={() => navigate('/sales-history')}
                        className="px-5 py-2.5 bg-white/15 border border-white/20 font-bold rounded-xl hover:bg-white/25 transition-colors text-sm">
                        {t('dash.txHistory')}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Pending Payout card */}
                <div className="p-8 rounded-[28px] bg-brand-surface border border-white/5 flex flex-col justify-between gap-6">
                  <div className="flex justify-between items-start">
                    <div className="w-12 h-12 bg-brand-primary/10 rounded-2xl flex items-center justify-center">
                      <Lock className="text-brand-primary w-6 h-6" />
                    </div>
                    <span className="text-[10px] font-bold text-gray-500 uppercase tracking-widest px-2 py-1 bg-white/5 rounded-lg">Escrow</span>
                  </div>
                  <div>
                    <p className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-2">{t('dash.pendingEscrow')}</p>
                    <h3 className="text-5xl font-display font-black">฿{pendingPayouts.toLocaleString()}</h3>
                  </div>
                  <div className="flex items-center gap-2 p-3 bg-white/5 rounded-xl text-[11px] text-gray-400">
                    <Info className="w-4 h-4 shrink-0 text-gray-500" />
                    {t('dash.inEscrow')}
                  </div>
                </div>
              </div>

              {/* ── Active Listings + Escrow Orders ──────── */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Active Listings */}
                <div className="lg:col-span-2 p-8 rounded-[28px] bg-brand-surface border border-white/5 space-y-6">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold">{t('dash.activeListings')}</h3>
                    <Link to="/inventory" className="text-xs font-bold text-brand-primary hover:underline flex items-center gap-1">
                      {t('dash.viewAll')} <ExternalLink className="w-3 h-3" />
                    </Link>
                  </div>

                  {activeListings.length === 0 ? (
                    <div className="py-12 text-center space-y-3">
                      <Package className="w-10 h-10 text-gray-600 mx-auto" />
                      <p className="text-sm text-gray-500">{t('dash.noListings')}</p>
                      <Link to="/sell" className="inline-block text-xs font-bold text-brand-primary hover:underline">
                        {t('dash.firstListing')}
                      </Link>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full">
                        <thead>
                          <tr className="text-[10px] font-bold text-gray-500 uppercase tracking-widest border-b border-white/5">
                            <th className="text-left pb-3">{t('dash.assetName')}</th>
                            <th className="text-left pb-3">{t('dash.game')}</th>
                            <th className="text-left pb-3">{t('dash.price')}</th>
                            <th className="text-left pb-3">{t('dash.status')}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                          {activeListings.map(listing => {
                            const img = listing.image_url || listing.images?.[0] || `https://picsum.photos/seed/${listing.id}/100/100`;
                            const title = listing.title || listing.name || 'Untitled';
                            return (
                              <tr key={listing.id} className="hover:bg-white/3 transition-colors">
                                <td className="py-3">
                                  <div className="flex items-center gap-3">
                                    <img src={img} className="w-9 h-9 rounded-lg object-cover bg-white/5 shrink-0" alt="" />
                                    <p className="text-sm font-bold line-clamp-1">{title}</p>
                                  </div>
                                </td>
                                <td className="py-3 text-sm text-gray-400">{listing.game_name || '-'}</td>
                                <td className="py-3 font-display font-black text-brand-primary">฿{Number(listing.price).toLocaleString()}</td>
                                <td className="py-3">
                                  <span className="px-2 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider bg-brand-primary/10 text-brand-primary">
                                    {t('dash.active')}
                                  </span>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* Escrow Orders */}
                <div className="p-8 rounded-[28px] bg-brand-surface border border-white/5 space-y-6">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold">{t('dash.activeEscrows')}</h3>
                    <div className="flex items-center gap-1.5">
                      {filteredEscrow.length > 0 && <div className="w-2 h-2 rounded-full bg-brand-primary animate-pulse" />}
                      <span className="text-[10px] font-bold text-gray-500">{filteredEscrow.length}</span>
                    </div>
                  </div>

                  {filteredEscrow.length === 0 ? (
                    <div className="py-12 text-center space-y-3">
                      <ShieldCheck className="w-10 h-10 text-gray-600 mx-auto" />
                      <p className="text-sm text-gray-500">{t('dash.noEscrow')}</p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {filteredEscrow.map(order => {
                        const statusLabel = STATUS_LABEL[order.status] || order.status;
                        const stepMap: Record<string, number> = { paid: 1, delivering: 2, completed: 3 };
                        const step = stepMap[order.status] || 1;
                        return (
                          <div key={order.id} className="p-4 bg-brand-dark/60 border border-white/5 rounded-2xl space-y-3">
                            <div className="flex justify-between items-start gap-2">
                              <div className="min-w-0">
                                <p className="text-xs font-bold truncate">{order.product?.title || '-'}</p>
                                <p className="text-[10px] text-gray-500 mt-0.5">{t('dash.buyer')}: {order.buyer?.username || '-'}</p>
                              </div>
                              <span className="font-display font-black text-brand-primary shrink-0">
                                ฿{Number(order.amount).toLocaleString()}
                              </span>
                            </div>
                            <div className="space-y-1.5">
                              <div className="flex justify-between items-center text-[10px] font-bold uppercase tracking-widest">
                                <span className="text-brand-primary">{statusLabel}</span>
                                <span className="text-gray-500">{t('dash.step')} {step} {t('dash.of')} 3</span>
                              </div>
                              <div className="h-1.5 bg-white/5 rounded-full overflow-hidden">
                                <div className="h-full bg-brand-primary rounded-full transition-all duration-500"
                                  style={{ width: `${(step / 3) * 100}%` }} />
                              </div>
                            </div>
                            <Link to={`/messages?orderId=${order.id}`}
                              className="flex items-center gap-1 text-[10px] font-bold text-brand-primary hover:underline">
                              <ExternalLink size={10} /> {t('dash.viewMessages')}
                            </Link>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* Seller Rank */}
              <SellerRank earnings={totalEarnings} />

              {/* ── Chart ──────────────────────────────────── */}
              <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
                <div className="lg:col-span-3 p-8 rounded-[28px] bg-brand-surface border border-white/5 space-y-6">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-sm">{t('dash.chart')}</h3>
                    <span className="text-[10px] text-gray-500 bg-white/5 px-2 py-1 rounded-lg font-bold uppercase">14d</span>
                  </div>
                  {revenueData.every(p => p.revenue === 0) ? (
                    <div className="h-[260px] flex items-center justify-center text-gray-600">
                      <div className="text-center space-y-3">
                        <TrendingUp className="w-10 h-10 mx-auto opacity-30" />
                        <p className="text-sm">{t('dash.noRevenue')}</p>
                      </div>
                    </div>
                  ) : (
                    <div className="h-[260px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={revenueData} barSize={18}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#ffffff05" vertical={false} />
                          <XAxis dataKey="date" axisLine={false} tickLine={false}
                            tick={{ fill: '#6b7280', fontSize: 10, fontWeight: 600 }} dy={10} />
                          <Tooltip
                            cursor={{ fill: '#ffffff05' }}
                            contentStyle={{ backgroundColor: '#111', border: '1px solid #ffffff10', borderRadius: '12px' }}
                            formatter={(v) => [`฿${Number(v).toLocaleString()}`, t('dash.revenue')]}
                          />
                          <Bar dataKey="revenue" radius={[6, 6, 0, 0]}>
                            {revenueData.map((_, i) => (
                              <Cell key={i} fill={i === revenueData.length - 1 ? '#00ff88' : '#00ff8830'} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>

                <div className="p-6 rounded-[28px] bg-brand-primary/5 border border-brand-primary/20 relative overflow-hidden flex flex-col justify-center gap-3">
                  <div className="absolute top-3 right-3">
                    <ShieldCheck className="text-brand-primary w-5 h-5" />
                  </div>
                  <p className="text-[10px] font-bold text-brand-primary uppercase tracking-widest">Escrow Protected</p>
                  <p className="text-xs text-gray-400 leading-relaxed">{t('dash.escrowNote')}</p>
                  <button onClick={() => navigate('/support')}
                    className="flex items-center gap-2 text-xs font-bold text-brand-primary hover:underline mt-1">
                    <MessageSquare className="w-3.5 h-3.5" /> {t('dash.contactSupport')}
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function SideLink({ icon: Icon, label, to = '#', active = false }: { icon: any; label: string; to?: string; active?: boolean }) {
  return (
    <Link to={to} className={cn(
      'w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all font-medium text-sm',
      active ? 'bg-brand-primary/10 text-brand-primary border border-brand-primary/20' : 'text-gray-400 hover:bg-white/5 hover:text-white'
    )}>
      <Icon className="w-5 h-5" />
      {label}
    </Link>
  );
}

function QuickAction({ icon: Icon, label, onClick }: { icon: any; label: string; onClick: () => void }) {
  return (
    <button onClick={onClick}
      className="w-full flex items-center gap-3 p-3.5 bg-white/5 border border-white/10 rounded-xl hover:bg-white/10 transition-all group">
      <div className="w-8 h-8 bg-brand-primary/10 rounded-lg flex items-center justify-center group-hover:bg-brand-primary/20 transition-colors">
        <Icon className="w-4 h-4 text-brand-primary" />
      </div>
      <span className="text-xs font-bold text-gray-300">{label}</span>
    </button>
  );
}

