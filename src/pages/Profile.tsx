import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  User, Mail, ShieldCheck, Save, AlertCircle, CheckCircle2,
  ChevronRight, Loader2, Package, TrendingUp, Calendar,
  MessageSquare, Settings, Award, Crown, ShoppingBag, Store,
  Wallet, Star,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { supabase } from '../lib/supabaseClient';
import { cn } from '../lib/utils';
import SellerRank, { getCurrentRank } from '../components/SellerRank';

type ProfileTab = 'settings' | 'purchases' | 'sales';

interface Order {
  id: string;
  amount: number;
  status: string;
  created_at: string;
  product: { title: string; image_url: string | null } | null;
}

const STATUS_COLOR: Record<string, string> = {
  paid:       'text-blue-400 bg-blue-500/10 border-blue-500/20',
  delivering: 'text-yellow-400 bg-yellow-500/10 border-yellow-500/20',
  completed:  'text-green-400 bg-green-500/10 border-green-500/20',
  cancelled:  'text-gray-400 bg-gray-500/10 border-gray-500/20',
  refunded:   'text-purple-400 bg-purple-500/10 border-purple-500/20',
  disputed:   'text-red-400 bg-red-500/10 border-red-500/20',
};
const STATUS_LABEL: Record<string, string> = {
  paid: 'ชำระแล้ว', delivering: 'กำลังส่ง', completed: 'สำเร็จ',
  cancelled: 'ยกเลิก', refunded: 'คืนเงิน', disputed: 'ข้อพิพาท',
};

