import { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  CheckCircle, XCircle, Loader2, ExternalLink,
  User, MapPin, Building2, FileText, AlertCircle,
  LayoutDashboard, Package, Users, TrendingUp,
  Search, Trash2, ShieldCheck, RefreshCw, Banknote,
  Bell, AlertTriangle, Eye, EyeOff, Ban, CheckCircle2,
  MessageSquare, Send, ChevronRight, Crown, Wallet,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../context/AuthContext';
import { cn } from '../lib/utils';
import { notify } from '../lib/notifications';

const ADMIN_EMAILS = ['kngprakhonr@gmail.com', 'supportjatkub@gmail.com'];

type AdminTab = 'dashboard' | 'orders' | 'disputes' | 'users' | 'products' | 'kyc' | 'withdrawals' | 'deposits';

interface Application {
  id: string; user_id: string; full_name: string; date_of_birth: string;
  nationality: string; address_line1: string; address_line2: string | null;
  city: string; state_province: string | null; postal_code: string;
  country_code: string; bank_account_type: string; bank_name: string;
  bank_account_name: string; bank_account_number: string;
  bank_routing_code: string | null; bank_country: string; bank_currency: string;
  id_doc_type: string; id_doc_front_url: string | null;
  id_doc_back_url: string | null; selfie_url: string | null;
  status: string; created_at: string;
}

const KYC_STATUS: Record<string, { label: string; cls: string }> = {
  pending:  { label: 'รอตรวจสอบ', cls: 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20' },
  approved: { label: 'อนุมัติแล้ว', cls: 'bg-green-500/10 text-green-400 border-green-500/20' },
  rejected: { label: 'ปฏิเสธแล้ว', cls: 'bg-red-500/10 text-red-400 border-red-500/20' },
};

const ORDER_STATUS_COLOR: Record<string, string> = {
  paid:       'text-blue-400 bg-blue-500/10 border-blue-500/20',
  delivering: 'text-yellow-400 bg-yellow-500/10 border-yellow-500/20',
  completed:  'text-green-400 bg-green-500/10 border-green-500/20',
  cancelled:  'text-gray-400 bg-gray-500/10 border-gray-500/20',
  refunded:   'text-purple-400 bg-purple-500/10 border-purple-500/20',
  disputed:   'text-red-400 bg-red-500/10 border-red-500/20',
};

function LoadingSpinner() {
  return <div className="flex justify-center py-24"><Loader2 className="w-8 h-8 animate-spin text-brand-primary" /></div>;
}

function Badge({ status }: { status: string }) {
  return (
    <span className={cn('text-[10px] font-bold px-2 py-0.5 rounded-full border uppercase tracking-wider', ORDER_STATUS_COLOR[status] || 'bg-gray-500/10 text-gray-400 border-gray-500/20')}>
      {status}
    </span>
  );
}

// ── Dashboard ─────────────────────────────────────────────────────────
function DashboardTab() {
  const [stats, setStats] = useState({ users: 0, orders: 0, revenue: 0, feeRevenue: 0, pendingKyc: 0, disputes: 0, products: 0, pendingWithdrawals: 0, pendingDeposits: 0 });
  const [recentOrders, setRecentOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const [{ count: users }, { count: products }, { data: orders }, { count: pendingKyc }, { count: pendingWithdrawals }, { count: pendingDeposits }] = await Promise.all([
        supabase.from('profiles').select('*', { count: 'exact', head: true }),
        supabase.from('products').select('*', { count: 'exact', head: true }),
        supabase.from('orders').select('id, amount, platform_fee, status, created_at, product:products(title)').order('created_at', { ascending: false }).limit(200),
        supabase.from('sellers_onboarding').select('*', { count: 'exact', head: true }).eq('status', 'pending'),
        supabase.from('withdrawal_requests').select('*', { count: 'exact', head: true }).eq('status', 'pending'),
        supabase.from('deposit_requests').select('*', { count: 'exact', head: true }).eq('status', 'pending'),
      ]);
      const all = orders || [];
      const completed = all.filter((o: any) => o.status === 'completed');
      const revenue    = completed.reduce((s: number, o: any) => s + Number(o.amount), 0);
      const feeRevenue = completed.reduce((s: number, o: any) => s + Number(o.platform_fee || 0), 0);
      const disputes   = all.filter((o: any) => o.status === 'disputed').length;
      setStats({ users: users || 0, products: products || 0, orders: all.length, revenue, feeRevenue, pendingKyc: pendingKyc || 0, disputes, pendingWithdrawals: pendingWithdrawals || 0, pendingDeposits: pendingDeposits || 0 });
      setRecentOrders(all.slice(0, 6));
      setLoading(false);
    })();
  }, []);

  if (loading) return <LoadingSpinner />;

  const CARDS = [
    { label: 'ผู้ใช้ทั้งหมด',     value: stats.users,                                icon: Users,         color: 'text-brand-primary',   bg: 'bg-brand-primary/10' },
    { label: 'ออเดอร์ทั้งหมด',    value: stats.orders,                               icon: Package,       color: 'text-brand-secondary', bg: 'bg-brand-secondary/10' },
    { label: 'รายได้รวม (GMV)',    value: `฿${stats.revenue.toLocaleString()}`,       icon: TrendingUp,    color: 'text-green-400',       bg: 'bg-green-400/10' },
    { label: 'ค่าบริการสะสม',      value: `฿${stats.feeRevenue.toLocaleString()}`,    icon: Crown,         color: 'text-yellow-400',      bg: 'bg-yellow-400/10' },
    { label: 'KYC รอตรวจ',         value: stats.pendingKyc,                           icon: ShieldCheck,   color: 'text-orange-400',      bg: 'bg-orange-400/10', alert: stats.pendingKyc > 0 },
    { label: 'ข้อพิพาท',           value: stats.disputes,                             icon: AlertTriangle, color: 'text-red-400',         bg: 'bg-red-400/10',    alert: stats.disputes > 0 },
    { label: 'ถอนเงินรอดำเนินการ', value: stats.pendingWithdrawals,                   icon: Banknote,      color: 'text-purple-400',      bg: 'bg-purple-400/10', alert: stats.pendingWithdrawals > 0 },
    { label: 'เติมเงินรอยืนยัน',   value: stats.pendingDeposits,                      icon: Wallet,        color: 'text-blue-400',        bg: 'bg-blue-400/10',   alert: stats.pendingDeposits > 0 },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-display font-black">Dashboard</h1>
        <p className="text-gray-500 text-sm mt-0.5">ภาพรวมระบบ JATKUBX</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {CARDS.map((c, i) => (
          <motion.div key={c.label} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
            className={cn('relative p-4 rounded-2xl border border-white/5 bg-brand-surface/60', c.alert && 'border-red-500/30 bg-red-500/5')}>
            {c.alert && <span className="absolute top-3 right-3 w-2 h-2 rounded-full bg-red-400 animate-pulse" />}
            <div className={cn('w-9 h-9 rounded-xl flex items-center justify-center mb-3', c.bg)}>
              <c.icon className={cn('w-4 h-4', c.color)} />
            </div>
            <p className="text-xl font-display font-black">{c.value}</p>
            <p className="text-[11px] text-gray-500 mt-0.5">{c.label}</p>
          </motion.div>
        ))}
      </div>

      <div className="bg-brand-surface/60 border border-white/5 rounded-2xl p-5 space-y-3">
        <h3 className="font-bold text-sm text-gray-400 uppercase tracking-widest">ออเดอร์ล่าสุด</h3>
        {recentOrders.map(o => (
          <div key={o.id} className="flex items-center justify-between py-2 border-b border-white/5 last:border-0">
            <div>
              <p className="text-sm font-bold truncate max-w-[200px]">{(o.product as any)?.title || '—'}</p>
              <p className="text-xs text-gray-500 font-mono">#{o.id.slice(0, 8)} · {new Date(o.created_at).toLocaleDateString('th-TH', { day: 'numeric', month: 'short' })}</p>
            </div>
            <div className="flex items-center gap-3">
              <Badge status={o.status} />
              <p className="font-display font-black text-brand-primary text-sm">฿{Number(o.amount).toLocaleString()}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Orders ─────────────────────────────────────────────────────────────
function OrdersTab({ filterDisputes = false }: { filterDisputes?: boolean }) {
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState(filterDisputes ? 'disputed' : 'all');
  const [search, setSearch] = useState('');
  const [actioning, setActioning] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    const { data } = await supabase
      .from('orders')
      .select('*, product:products(title, image_url), platform_fee, seller_payout')
      .order('created_at', { ascending: false })
      .limit(300);

    if (data && data.length > 0) {
      const allIds = [...new Set([...data.map((o: any) => o.buyer_id), ...data.map((o: any) => o.seller_id)].filter(Boolean))];
      const { data: profiles } = await supabase.from('profiles').select('id, username, display_name').in('id', allIds);
      const pm = Object.fromEntries((profiles || []).map((p: any) => [p.id, p]));
      setOrders(data.map((o: any) => ({ ...o, buyer: pm[o.buyer_id], seller: pm[o.seller_id] })));
    } else {
      setOrders(data || []);
    }
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const forceAction = async (orderId: string, action: 'completed' | 'refunded' | 'cancelled') => {
    setActioning(orderId + action);
    const escrow = action === 'completed' ? 'released' : action === 'refunded' ? 'refunded' : 'cancelled';
    await supabase.from('orders').update({ status: action, escrow_status: escrow }).eq('id', orderId);
    setOrders(prev => prev.map(o => o.id === orderId ? { ...o, status: action, escrow_status: escrow } : o));
    const order = orders.find(o => o.id === orderId);
    if (order) {
      if (action === 'completed') {
        notify(order.seller_id, { title: '✅ แอดมินอนุมัติออเดอร์', body: `ออเดอร์ #${orderId.slice(0, 8)} เสร็จสิ้นแล้ว`, type: 'success', link: '/messages' });
        notify(order.buyer_id, { title: '✅ ออเดอร์เสร็จสิ้น', body: `สินค้าของคุณถูกยืนยันโดยแอดมิน`, type: 'success', link: '/messages' });
      } else if (action === 'refunded') {
        notify(order.buyer_id, { title: '💸 คืนเงินแล้ว', body: `฿${Number(order.amount).toLocaleString()} คืนเข้ากระเป๋าของคุณ`, type: 'success', link: '/wallet' });
      }
    }
    setActioning(null);
  };

  const sendNotify = async (order: any, toSeller: boolean) => {
    const uid = toSeller ? order.seller_id : order.buyer_id;
    const role = toSeller ? 'ผู้ขาย' : 'ผู้ซื้อ';
    const msg = window.prompt(`ส่งข้อความถึง${role}:`);
    if (!msg) return;
    await notify(uid, { title: `📢 แจ้งเตือนจากแอดมิน`, body: msg, type: 'info', link: '/messages' });
  };

  const FILTERS = ['all', 'paid', 'delivering', 'disputed', 'completed', 'refunded', 'cancelled'];

  const filtered = orders
    .filter(o => filter === 'all' || o.status === filter)
    .filter(o => !search ||
      o.id.toLowerCase().includes(search.toLowerCase()) ||
      ((o.product as any)?.title || '').toLowerCase().includes(search.toLowerCase()) ||
      (o.buyer?.username || '').toLowerCase().includes(search.toLowerCase()) ||
      (o.seller?.username || '').toLowerCase().includes(search.toLowerCase())
    );

  if (loading) return <LoadingSpinner />;

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-display font-black">{filterDisputes ? '⚠️ ข้อพิพาท' : 'จัดการออเดอร์'}</h1>
          <p className="text-gray-500 text-sm mt-0.5">{filtered.length} รายการ</p>
        </div>
        <button onClick={load} className="p-2 hover:bg-white/5 rounded-xl text-gray-400 transition-colors"><RefreshCw className="w-4 h-4" /></button>
      </div>

      <div className="flex flex-wrap gap-2">
        {FILTERS.map(f => (
          <button key={f} onClick={() => setFilter(f)}
            className={cn('px-3 py-1.5 rounded-xl text-xs font-bold transition-all',
              filter === f ? 'bg-brand-primary text-brand-dark' : 'bg-white/5 text-gray-400 hover:bg-white/10')}>
            {f === 'all' ? 'ทั้งหมด' : f}
            {' '}<span className="opacity-60">{f === 'all' ? orders.length : orders.filter(o => o.status === f).length}</span>
          </button>
        ))}
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
        <input value={search} onChange={e => setSearch(e.target.value)}
          placeholder="ค้นหา ID / สินค้า / ผู้ใช้..."
          className="w-full bg-brand-surface border border-white/10 rounded-xl py-2 pl-10 pr-4 text-sm focus:outline-none focus:ring-1 focus:ring-brand-primary/50" />
      </div>

      <div className="space-y-2">
        {filtered.map(order => {
          const isOpen = expanded === order.id;
          const active = ['paid', 'delivering', 'disputed'].includes(order.status);
          return (
            <motion.div key={order.id} layout
              className={cn('bg-brand-surface border rounded-2xl overflow-hidden transition-all',
                order.status === 'disputed' ? 'border-red-500/30' : 'border-white/5 hover:border-white/10')}>
              {/* Header row */}
              <div className="flex items-center gap-3 p-4 cursor-pointer" onClick={() => setExpanded(isOpen ? null : order.id)}>
                <div className="w-10 h-10 rounded-xl bg-white/5 overflow-hidden shrink-0">
                  {(order.product as any)?.image_url
                    ? <img src={(order.product as any).image_url} className="w-full h-full object-cover" alt="" />
                    : <Package className="w-5 h-5 m-2.5 text-gray-600" />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-xs text-gray-500">#{order.id.slice(0, 8)}</span>
                    <Badge status={order.status} />
                  </div>
                  <p className="font-bold text-sm truncate mt-0.5">{(order.product as any)?.title || 'Unknown'}</p>
                </div>
                <div className="text-right shrink-0">
                  <p className="font-display font-black text-brand-primary">฿{Number(order.amount).toLocaleString()}</p>
                  <p className="text-[10px] text-gray-500">fee ฿{Number(order.platform_fee || 0).toLocaleString()}</p>
                </div>
                <ChevronRight className={cn('w-4 h-4 text-gray-500 transition-transform shrink-0', isOpen && 'rotate-90')} />
              </div>

              {/* Expanded detail */}
              <AnimatePresence>
                {isOpen && (
                  <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}
                    className="overflow-hidden border-t border-white/5">
                    <div className="p-4 space-y-4">
                      {/* Users */}
                      <div className="grid grid-cols-2 gap-3 text-sm">
                        <div className="bg-brand-dark/50 rounded-xl p-3 space-y-1">
                          <p className="text-[10px] text-gray-500 uppercase tracking-wider font-bold">ผู้ซื้อ</p>
                          <div className="flex items-center gap-2">
                            <div className="w-7 h-7 rounded-lg overflow-hidden bg-white/5 shrink-0">
                              <img src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${order.buyer_id}`} className="w-full h-full" alt="" />
                            </div>
                            <div>
                              <p className="font-bold text-xs">{order.buyer?.display_name || order.buyer?.username || '—'}</p>
                              <p className="text-[10px] text-gray-500 font-mono">@{order.buyer?.username || order.buyer_id?.slice(0, 8)}</p>
                            </div>
                          </div>
                          <button onClick={() => sendNotify(order, false)}
                            className="w-full mt-2 text-[10px] font-bold py-1.5 bg-blue-500/10 border border-blue-500/20 text-blue-400 rounded-lg hover:bg-blue-500/20 transition-colors flex items-center justify-center gap-1">
                            <Bell className="w-3 h-3" /> แจ้งเตือน
                          </button>
                        </div>
                        <div className="bg-brand-dark/50 rounded-xl p-3 space-y-1">
                          <p className="text-[10px] text-gray-500 uppercase tracking-wider font-bold">ผู้ขาย</p>
                          <div className="flex items-center gap-2">
                            <div className="w-7 h-7 rounded-lg overflow-hidden bg-white/5 shrink-0">
                              <img src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${order.seller_id}`} className="w-full h-full" alt="" />
                            </div>
                            <div>
                              <p className="font-bold text-xs">{order.seller?.display_name || order.seller?.username || '—'}</p>
                              <p className="text-[10px] text-gray-500 font-mono">@{order.seller?.username || order.seller_id?.slice(0, 8)}</p>
                            </div>
                          </div>
                          <button onClick={() => sendNotify(order, true)}
                            className="w-full mt-2 text-[10px] font-bold py-1.5 bg-green-500/10 border border-green-500/20 text-green-400 rounded-lg hover:bg-green-500/20 transition-colors flex items-center justify-center gap-1">
                            <Bell className="w-3 h-3" /> แจ้งเตือน
                          </button>
                        </div>
                      </div>

                      {/* Order meta */}
                      <div className="grid grid-cols-3 gap-2 text-xs">
                        {[
                          { label: 'ราคา', val: `฿${Number(order.amount).toLocaleString()}` },
                          { label: 'ค่าบริการ', val: `฿${Number(order.platform_fee || 0).toLocaleString()}` },
                          { label: 'ผู้ขายได้', val: `฿${Number(order.seller_payout || 0).toLocaleString()}` },
                          { label: 'Escrow', val: order.escrow_status },
                          { label: 'วันที่', val: new Date(order.created_at).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' }) },
                          { label: 'สถานะ', val: order.status },
                        ].map(m => (
                          <div key={m.label} className="bg-brand-dark/50 rounded-lg p-2">
                            <p className="text-gray-500 text-[10px]">{m.label}</p>
                            <p className="font-bold mt-0.5">{m.val}</p>
                          </div>
                        ))}
                      </div>

                      {/* Admin Actions */}
                      {active && (
                        <div className="flex gap-2 pt-1">
                          <button onClick={() => forceAction(order.id, 'completed')} disabled={!!actioning}
                            className="flex-1 py-2.5 bg-green-500/15 border border-green-500/25 text-green-400 rounded-xl text-xs font-bold hover:bg-green-500/25 transition-colors disabled:opacity-50 flex items-center justify-center gap-1.5">
                            {actioning === order.id + 'completed' ? <Loader2 className="w-3 h-3 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                            ✅ Force Complete
                          </button>
                          <button onClick={() => forceAction(order.id, 'refunded')} disabled={!!actioning}
                            className="flex-1 py-2.5 bg-purple-500/15 border border-purple-500/25 text-purple-400 rounded-xl text-xs font-bold hover:bg-purple-500/25 transition-colors disabled:opacity-50 flex items-center justify-center gap-1.5">
                            {actioning === order.id + 'refunded' ? <Loader2 className="w-3 h-3 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                            💸 Force Refund
                          </button>
                          <button onClick={() => forceAction(order.id, 'cancelled')} disabled={!!actioning}
                            className="py-2.5 px-3 bg-gray-500/15 border border-gray-500/25 text-gray-400 rounded-xl text-xs font-bold hover:bg-gray-500/25 transition-colors disabled:opacity-50">
                            ❌
                          </button>
                        </div>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          );
        })}
        {filtered.length === 0 && <p className="text-center text-gray-500 py-16">ไม่พบออเดอร์</p>}
      </div>
    </div>
  );
}

// ── Users ──────────────────────────────────────────────────────────────
function UsersTab() {
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [expanded, setExpanded] = useState<string | null>(null);
  const [notifMsg, setNotifMsg] = useState('');
  const [sending, setSending] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const { data: profiles } = await supabase.from('profiles').select('id, username, display_name, created_at').order('created_at', { ascending: false });
      if (!profiles) { setLoading(false); return; }
      const ids = profiles.map((p: any) => p.id);
      const [{ data: orders }, { data: kyc }] = await Promise.all([
        supabase.from('orders').select('id, buyer_id, seller_id, status').in('buyer_id', ids),
        supabase.from('sellers_onboarding').select('user_id, status').in('user_id', ids),
      ]);
      const buyMap: Record<string, number> = {};
      const sellMap: Record<string, number> = {};
      (orders || []).forEach((o: any) => {
        buyMap[o.buyer_id] = (buyMap[o.buyer_id] || 0) + 1;
        if (o.seller_id) sellMap[o.seller_id] = (sellMap[o.seller_id] || 0) + 1;
      });
      const kycMap = Object.fromEntries((kyc || []).map((k: any) => [k.user_id, k.status]));
      setUsers(profiles.map((p: any) => ({ ...p, buyCount: buyMap[p.id] || 0, sellCount: sellMap[p.id] || 0, kycStatus: kycMap[p.id] || null })));
      setLoading(false);
    })();
  }, []);

  const sendNotification = async (userId: string) => {
    if (!notifMsg.trim()) return;
    setSending(userId);
    await notify(userId, { title: '📢 ข้อความจากแอดมิน', body: notifMsg.trim(), type: 'info', link: '/' });
    setNotifMsg('');
    setExpanded(null);
    setSending(null);
  };

  const filtered = users.filter(u =>
    !search ||
    (u.username || '').toLowerCase().includes(search.toLowerCase()) ||
    (u.display_name || '').toLowerCase().includes(search.toLowerCase()) ||
    u.id.toLowerCase().includes(search.toLowerCase())
  );

  if (loading) return <LoadingSpinner />;

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-display font-black">จัดการผู้ใช้</h1>
          <p className="text-gray-500 text-sm mt-0.5">{users.length} ผู้ใช้ทั้งหมด</p>
        </div>
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
        <input value={search} onChange={e => setSearch(e.target.value)}
          placeholder="ค้นหาชื่อ / username / UUID..."
          className="w-full bg-brand-surface border border-white/10 rounded-xl py-2 pl-10 pr-4 text-sm focus:outline-none focus:ring-1 focus:ring-brand-primary/50" />
      </div>

      <div className="space-y-2">
        {filtered.map(u => {
          const isOpen = expanded === u.id;
          return (
            <motion.div key={u.id} layout className="bg-brand-surface border border-white/5 rounded-2xl overflow-hidden hover:border-white/10 transition-all">
              <div className="flex items-center gap-3 p-4 cursor-pointer" onClick={() => setExpanded(isOpen ? null : u.id)}>
                <div className="w-10 h-10 rounded-xl overflow-hidden bg-white/5 border border-white/10 shrink-0">
                  <img src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${u.id}`} alt="" className="w-full h-full" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="font-bold text-sm">{u.display_name || u.username || '—'}</p>
                    {u.kycStatus === 'approved' && <span className="text-[10px] font-bold text-green-400 bg-green-500/10 border border-green-500/20 px-2 py-0.5 rounded-full">✓ Verified</span>}
                    {u.kycStatus === 'pending'  && <span className="text-[10px] font-bold text-yellow-400 bg-yellow-500/10 border border-yellow-500/20 px-2 py-0.5 rounded-full">⏳ KYC</span>}
                  </div>
                  <p className="text-xs text-gray-500 font-mono">@{u.username} · {u.id.slice(0, 12)}</p>
                </div>
                <div className="text-right text-xs text-gray-500 shrink-0">
                  <p>ซื้อ {u.buyCount} / ขาย {u.sellCount}</p>
                  <p>{u.created_at ? new Date(u.created_at).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' }) : '—'}</p>
                </div>
                <ChevronRight className={cn('w-4 h-4 text-gray-500 transition-transform shrink-0', isOpen && 'rotate-90')} />
              </div>

              <AnimatePresence>
                {isOpen && (
                  <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}
                    className="overflow-hidden border-t border-white/5">
                    <div className="p-4 space-y-3">
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        {[
                          { label: 'UUID', val: u.id },
                          { label: 'Username', val: `@${u.username || '—'}` },
                          { label: 'Display Name', val: u.display_name || '—' },
                          { label: 'KYC', val: u.kycStatus || 'ไม่มี' },
                          { label: 'ออเดอร์ซื้อ', val: u.buyCount },
                          { label: 'ออเดอร์ขาย', val: u.sellCount },
                        ].map(m => (
                          <div key={m.label} className="bg-brand-dark/50 rounded-lg p-2">
                            <p className="text-gray-500 text-[10px]">{m.label}</p>
                            <p className="font-bold mt-0.5 break-all">{m.val}</p>
                          </div>
                        ))}
                      </div>

                      {/* Send notification */}
                      <div className="space-y-2 pt-1">
                        <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">ส่งแจ้งเตือน</p>
                        <div className="flex gap-2">
                          <input
                            value={notifMsg} onChange={e => setNotifMsg(e.target.value)}
                            placeholder="ข้อความถึงผู้ใช้..."
                            className="flex-1 bg-brand-dark/60 border border-white/10 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-brand-primary/50"
                          />
                          <button onClick={() => sendNotification(u.id)} disabled={!notifMsg.trim() || sending === u.id}
                            className="px-4 py-2 bg-brand-primary text-brand-dark font-bold rounded-xl text-sm hover:scale-105 transition-transform disabled:opacity-50 flex items-center gap-1.5">
                            {sending === u.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                            ส่ง
                          </button>
                        </div>
                      </div>

                      <div className="flex gap-2">
                        <Link to={`/seller/${u.id}`} className="flex-1 py-2 text-center text-xs font-bold bg-white/5 border border-white/10 rounded-xl hover:bg-white/10 transition-colors flex items-center justify-center gap-1">
                          <Eye className="w-3.5 h-3.5" /> ดูโปรไฟล์
                        </Link>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          );
        })}
        {filtered.length === 0 && <p className="text-center text-gray-500 py-16">ไม่พบผู้ใช้</p>}
      </div>
    </div>
  );
}

// ── Products ───────────────────────────────────────────────────────────
function ProductsTab() {
  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [actioning, setActioning] = useState<string | null>(null);
  const [filter, setFilter] = useState('all');

  const load = async () => {
    setLoading(true);
    const { data } = await supabase
      .from('products')
      .select('id, name, title, game_name, game, price, status, seller_id, created_at, image_url, images')
      .order('created_at', { ascending: false });
    if (data && data.length > 0) {
      const ids = [...new Set(data.map((p: any) => p.seller_id).filter(Boolean))];
      const { data: profiles } = await supabase.from('profiles').select('id, username, display_name').in('id', ids);
      const pm = Object.fromEntries((profiles || []).map((p: any) => [p.id, p]));
      setProducts(data.map((p: any) => ({ ...p, seller: pm[p.seller_id] })));
    } else {
      setProducts(data || []);
    }
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const changeStatus = async (id: string, newStatus: string) => {
    setActioning(id);
    await supabase.from('products').update({ status: newStatus }).eq('id', id);
    setProducts(prev => prev.map(p => p.id === id ? { ...p, status: newStatus } : p));
    setActioning(null);
  };

  const deleteProduct = async (id: string) => {
    if (!window.confirm('ลบสินค้านี้จากระบบ?')) return;
    setActioning(id);
    await supabase.from('products').delete().eq('id', id);
    setProducts(prev => prev.filter(p => p.id !== id));
    setActioning(null);
  };

  const filtered = products
    .filter(p => filter === 'all' || p.status === filter)
    .filter(p => !search ||
      (p.name || p.title || '').toLowerCase().includes(search.toLowerCase()) ||
      (p.game_name || p.game || '').toLowerCase().includes(search.toLowerCase()) ||
      (p.seller?.username || '').toLowerCase().includes(search.toLowerCase())
    );

  if (loading) return <LoadingSpinner />;

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-display font-black">จัดการสินค้า</h1>
          <p className="text-gray-500 text-sm mt-0.5">{products.length} สินค้าทั้งหมด</p>
        </div>
        <button onClick={load} className="p-2 hover:bg-white/5 rounded-xl text-gray-400 transition-colors"><RefreshCw className="w-4 h-4" /></button>
      </div>

      <div className="flex flex-wrap gap-2 items-center">
        {['all', 'available', 'active', 'sold', 'suspended'].map(f => (
          <button key={f} onClick={() => setFilter(f)}
            className={cn('px-3 py-1.5 rounded-xl text-xs font-bold transition-all',
              filter === f ? 'bg-brand-primary text-brand-dark' : 'bg-white/5 text-gray-400 hover:bg-white/10')}>
            {f === 'all' ? 'ทั้งหมด' : f}
            {' '}<span className="opacity-60">{f === 'all' ? products.length : products.filter(p => p.status === f).length}</span>
          </button>
        ))}
        <div className="relative ml-auto">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
          <input value={search} onChange={e => setSearch(e.target.value)}
            placeholder="ค้นหา..."
            className="bg-brand-surface border border-white/10 rounded-xl py-2 pl-10 pr-4 text-sm focus:outline-none focus:ring-1 focus:ring-brand-primary/50 w-48" />
        </div>
      </div>

      <div className="space-y-2">
        {filtered.map(p => {
          const img = p.image_url || p.images?.[0];
          const title = p.title || p.name || 'Untitled';
          const isSuspended = p.status === 'suspended';
          return (
            <div key={p.id} className={cn('bg-brand-surface border rounded-2xl p-4 flex items-center gap-4 hover:border-white/10 transition-all',
              isSuspended ? 'border-red-500/20 bg-red-500/5 opacity-70' : 'border-white/5')}>
              <div className="w-12 h-12 rounded-xl overflow-hidden bg-white/5 shrink-0">
                {img ? <img src={img} className="w-full h-full object-cover" alt="" /> : <Package className="w-6 h-6 m-3 text-gray-600" />}
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-bold text-sm truncate">{title}</p>
                <p className="text-xs text-gray-500">
                  {p.game_name || p.game || '—'} ·
                  <span className="text-brand-primary font-bold ml-1">฿{Number(p.price).toLocaleString()}</span>
                </p>
                <p className="text-[10px] text-gray-600 mt-0.5">
                  โดย @{p.seller?.username || p.seller_id?.slice(0, 8)} · {p.status}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {isSuspended ? (
                  <button onClick={() => changeStatus(p.id, 'available')} disabled={actioning === p.id}
                    className="px-3 py-1.5 bg-green-500/15 border border-green-500/25 text-green-400 rounded-xl text-xs font-bold hover:bg-green-500/25 transition-colors disabled:opacity-50 flex items-center gap-1">
                    {actioning === p.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <Eye className="w-3 h-3" />}
                    คืนสถานะ
                  </button>
                ) : (
                  <button onClick={() => changeStatus(p.id, 'suspended')} disabled={actioning === p.id}
                    className="px-3 py-1.5 bg-yellow-500/15 border border-yellow-500/25 text-yellow-400 rounded-xl text-xs font-bold hover:bg-yellow-500/25 transition-colors disabled:opacity-50 flex items-center gap-1">
                    {actioning === p.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <EyeOff className="w-3 h-3" />}
                    ระงับ
                  </button>
                )}
                <button onClick={() => deleteProduct(p.id)} disabled={actioning === p.id}
                  className="p-2 text-red-400 hover:bg-red-500/10 rounded-xl transition-all disabled:opacity-50">
                  {actioning === p.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                </button>
              </div>
            </div>
          );
        })}
        {filtered.length === 0 && <p className="text-center text-gray-500 py-16">ไม่พบสินค้า</p>}
      </div>
    </div>
  );
}

// ── KYC ───────────────────────────────────────────────────────────────
function KycSection({ icon: Icon, title, children }: { icon: React.ElementType; title: string; children: React.ReactNode }) {
  return (
    <div className="bg-brand-dark/50 rounded-xl p-4 space-y-3 border border-white/5">
      <div className="flex items-center gap-2 mb-3">
        <Icon className="w-4 h-4 text-brand-primary" />
        <h3 className="text-xs font-bold text-gray-400 uppercase tracking-widest">{title}</h3>
      </div>
      {children}
    </div>
  );
}

function KycRow({ label, value, secret }: { label: string; value: string; secret?: boolean }) {
  const [show, setShow] = useState(!secret);
  return (
    <div className="flex justify-between items-start gap-4 text-sm">
      <span className="text-gray-500 shrink-0">{label}</span>
      {secret ? (
        <button onClick={() => setShow(v => !v)} className="font-mono text-right text-brand-primary hover:underline text-xs">
          {show ? value : '•••••••••• (คลิกเพื่อดู)'}
        </button>
      ) : (
        <span className="font-medium text-right break-all">{value || '—'}</span>
      )}
    </div>
  );
}

function KycTab() {
  const [apps, setApps] = useState<Application[]>([]);
  const [selected, setSelected] = useState<Application | null>(null);
  const [loading, setLoading] = useState(true);
  const [actioning, setActioning] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [showRejectInput, setShowRejectInput] = useState(false);

  useEffect(() => {
    supabase.from('sellers_onboarding').select('*').order('created_at', { ascending: false })
      .then(({ data }) => {
        const list = (data || []) as Application[];
        setApps(list);
        if (list.length > 0) setSelected(list[0]);
        setLoading(false);
      });
  }, []);

  const doAction = async (action: 'approved' | 'rejected') => {
    if (!selected) return;
    setActioning(action);
    const { error } = await supabase.from('sellers_onboarding').update({ status: action }).eq('id', selected.id);
    if (!error) {
      setApps(prev => prev.map(a => a.id === selected.id ? { ...a, status: action } : a));
      setSelected(prev => prev ? { ...prev, status: action } : prev);
      notify(selected.user_id, action === 'approved'
        ? { title: '🎉 ใบสมัครผู้ขายได้รับการอนุมัติ', body: 'ยินดีด้วย! สามารถเริ่มลงขายสินค้าได้แล้ว', type: 'success', link: '/sell' }
        : { title: '❌ ใบสมัครผู้ขายถูกปฏิเสธ', body: rejectReason.trim() || 'เอกสารไม่ครบถ้วน กรุณาสมัครใหม่', type: 'error', link: '/verify-seller' }
      );
    }
    setActioning(null);
    setShowRejectInput(false);
    setRejectReason('');
  };

  if (loading) return <LoadingSpinner />;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-display font-black">ใบสมัครผู้ขาย (KYC)</h1>
        <p className="text-gray-500 text-sm mt-0.5">ตรวจสอบและอนุมัติใบสมัคร</p>
      </div>
      <div className="flex gap-6">
        <div className="w-64 shrink-0 space-y-2">
          {['pending', 'approved', 'rejected'].map(status => {
            const group = apps.filter(a => a.status === status);
            if (group.length === 0) return null;
            const cfg = KYC_STATUS[status];
            return (
              <div key={status}>
                <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mb-2 px-1">{cfg.label} ({group.length})</p>
                {group.map(app => (
                  <button key={app.id} onClick={() => setSelected(app)}
                    className={cn('w-full text-left p-3 rounded-xl border mb-1 transition-all',
                      selected?.id === app.id ? 'bg-brand-primary/10 border-brand-primary/30' : 'bg-brand-surface border-white/5 hover:border-white/20')}>
                    <p className="font-bold text-sm truncate">{app.full_name}</p>
                    <p className="text-xs text-gray-500 truncate">{app.user_id.slice(0, 8)}</p>
                    <span className={cn('text-[10px] font-bold px-2 py-0.5 rounded-full border mt-1 inline-block', cfg.cls)}>{cfg.label}</span>
                  </button>
                ))}
              </div>
            );
          })}
          {apps.length === 0 && <p className="text-gray-500 text-sm text-center py-10">ยังไม่มีใบสมัคร</p>}
        </div>

        {selected && (
          <motion.div key={selected.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
            className="flex-1 bg-brand-surface border border-white/10 rounded-2xl p-6 space-y-6">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-2xl font-display font-black">{selected.full_name}</h2>
                <p className="text-xs text-gray-500 font-mono mt-0.5">{selected.user_id}</p>
                <span className={cn('text-xs font-bold px-3 py-1 rounded-full border mt-2 inline-block', KYC_STATUS[selected.status]?.cls)}>
                  {KYC_STATUS[selected.status]?.label || selected.status}
                </span>
              </div>
              <p className="text-xs text-gray-500">{new Date(selected.created_at).toLocaleDateString('th-TH', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
            </div>

            <KycSection icon={User} title="ข้อมูลส่วนตัว">
              <KycRow label="ชื่อเต็ม" value={selected.full_name} />
              <KycRow label="วันเกิด" value={selected.date_of_birth} />
              <KycRow label="สัญชาติ" value={selected.nationality} />
            </KycSection>
            <KycSection icon={MapPin} title="ที่อยู่">
              <KycRow label="ที่อยู่" value={`${selected.address_line1}${selected.address_line2 ? `, ${selected.address_line2}` : ''}`} />
              <KycRow label="เมือง" value={`${selected.city}, ${selected.postal_code}`} />
              <KycRow label="ประเทศ" value={selected.country_code} />
            </KycSection>
            <KycSection icon={Building2} title="บัญชีธนาคาร">
              <KycRow label="ประเภท" value={selected.bank_account_type} />
              <KycRow label="ธนาคาร" value={selected.bank_name} />
              <KycRow label="ชื่อบัญชี" value={selected.bank_account_name} />
              <KycRow label="เลขบัญชี" value={selected.bank_account_number} secret />
              {selected.bank_routing_code && <KycRow label="Routing Code" value={selected.bank_routing_code} secret />}
            </KycSection>
            <KycSection icon={FileText} title="เอกสาร">
              <KycRow label="ประเภท" value={selected.id_doc_type} />
              <div className="flex gap-3 flex-wrap">
                {[selected.id_doc_front_url, selected.id_doc_back_url, selected.selfie_url].filter(Boolean).map((url, i) => (
                  <a key={i} href={url!} target="_blank" rel="noopener noreferrer"
                    className="flex items-center gap-1 text-xs text-brand-primary hover:underline">
                    <ExternalLink className="w-3 h-3" />
                    {['ด้านหน้า', 'ด้านหลัง', 'เซลฟี่'][i]}
                  </a>
                ))}
              </div>
            </KycSection>

            {selected.status === 'pending' && (
              <div className="space-y-3">
                {showRejectInput && (
                  <textarea value={rejectReason} onChange={e => setRejectReason(e.target.value)}
                    placeholder="ระบุเหตุผลที่ปฏิเสธ..."
                    rows={3}
                    className="w-full bg-brand-dark border border-red-500/30 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-red-500/30 resize-none" />
                )}
                <div className="flex gap-3">
                  <button onClick={() => doAction('approved')} disabled={!!actioning}
                    className="flex-1 py-3.5 bg-green-500 text-white font-display font-black rounded-2xl hover:bg-green-400 transition-all flex items-center justify-center gap-2 disabled:opacity-50">
                    {actioning === 'approved' ? <Loader2 className="w-5 h-5 animate-spin" /> : <CheckCircle className="w-5 h-5" />}
                    ✅ อนุมัติ
                  </button>
                  <button onClick={() => showRejectInput ? doAction('rejected') : setShowRejectInput(true)} disabled={!!actioning}
                    className="flex-1 py-3.5 bg-red-500/20 text-red-400 border border-red-500/30 font-display font-black rounded-2xl hover:bg-red-500/30 transition-all flex items-center justify-center gap-2 disabled:opacity-50">
                    {actioning === 'rejected' ? <Loader2 className="w-5 h-5 animate-spin" /> : <XCircle className="w-5 h-5" />}
                    ❌ {showRejectInput ? 'ยืนยันปฏิเสธ' : 'ปฏิเสธ'}
                  </button>
                </div>
              </div>
            )}
            {selected.status !== 'pending' && (
              <div className={cn('p-4 rounded-2xl border text-center font-bold', KYC_STATUS[selected.status]?.cls)}>
                {selected.status === 'approved' ? '✅ อนุมัติแล้ว' : '❌ ปฏิเสธแล้ว'}
              </div>
            )}
          </motion.div>
        )}
      </div>
    </div>
  );
}

// ── Withdrawals ────────────────────────────────────────────────────────
function WithdrawalsTab() {
  const [requests, setRequests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  useEffect(() => { load(); }, []);

  async function load() {
    setLoading(true);
    const { data } = await supabase.from('withdrawal_requests').select('*').order('created_at', { ascending: false });
    if (data && data.length > 0) {
      const ids = [...new Set(data.map((r: any) => String(r.seller_id)))];
      const { data: profiles } = await supabase.from('profiles').select('id, username, display_name').in('id', ids);
      const pm = Object.fromEntries((profiles || []).map((p: any) => [String(p.id), p]));
      setRequests(data.map((r: any) => ({ ...r, profiles: pm[String(r.seller_id)] || null })));
    } else {
      setRequests(data || []);
    }
    setLoading(false);
  }

  async function doAction(id: string, sellerId: string, amount: number, action: 'completed' | 'rejected') {
    setActionLoading(id);
    await supabase.from('withdrawal_requests').update({ status: action }).eq('id', id);
    if (action === 'rejected') {
      const { data: wallet } = await supabase.from('wallets').select('balance').eq('user_id', sellerId).single();
      if (wallet) await supabase.from('wallets').update({ balance: wallet.balance + amount }).eq('user_id', sellerId);
      await supabase.from('transactions').insert([{ user_id: sellerId, type: 'Deposit', amount, status: 'Completed', description: 'คืนเงินจากคำขอถอนที่ถูกปฏิเสธ' }]);
      notify(sellerId, { title: '❌ คำขอถอนเงินถูกปฏิเสธ', body: `฿${amount.toLocaleString()} ถูกคืนเข้ากระเป๋า`, type: 'error', link: '/wallet' });
    } else {
      notify(sellerId, { title: '✅ โอนเงินสำเร็จ', body: `฿${amount.toLocaleString()} โอนเข้าบัญชีของคุณแล้ว`, type: 'success', link: '/wallet' });
    }
    await load();
    setActionLoading(null);
  }

  if (loading) return <LoadingSpinner />;

  const pending = requests.filter(r => r.status === 'pending');
  const done    = requests.filter(r => r.status !== 'pending');

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-display font-black">คำขอถอนเงิน</h2>
        <p className="text-sm text-gray-500">รอดำเนินการ {pending.length} รายการ</p>
      </div>

      {pending.length === 0 && <div className="py-16 text-center text-gray-500 opacity-40"><Banknote className="w-12 h-12 mx-auto mb-3" /><p>ไม่มีคำขอรอดำเนินการ</p></div>}

      <div className="space-y-4">
        {pending.map(r => {
          const bank = r.bank_snapshot || {};
          return (
            <div key={r.id} className="bg-brand-surface border border-yellow-500/20 rounded-2xl p-5 space-y-4">
              <div className="flex items-start justify-between">
                <div>
                  <p className="font-bold">{(r.profiles as any)?.display_name || (r.profiles as any)?.username || 'Unknown'}</p>
                  <p className="text-xs text-gray-500 font-mono">@{(r.profiles as any)?.username} · {new Date(r.created_at).toLocaleString('th-TH')}</p>
                </div>
                <p className="text-2xl font-display font-black text-brand-primary">฿{Number(r.amount).toLocaleString()}</p>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm bg-brand-dark/50 rounded-xl p-4">
                <div><span className="text-gray-500 text-xs">ชื่อ</span><p className="font-bold mt-0.5">{bank.bank_account_name || '—'}</p></div>
                <div><span className="text-gray-500 text-xs">ธนาคาร</span><p className="font-bold mt-0.5">{bank.bank_name || '—'}</p></div>
                <div><span className="text-gray-500 text-xs">เลขบัญชี</span><p className="font-bold mt-0.5 font-mono">{bank.bank_account_number || '—'}</p></div>
                <div><span className="text-gray-500 text-xs">ประเภท</span><p className="font-bold mt-0.5">{bank.bank_account_type || '—'}</p></div>
                <div><span className="text-gray-500 text-xs">จังหวัด</span><p className="font-bold mt-0.5">{bank.city || '—'}</p></div>
                <div><span className="text-gray-500 text-xs">รหัสไปรษณีย์</span><p className="font-bold mt-0.5">{bank.postal_code || '—'}</p></div>
              </div>
              <div className="flex gap-3">
                <button onClick={() => doAction(r.id, r.seller_id, r.amount, 'completed')} disabled={!!actionLoading}
                  className="flex-1 py-2.5 bg-green-500/10 border border-green-500/20 text-green-400 font-bold rounded-xl hover:bg-green-500/20 transition-colors flex items-center justify-center gap-2 disabled:opacity-50">
                  {actionLoading === r.id ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle size={14} />}
                  โอนแล้ว ✓
                </button>
                <button onClick={() => doAction(r.id, r.seller_id, r.amount, 'rejected')} disabled={!!actionLoading}
                  className="flex-1 py-2.5 bg-red-500/10 border border-red-500/20 text-red-400 font-bold rounded-xl hover:bg-red-500/20 transition-colors flex items-center justify-center gap-2 disabled:opacity-50">
                  <XCircle size={14} /> ปฏิเสธ / คืนเงิน
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {done.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-sm font-bold text-gray-500 uppercase tracking-wider">ประวัติ</h3>
          {done.map(r => (
            <div key={r.id} className="p-4 bg-brand-surface border border-white/5 rounded-xl flex items-center justify-between">
              <div>
                <p className="text-sm font-bold">{(r.profiles as any)?.display_name || (r.profiles as any)?.username}</p>
                <p className="text-xs text-gray-500">{new Date(r.created_at).toLocaleString('th-TH')}</p>
              </div>
              <div className="flex items-center gap-3">
                <p className="font-bold">฿{Number(r.amount).toLocaleString()}</p>
                <Badge status={r.status} />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Deposits ───────────────────────────────────────────────────────────
function DepositsTab() {
  const [requests, setRequests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  useEffect(() => { load(); }, []);

  async function load() {
    setLoading(true);
    const { data } = await supabase.from('deposit_requests').select('*').order('created_at', { ascending: false });
    if (data && data.length > 0) {
      const ids = [...new Set(data.map((r: any) => String(r.user_id)))];
      const { data: profiles } = await supabase.from('profiles').select('id, username, display_name').in('id', ids);
      const pm = Object.fromEntries((profiles || []).map((p: any) => [String(p.id), p]));
      setRequests(data.map((r: any) => ({ ...r, profile: pm[String(r.user_id)] || null })));
    } else {
      setRequests(data || []);
    }
    setLoading(false);
  }

  async function doAction(id: string, userId: string, amount: number, action: 'approved' | 'rejected') {
    setActionLoading(id);
    await supabase.from('deposit_requests').update({ status: action }).eq('id', id);
    if (action === 'approved') {
      const { data: wallet } = await supabase.from('wallets').select('balance').eq('user_id', userId).single();
      if (wallet) {
        await supabase.from('wallets').update({ balance: wallet.balance + amount }).eq('user_id', userId);
      }
      await supabase.from('transactions').insert([{
        user_id: userId, type: 'Deposit', amount, status: 'Completed',
        description: 'เติมเงินผ่านการโอนธนาคาร (แอดมินอนุมัติ)',
      }]);
      notify(userId, {
        title: '✅ เติมเงินสำเร็จ',
        body: `฿${amount.toLocaleString()} เข้ากระเป๋าของคุณแล้ว`,
        type: 'success',
        link: '/wallet',
      });
    } else {
      notify(userId, {
        title: '❌ คำขอเติมเงินถูกปฏิเสธ',
        body: `คำขอเติมเงิน ฿${amount.toLocaleString()} ไม่ผ่านการตรวจสอบ กรุณาติดต่อแอดมิน`,
        type: 'error',
        link: '/wallet',
      });
    }
    await load();
    setActionLoading(null);
  }

  if (loading) return <LoadingSpinner />;

  const pending = requests.filter(r => r.status === 'pending');
  const done = requests.filter(r => r.status !== 'pending');

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-display font-black">คำขอเติมเงิน</h2>
        <p className="text-sm text-gray-500">รอดำเนินการ {pending.length} รายการ</p>
      </div>

      {pending.length === 0 && (
        <div className="py-16 text-center text-gray-500 opacity-40">
          <Wallet className="w-12 h-12 mx-auto mb-3" />
          <p>ไม่มีคำขอเติมเงินรอดำเนินการ</p>
        </div>
      )}

      <div className="space-y-4">
        {pending.map(r => (
          <div key={r.id} className="bg-brand-surface border border-yellow-500/20 rounded-2xl p-5 space-y-4">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl overflow-hidden bg-white/5 border border-white/10 shrink-0">
                  <img src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${r.user_id}`} alt="" className="w-full h-full" />
                </div>
                <div>
                  <p className="font-bold">{r.profile?.display_name || r.profile?.username || 'Unknown'}</p>
                  <p className="text-xs text-gray-500 font-mono">@{r.profile?.username} · {new Date(r.created_at).toLocaleString('th-TH')}</p>
                </div>
              </div>
              <p className="text-2xl font-display font-black text-brand-primary">฿{Number(r.amount).toLocaleString()}</p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm bg-brand-dark/50 rounded-xl p-4">
              <div>
                <span className="text-gray-500 text-xs">เลขอ้างอิง</span>
                <p className="font-bold font-mono mt-0.5 text-brand-primary">{r.reference || '—'}</p>
              </div>
              <div>
                <span className="text-gray-500 text-xs">จำนวนเงิน</span>
                <p className="font-bold mt-0.5">฿{Number(r.amount).toLocaleString()}</p>
              </div>
              <div>
                <span className="text-gray-500 text-xs">วันที่ส่ง</span>
                <p className="font-bold mt-0.5">{new Date(r.created_at).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' })}</p>
              </div>
              {r.note && (
                <div className="col-span-full">
                  <span className="text-gray-500 text-xs">หมายเหตุ</span>
                  <p className="font-bold mt-0.5">{r.note}</p>
                </div>
              )}
            </div>

            {r.slip_url && (
              <a href={r.slip_url} target="_blank" rel="noopener noreferrer"
                className="flex items-center gap-2 text-sm text-brand-primary hover:underline">
                <ExternalLink className="w-4 h-4" />
                ดูสลิปการโอนเงิน
              </a>
            )}

            <div className="flex gap-3">
              <button
                onClick={() => doAction(r.id, r.user_id, Number(r.amount), 'approved')}
                disabled={!!actionLoading}
                className="flex-1 py-3 bg-green-500/10 border border-green-500/20 text-green-400 font-bold rounded-xl hover:bg-green-500/20 transition-colors flex items-center justify-center gap-2 disabled:opacity-50">
                {actionLoading === r.id ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle size={14} />}
                ✅ อนุมัติ — เพิ่มเงิน
              </button>
              <button
                onClick={() => doAction(r.id, r.user_id, Number(r.amount), 'rejected')}
                disabled={!!actionLoading}
                className="flex-1 py-3 bg-red-500/10 border border-red-500/20 text-red-400 font-bold rounded-xl hover:bg-red-500/20 transition-colors flex items-center justify-center gap-2 disabled:opacity-50">
                <XCircle size={14} /> ❌ ปฏิเสธ
              </button>
            </div>
          </div>
        ))}
      </div>

      {done.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-sm font-bold text-gray-500 uppercase tracking-wider">ประวัติ</h3>
          {done.map(r => (
            <div key={r.id} className="p-4 bg-brand-surface border border-white/5 rounded-xl flex items-center justify-between">
              <div>
                <p className="text-sm font-bold">{r.profile?.display_name || r.profile?.username || 'Unknown'}</p>
                <p className="text-xs text-gray-500 font-mono">{r.reference || '—'} · {new Date(r.created_at).toLocaleString('th-TH')}</p>
              </div>
              <div className="flex items-center gap-3">
                <p className="font-bold">฿{Number(r.amount).toLocaleString()}</p>
                <span className={cn('text-[10px] font-bold px-2 py-0.5 rounded-full border',
                  r.status === 'approved'
                    ? 'bg-green-500/10 text-green-400 border-green-500/20'
                    : 'bg-red-500/10 text-red-400 border-red-500/20')}>
                  {r.status === 'approved' ? 'อนุมัติแล้ว' : 'ปฏิเสธแล้ว'}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Main Admin Page ────────────────────────────────────────────────────
export default function AdminPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState<AdminTab>('dashboard');
  const [badges, setBadges] = useState({ kyc: 0, disputes: 0, withdrawals: 0, deposits: 0 });

  useEffect(() => {
    (async () => {
      const [{ count: kyc }, { count: disputes }, { count: withdrawals }, { count: deposits }] = await Promise.all([
        supabase.from('sellers_onboarding').select('*', { count: 'exact', head: true }).eq('status', 'pending'),
        supabase.from('orders').select('*', { count: 'exact', head: true }).eq('status', 'disputed'),
        supabase.from('withdrawal_requests').select('*', { count: 'exact', head: true }).eq('status', 'pending'),
        supabase.from('deposit_requests').select('*', { count: 'exact', head: true }).eq('status', 'pending'),
      ]);
      setBadges({ kyc: kyc || 0, disputes: disputes || 0, withdrawals: withdrawals || 0, deposits: deposits || 0 });
    })();
  }, []);

  const isAdmin = user && ADMIN_EMAILS.includes(user.email ?? '');

  if (!user) return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="text-center space-y-4">
        <AlertCircle className="w-12 h-12 mx-auto text-gray-600" />
        <p className="text-gray-400">กรุณาเข้าสู่ระบบก่อน</p>
        <button onClick={() => navigate('/login')} className="px-6 py-3 bg-brand-primary text-brand-dark font-bold rounded-xl">เข้าสู่ระบบ</button>
      </div>
    </div>
  );

  if (!isAdmin) return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="text-center space-y-3 opacity-40">
        <AlertCircle className="w-12 h-12 mx-auto" />
        <p>ไม่มีสิทธิ์เข้าถึงหน้านี้</p>
      </div>
    </div>
  );

  const TABS: { key: AdminTab; label: string; icon: React.ElementType; badge?: number; alert?: boolean }[] = [
    { key: 'dashboard',   label: 'Dashboard',     icon: LayoutDashboard },
    { key: 'orders',      label: 'Orders',         icon: Package },
    { key: 'disputes',    label: 'ข้อพิพาท',        icon: AlertTriangle, badge: badges.disputes,    alert: badges.disputes > 0 },
    { key: 'users',       label: 'ผู้ใช้',           icon: Users },
    { key: 'products',    label: 'สินค้า',           icon: Package },
    { key: 'kyc',         label: 'KYC',             icon: ShieldCheck,   badge: badges.kyc,         alert: badges.kyc > 0 },
    { key: 'withdrawals', label: 'ถอนเงิน',          icon: Banknote,      badge: badges.withdrawals, alert: badges.withdrawals > 0 },
    { key: 'deposits',    label: 'เติมเงิน',          icon: Wallet,        badge: badges.deposits,    alert: badges.deposits > 0 },
  ];

  return (
    <div className="min-h-screen bg-brand-dark pt-16 flex">
      {/* Sidebar */}
      <aside className="w-56 border-r border-white/5 bg-brand-surface/50 hidden lg:flex flex-col p-4 gap-1 shrink-0">
        <div className="px-3 py-3 mb-3 border-b border-white/5">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-brand-primary/20 flex items-center justify-center">
              <Crown className="w-4 h-4 text-brand-primary" />
            </div>
            <div>
              <p className="text-xs font-bold">Admin Panel</p>
              <p className="text-[10px] text-gray-600 truncate">{user.email}</p>
            </div>
          </div>
        </div>
        {TABS.map(t => {
          const Icon = t.icon;
          return (
            <button key={t.key} onClick={() => setTab(t.key)}
              className={cn(
                'relative flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium transition-all text-left w-full',
                tab === t.key
                  ? 'bg-brand-primary/10 text-brand-primary border border-brand-primary/20'
                  : t.alert
                  ? 'text-red-400 hover:bg-red-500/10 border border-transparent'
                  : 'text-gray-400 hover:bg-white/5 hover:text-white border border-transparent'
              )}>
              <Icon className="w-4 h-4 shrink-0" />
              {t.label}
              {t.badge !== undefined && t.badge > 0 && (
                <span className={cn('ml-auto text-[10px] font-black px-1.5 py-0.5 rounded-full min-w-[18px] text-center',
                  tab === t.key ? 'bg-brand-primary/20 text-brand-primary' : 'bg-red-500 text-white')}>
                  {t.badge}
                </span>
              )}
            </button>
          );
        })}
      </aside>

      {/* Mobile bottom tab */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 bg-brand-surface border-t border-white/10 flex z-50 overflow-x-auto">
        {TABS.map(t => {
          const Icon = t.icon;
          return (
            <button key={t.key} onClick={() => setTab(t.key)}
              className={cn('relative flex-1 flex flex-col items-center py-3 gap-1 text-[10px] font-bold transition-colors min-w-[56px]',
                tab === t.key ? 'text-brand-primary' : t.alert ? 'text-red-400' : 'text-gray-500')}>
              <Icon className="w-5 h-5" />
              {t.label}
              {t.badge !== undefined && t.badge > 0 && (
                <span className="absolute top-2 right-2 w-4 h-4 bg-red-500 text-white text-[9px] font-black rounded-full flex items-center justify-center">{t.badge}</span>
              )}
            </button>
          );
        })}
      </div>

      {/* Content */}
      <div className="flex-1 p-6 lg:p-8 overflow-y-auto pb-24 lg:pb-8">
        <div className="max-w-6xl mx-auto">
          <AnimatePresence mode="wait">
            <motion.div key={tab} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}>
              {tab === 'dashboard'   && <DashboardTab />}
              {tab === 'orders'      && <OrdersTab />}
              {tab === 'disputes'    && <OrdersTab filterDisputes />}
              {tab === 'users'       && <UsersTab />}
              {tab === 'products'    && <ProductsTab />}
              {tab === 'kyc'         && <KycTab />}
              {tab === 'withdrawals' && <WithdrawalsTab />}
              {tab === 'deposits'    && <DepositsTab />}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}