export default function ProfilePage() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [activeTab, setActiveTab] = useState<ProfileTab>('settings');
  const [username, setUsername]   = useState('');
  const [displayName, setDisplayName] = useState('');
  const [verificationStatus, setVerificationStatus] = useState<string | null>(null);
  const [loading, setLoading]   = useState(true);
  const [saving, setSaving]     = useState(false);
  const [message, setMessage]   = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [purchases, setPurchases] = useState<Order[]>([]);
  const [sales, setSales]         = useState<Order[]>([]);
  const [stats, setStats]         = useState({ totalPurchases: 0, totalSales: 0, totalSpent: 0, totalEarned: 0, joinedAt: '' });

  useEffect(() => {
    if (!user) return;
    const load = async () => {
      const [profileRes, kycRes, purchasesRes, salesRes] = await Promise.all([
        supabase.from('profiles').select('username, display_name, created_at').eq('id', user.id).single(),
        supabase.from('sellers_onboarding').select('status').eq('user_id', user.id).maybeSingle(),
        supabase.from('orders').select('id, amount, status, created_at, product:products(title, image_url)').eq('buyer_id', user.id).order('created_at', { ascending: false }).limit(30),
        supabase.from('orders').select('id, amount, status, created_at, product:products(title, image_url)').eq('seller_id', user.id).order('created_at', { ascending: false }).limit(30),
      ]);
      if (profileRes.data) {
        setUsername(profileRes.data.username || '');
        setDisplayName(profileRes.data.display_name || '');
        const joined = new Date(profileRes.data.created_at).toLocaleDateString('th-TH', { month: 'long', year: 'numeric' });
        setStats(s => ({ ...s, joinedAt: joined }));
      }
      if (kycRes.data) setVerificationStatus(kycRes.data.status);
      const buys  = (purchasesRes.data || []) as unknown as Order[];
      const sells = (salesRes.data   || []) as unknown as Order[];
      setPurchases(buys);
      setSales(sells);
      const totalSpent  = buys.filter(o => o.status === 'completed').reduce((s, o) => s + Number(o.amount), 0);
      const totalEarned = sells.filter(o => o.status === 'completed').reduce((s, o) => s + Number(o.amount), 0);
      setStats(s => ({ ...s, totalPurchases: buys.length, totalSales: sells.length, totalSpent, totalEarned }));
      setLoading(false);
    };
    load();
  }, [user]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    setMessage(null);
    try {
      const { error } = await supabase.from('profiles').upsert({ id: user.id, username, display_name: displayName });
      if (error) throw error;
      setMessage({ type: 'success', text: 'บันทึกเรียบร้อย ✓' });
      setTimeout(() => setMessage(null), 3000);
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-brand-dark flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-brand-primary" />
      </div>
    );
  }

  const avatarUrl = `https://api.dicebear.com/7.x/avataaars/svg?seed=${user?.id}`;
  const name = displayName || username || 'User';

  const TABS: { key: ProfileTab; label: string; icon: React.ElementType; count?: number }[] = [
    { key: 'settings',  label: 'ตั้งค่าบัญชี',  icon: Settings },
    { key: 'purchases', label: 'ประวัติซื้อ',     icon: ShoppingBag, count: purchases.length },
    { key: 'sales',     label: 'ประวัติขาย',      icon: Store,       count: sales.length },
  ];

  const OrderCard = ({ o, isSale }: { o: Order; isSale?: boolean }) => (
    <Link to="/messages" className="group flex items-center gap-4 p-4 bg-brand-surface/60 border border-white/5 rounded-2xl hover:border-brand-primary/20 hover:bg-brand-surface/90 transition-all">
      <div className="w-12 h-12 rounded-xl bg-white/5 overflow-hidden shrink-0 border border-white/5">
        {(o.product as any)?.image_url
          ? <img src={(o.product as any).image_url} className="w-full h-full object-cover" alt="" />
          : <Package className="w-5 h-5 m-3.5 text-gray-600" />}
      </div>
      <div className="flex-1 min-w-0">
        <p className="font-bold text-sm truncate group-hover:text-white transition-colors">
          {(o.product as any)?.title || 'สินค้า'}
        </p>
        <p className="text-xs text-gray-500 mt-0.5">
          #{o.id.slice(0, 8).toUpperCase()} · {new Date(o.created_at).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' })}
        </p>
      </div>
      <div className="text-right shrink-0 space-y-1">
        <p className={cn('font-display font-black text-sm', isSale ? 'text-green-400' : 'text-brand-primary')}>
          {isSale ? '+' : ''}฿{Number(o.amount).toLocaleString()}
        </p>
        <span className={cn('text-[10px] font-bold px-2 py-0.5 rounded-full border inline-block', STATUS_COLOR[o.status] || STATUS_COLOR.cancelled)}>
          {STATUS_LABEL[o.status] || o.status}
        </span>
      </div>
    </Link>
  );

  return (
    <div className="min-h-screen bg-brand-dark pb-16">
      {/* ── Hero Banner ─────────────────────────────────────── */}
      <div className="relative h-52 overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-brand-primary/25 via-brand-secondary/10 to-purple-600/15" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_60%_at_20%_40%,rgba(0,255,136,0.12),transparent)]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_60%_80%_at_80%_20%,rgba(0,212,255,0.10),transparent)]" />
        {/* Grid pattern */}
        <div className="absolute inset-0 opacity-[0.04]" style={{ backgroundImage: 'linear-gradient(white 1px,transparent 1px),linear-gradient(90deg,white 1px,transparent 1px)', backgroundSize: '40px 40px' }} />
        <div className="absolute bottom-0 left-0 right-0 h-32 bg-gradient-to-t from-brand-dark to-transparent" />
      </div>

      <div className="max-w-4xl mx-auto px-4 -mt-24 relative z-10">

        {/* ── Profile Card ────────────────────────────────────── */}
        <div className="flex flex-col sm:flex-row items-start sm:items-end gap-5 mb-8">
          {/* Avatar */}
          <div className="relative">
            <div className="w-28 h-28 rounded-3xl overflow-hidden bg-brand-surface border-4 border-brand-dark shadow-2xl">
              <img src={avatarUrl} alt="Avatar" className="w-full h-full" />
            </div>
            {verificationStatus === 'approved' && (
              <div className="absolute -bottom-1.5 -right-1.5 w-8 h-8 bg-green-500 rounded-full flex items-center justify-center border-2 border-brand-dark shadow-lg">
                <ShieldCheck className="w-4 h-4 text-white" />
              </div>
            )}
          </div>

          {/* Name / Meta */}
          <div className="flex-1 min-w-0 pb-1">
            <div className="flex flex-wrap items-center gap-2.5 mb-1">
              <h1 className="text-2xl font-display font-black">{name}</h1>
              {verificationStatus === 'approved' && (
                <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-green-500/10 border border-green-500/20 text-green-400 uppercase tracking-wider">✓ Verified Seller</span>
              )}
              {verificationStatus === 'pending' && (
                <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-yellow-500/10 border border-yellow-500/20 text-yellow-400 uppercase tracking-wider">⏳ Pending KYC</span>
              )}
              {/* Rank badge */}
              {(() => {
                const rank = getCurrentRank(stats.totalEarned);
                return (
                  <span
                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-widest border border-white/10 bg-white/5"
                    style={{ color: rank.color }}
                  >
                    {rank.emoji} {rank.name}
                  </span>
                );
              })()}
            </div>
            <p className="text-sm text-gray-500">
              @{username || 'user'}
              {stats.joinedAt && <span className="ml-2">· <Calendar className="w-3 h-3 inline mb-0.5" /> เข้าร่วม {stats.joinedAt}</span>}
            </p>
          </div>

          {/* Quick icons */}
          <div className="flex gap-2 shrink-0 pb-1">
            <Link to="/messages" title="ข้อความ"
              className="p-2.5 bg-white/5 border border-white/10 rounded-xl hover:bg-white/10 hover:border-white/20 transition-all">
              <MessageSquare className="w-4 h-4" />
            </Link>
            <Link to="/wallet" title="กระเป๋าเงิน"
              className="p-2.5 bg-white/5 border border-white/10 rounded-xl hover:bg-white/10 hover:border-white/20 transition-all">
              <Wallet className="w-4 h-4" />
            </Link>
            <Link to="/seller-hub" title="Seller Hub"
              className="p-2.5 bg-brand-primary/10 border border-brand-primary/20 rounded-xl hover:bg-brand-primary/20 transition-all">
              <Crown className="w-4 h-4 text-brand-primary" />
            </Link>
          </div>
        </div>

        {/* ── Stats Row ───────────────────────────────────────── */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-8">
          {[
            { label: 'ออเดอร์ซื้อ',  value: stats.totalPurchases, icon: ShoppingBag, color: 'text-brand-primary',   bg: 'bg-brand-primary/10',   border: 'border-brand-primary/10' },
            { label: 'ออเดอร์ขาย',   value: stats.totalSales,     icon: Store,       color: 'text-brand-secondary', bg: 'bg-brand-secondary/10', border: 'border-brand-secondary/10' },
            { label: 'ยอดใช้จ่าย',   value: `฿${stats.totalSpent.toLocaleString()}`,  icon: TrendingUp, color: 'text-purple-400', bg: 'bg-purple-400/10', border: 'border-purple-400/10' },
            { label: 'ยอดขายรวม',    value: `฿${stats.totalEarned.toLocaleString()}`, icon: Award,      color: 'text-green-400',  bg: 'bg-green-400/10',  border: 'border-green-400/10' },
          ].map((s, i) => (
            <motion.div
              key={s.label}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.07 }}
              className={cn('flex items-center gap-3 p-4 rounded-2xl border bg-brand-surface/60', s.border)}
            >
              <div className={cn('w-10 h-10 rounded-xl flex items-center justify-center shrink-0', s.bg)}>
                <s.icon className={cn('w-5 h-5', s.color)} />
              </div>
              <div>
                <p className="text-lg font-display font-black leading-none">{s.value}</p>
                <p className="text-[11px] text-gray-500 mt-0.5">{s.label}</p>
              </div>
            </motion.div>
          ))}
        </div>

        {/* ── Tab Bar ─────────────────────────────────────────── */}
        <div className="flex gap-1 mb-6 bg-brand-surface/40 p-1 rounded-2xl border border-white/5">
          {TABS.map(tab => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={cn(
                'flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold transition-all',
                activeTab === tab.key
                  ? 'bg-brand-primary text-brand-dark shadow-[0_0_20px_rgba(0,255,136,0.2)]'
                  : 'text-gray-400 hover:text-white hover:bg-white/5'
              )}
            >
              <tab.icon className="w-4 h-4" />
              <span className="hidden sm:inline">{tab.label}</span>
              <span className="sm:hidden">{tab.label.split('ประวัติ')[1] || tab.label}</span>
              {tab.count !== undefined && tab.count > 0 && (
                <span className={cn('text-[10px] px-1.5 py-0.5 rounded-full font-bold min-w-[20px] text-center',
                  activeTab === tab.key ? 'bg-brand-dark/20 text-brand-dark' : 'bg-white/10 text-gray-300'
                )}>{tab.count}</span>
              )}
            </button>
          ))}
        </div>

        {/* ── Tab Content ─────────────────────────────────────── */}
        <AnimatePresence mode="wait">

          {/* Settings Tab */}
          {activeTab === 'settings' && (
            <motion.div key="settings"
              initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}
              className="space-y-4"
            >
              {/* Form Card */}
              <div className="bg-brand-surface/60 border border-white/5 rounded-3xl p-6 space-y-5">
                <h2 className="font-bold text-xs text-gray-500 uppercase tracking-widest flex items-center gap-2">
                  <User className="w-3.5 h-3.5" /> ข้อมูลบัญชี
                </h2>

                <AnimatePresence>
                  {message && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}
                      className={cn('p-4 rounded-2xl text-sm flex items-center gap-2 overflow-hidden',
                        message.type === 'success'
                          ? 'bg-green-500/10 border border-green-500/20 text-green-400'
                          : 'bg-red-500/10 border border-red-500/20 text-red-400'
                      )}
                    >
                      {message.type === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
                      {message.text}
                    </motion.div>
                  )}
                </AnimatePresence>

                <form onSubmit={handleSave} className="space-y-4">
                  {/* Email (disabled) */}
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest ml-1">อีเมล</label>
                    <div className="relative">
                      <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-600" />
                      <input
                        type="email" value={user?.email} disabled
                        className="w-full bg-brand-dark/50 border border-white/5 rounded-2xl py-3.5 pl-11 pr-4 text-sm text-gray-500 cursor-not-allowed"
                      />
                      <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[10px] text-gray-600 font-bold bg-white/5 px-2 py-0.5 rounded-full">ไม่สามารถเปลี่ยนได้</span>
                    </div>
                  </div>

                  {/* Name + Username in 2 cols */}
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest ml-1">ชื่อที่แสดง</label>
                      <div className="relative">
                        <User className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                        <input
                          type="text" value={displayName} onChange={e => setDisplayName(e.target.value)}
                          placeholder="Display Name"
                          className="w-full bg-brand-dark/50 border border-white/5 rounded-2xl py-3.5 pl-11 pr-4 text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary/40 focus:border-brand-primary/30 transition-all"
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest ml-1">Username</label>
                      <div className="relative">
                        <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500 font-bold text-sm">@</span>
                        <input
                          type="text" value={username} onChange={e => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
                          placeholder="username"
                          className="w-full bg-brand-dark/50 border border-white/5 rounded-2xl py-3.5 pl-10 pr-4 text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary/40 focus:border-brand-primary/30 transition-all"
                        />
                      </div>
                    </div>
                  </div>

                  <button
                    type="submit" disabled={saving}
                    className="w-full py-4 bg-brand-primary text-brand-dark font-display font-black text-base rounded-2xl hover:scale-[1.01] active:scale-[0.99] transition-all shadow-[0_0_24px_rgba(0,255,136,0.15)] disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {saving
                      ? <><Loader2 className="w-4 h-4 animate-spin" /> กำลังบันทึก...</>
                      : <><Save className="w-4 h-4" /> บันทึกข้อมูล</>}
                  </button>
                </form>
              </div>

              {/* KYC Card */}
              <div className={cn(
                'border rounded-3xl p-6',
                verificationStatus === 'approved'
                  ? 'bg-green-500/5 border-green-500/15'
                  : verificationStatus === 'pending'
                  ? 'bg-yellow-500/5 border-yellow-500/15'
                  : 'bg-brand-surface/60 border-white/5'
              )}>
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className={cn('w-12 h-12 rounded-2xl flex items-center justify-center shrink-0',
                      verificationStatus === 'approved' ? 'bg-green-500/15' : verificationStatus === 'pending' ? 'bg-yellow-500/15' : 'bg-white/5'
                    )}>
                      <ShieldCheck className={cn('w-6 h-6',
                        verificationStatus === 'approved' ? 'text-green-400' : verificationStatus === 'pending' ? 'text-yellow-400' : 'text-gray-600'
                      )} />
                    </div>
                    <div>
                      <h3 className="font-bold text-sm">การยืนยันตัวตน (KYC)</h3>
                      <p className={cn('text-sm mt-0.5',
                        verificationStatus === 'approved' ? 'text-green-400' : verificationStatus === 'pending' ? 'text-yellow-400' : 'text-gray-500'
                      )}>
                        {verificationStatus === 'approved'
                          ? '✅ อนุมัติแล้ว — สามารถขายสินค้าได้'
                          : verificationStatus === 'pending'
                          ? '⏳ รอการตรวจสอบจากแอดมิน'
                          : '❌ ยังไม่ได้ยืนยัน — สมัครเพื่อเริ่มขาย'}
                      </p>
                    </div>
                  </div>
                  {verificationStatus !== 'approved' && (
                    <Link
                      to="/verify-seller"
                      className="shrink-0 px-4 py-2.5 bg-brand-primary text-brand-dark font-bold rounded-xl hover:scale-105 transition-transform text-sm flex items-center gap-1.5"
                    >
                      {verificationStatus === 'pending' ? 'ดูสถานะ' : 'สมัครเลย'}
                      <ChevronRight className="w-3.5 h-3.5" />
                    </Link>
                  )}
                </div>
              </div>

              {/* Rank Card */}
              <SellerRank earnings={stats.totalEarned} showProgress />

              {/* Quick Links Grid */}
              <div className="grid grid-cols-2 gap-3">
                {[
                  { to: '/wallet',     icon: Wallet,        label: 'กระเป๋าเงิน', sub: 'เติม / ถอนเงิน',      color: 'text-brand-primary',   bg: 'bg-brand-primary/8   hover:bg-brand-primary/15',   border: 'border-brand-primary/15' },
                  { to: '/seller-hub', icon: Crown,         label: 'Seller Hub',  sub: 'แดชบอร์ดผู้ขาย',     color: 'text-brand-secondary', bg: 'bg-brand-secondary/8 hover:bg-brand-secondary/15', border: 'border-brand-secondary/15' },
                  { to: '/messages',   icon: MessageSquare, label: 'ข้อความ',     sub: 'ออเดอร์ทั้งหมด',      color: 'text-purple-400',      bg: 'bg-purple-400/8      hover:bg-purple-400/15',        border: 'border-purple-400/15' },
                  { to: '/support',    icon: Star,          label: 'ช่วยเหลือ',   sub: 'ติดต่อทีมงาน',        color: 'text-yellow-400',      bg: 'bg-yellow-400/8      hover:bg-yellow-400/15',        border: 'border-yellow-400/15' },
                ].map(l => (
                  <Link key={l.to} to={l.to}
                    className={cn('flex items-center gap-3 p-4 rounded-2xl border transition-all', l.bg, l.border)}
                  >
                    <div className={cn('w-9 h-9 rounded-xl flex items-center justify-center shrink-0', l.bg.split(' ')[0])}>
                      <l.icon className={cn('w-4 h-4', l.color)} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-bold text-sm">{l.label}</p>
                      <p className="text-[11px] text-gray-500 truncate">{l.sub}</p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-gray-600 shrink-0" />
                  </Link>
                ))}
              </div>
            </motion.div>
          )}

          {/* Purchases Tab */}
          {activeTab === 'purchases' && (
            <motion.div key="purchases"
              initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}
              className="space-y-3"
            >
              {purchases.length === 0 ? (
                <div className="py-24 text-center space-y-3 opacity-40">
                  <ShoppingBag className="w-14 h-14 mx-auto text-gray-600" />
                  <p className="text-gray-400 font-medium">ยังไม่มีประวัติการซื้อ</p>
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between mb-2 px-1">
                    <p className="text-xs text-gray-500 font-bold uppercase tracking-wider">{purchases.length} ออเดอร์</p>
                    <p className="text-xs text-gray-500">ใช้จ่ายไป <span className="text-brand-primary font-bold">฿{stats.totalSpent.toLocaleString()}</span></p>
                  </div>
                  {purchases.map((o, i) => (
                    <motion.div key={o.id} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.04 }}>
                      <OrderCard o={o} />
                    </motion.div>
                  ))}
                </>
              )}
            </motion.div>
          )}

          {/* Sales Tab */}
          {activeTab === 'sales' && (
            <motion.div key="sales"
              initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}
              className="space-y-3"
            >
              {sales.length === 0 ? (
                <div className="py-24 text-center space-y-3 opacity-40">
                  <Store className="w-14 h-14 mx-auto text-gray-600" />
                  <p className="text-gray-400 font-medium">ยังไม่มีประวัติการขาย</p>
                  <Link to="/sell" className="inline-block text-xs font-bold text-brand-primary hover:underline">เริ่มลงขายสินค้า →</Link>
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between mb-2 px-1">
                    <p className="text-xs text-gray-500 font-bold uppercase tracking-wider">{sales.length} ออเดอร์</p>
                    <p className="text-xs text-gray-500">รายได้รวม <span className="text-green-400 font-bold">฿{stats.totalEarned.toLocaleString()}</span></p>
                  </div>
                  {sales.map((o, i) => (
                    <motion.div key={o.id} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.04 }}>
                      <OrderCard o={o} isSale />
                    </motion.div>
                  ))}
                </>
              )}
            </motion.div>
          )}

        </AnimatePresence>
      </div>
    </div>
  );
}
