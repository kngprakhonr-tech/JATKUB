import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import {
  Star, ShieldCheck, Package, ShoppingCart, ChevronRight,
  Loader2, Calendar, Award, MessageSquare, X, AlertCircle,
} from 'lucide-react';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../context/AuthContext';
import { useBalance } from '../context/BalanceContext';
import { useLanguage } from '../context/LanguageContext';
import { cn } from '../lib/utils';
import { Listing, DB_CATEGORY_MAP } from '../types';
import { discord } from '../lib/discord';
import { calculateFee } from '../lib/fee';
import { notify } from '../lib/notifications';

interface ReviewItem {
  id: string;
  buyerName: string;
  buyerId: string;
  product: string;
  amount: number;
  date: string;
  rating: number;
  comment: string | null;
}

interface SellerProfile {
  id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  created_at: string;
}

function Stars({ rating }: { rating: number }) {
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map(i => (
        <Star
          key={i}
          className={cn('w-3.5 h-3.5', i <= rating ? 'text-yellow-400 fill-yellow-400' : 'text-gray-600')}
        />
      ))}
    </div>
  );
}

function fmtDate(iso: string, lang: string) {
  return new Date(iso).toLocaleDateString(lang === 'th' ? 'th-TH' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function SellerProfilePage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { balance, refreshBalance } = useBalance();
  const { t, lang } = useLanguage();

  const [activeTab, setActiveTab] = useState<'products' | 'reviews'>('products');
  const [profile, setProfile] = useState<SellerProfile | null>(null);
  const [isVerified, setIsVerified] = useState(false);
  const [products, setProducts] = useState<Listing[]>([]);
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [stats, setStats] = useState({ totalSales: 0, avgRating: 0, totalProducts: 0 });
  const [loading, setLoading] = useState(true);

  // Purchase modal
  const [selectedListing, setSelectedListing] = useState<Listing | null>(null);
  const [isPurchasing, setIsPurchasing] = useState(false);

  useEffect(() => {
    if (!id) return;
    load();
  }, [id]);

  async function load() {
    setLoading(true);

    const [profileRes, kycRes, productsRes] = await Promise.all([
      supabase.from('profiles').select('id, username, display_name, avatar_url, created_at').eq('id', id).maybeSingle(),
      supabase.from('sellers_onboarding').select('status, full_name').eq('user_id', id).maybeSingle(),
      supabase.from('products').select('*').eq('seller_id', id).order('created_at', { ascending: false }),
    ]);

    // Build profile — fall back to seller onboarding name or bare ID
    let profileData: SellerProfile | null = profileRes.data
      ? { ...profileRes.data, avatar_url: null, created_at: '' }
      : null;

    // If no profile row exists but seller has products/kyc, create a synthetic profile
    if (!profileData && id) {
      profileData = {
        id,
        username: id.slice(0, 8),
        display_name: kycRes.data?.full_name || null,
        avatar_url: null,
        created_at: '',
      };
    }

    setProfile(profileData);
    setIsVerified(kycRes.data?.status === 'approved');

    if (productsRes.data) {
      const available = productsRes.data.filter((p: any) =>
        ['available', 'active'].includes(String(p.status).toLowerCase())
      );
      const mapped: Listing[] = available.map((p: any) => ({
        id: p.id,
        title: p.name || p.title,
        game: p.game_name || p.game || 'Unknown Game',
        price: Number(p.price),
        seller: profileData?.display_name || profileData?.username || 'Unknown Seller',
        seller_id: p.seller_id,
        rating: Number(p.avg_rating) || 0,
        image: p.image_url || p.images?.[0] || `https://picsum.photos/seed/${p.id}/400/300`,
        category: DB_CATEGORY_MAP[String(p.category).toLowerCase()] || 'Item',
        description: p.description,
        status: 'Available',
      }));
      setProducts(mapped);
      setStats(s => ({ ...s, totalProducts: mapped.length }));
    }

    // Fetch real reviews from reviews table
    const { data: reviewsData } = await supabase
      .from('reviews')
      .select('id, rating, comment, created_at, reviewer_id, order_id, product_id')
      .in('product_id', (productsRes.data || []).map((p: any) => p.id))
      .order('created_at', { ascending: false });

    if (reviewsData && reviewsData.length > 0) {
      const reviewerIds = [...new Set(reviewsData.map((r: any) => r.reviewer_id))];
      const orderIds = [...new Set(reviewsData.map((r: any) => r.order_id))];

      const [{ data: reviewerProfiles }, { data: ordersData }] = await Promise.all([
        supabase.from('profiles').select('id, username, display_name').in('id', reviewerIds),
        supabase.from('orders').select('id, amount, product:products(title)').in('id', orderIds),
      ]);

      const profileMap = Object.fromEntries((reviewerProfiles || []).map((p: any) => [p.id, p]));
      const orderMap = Object.fromEntries((ordersData || []).map((o: any) => [o.id, o]));

      const list: ReviewItem[] = reviewsData.map((r: any) => ({
        id: r.id,
        buyerName: profileMap[r.reviewer_id]?.display_name || profileMap[r.reviewer_id]?.username || t('profile.unknownUser'),
        buyerId: r.reviewer_id,
        product: (orderMap[r.order_id]?.product as any)?.title || '',
        amount: Number(orderMap[r.order_id]?.amount || 0),
        date: r.created_at,
        rating: r.rating,
        comment: r.comment,
      }));
      setReviews(list);
      const avg = list.reduce((s, r) => s + r.rating, 0) / list.length;
      setStats(s => ({ ...s, totalSales: list.length, avgRating: Math.round(avg * 10) / 10 }));
    }

    setLoading(false);
  }

  // ── Purchase ────────────────────────────────────────────────────────
  const handleConfirmPurchase = async () => {
    if (!selectedListing) return;
    if (!user) { navigate('/login'); return; }
    if (balance === null || balance < selectedListing.price) {
      alert(t('market.noBalance'));
      return;
    }
    setIsPurchasing(true);
    try {
      const fee = calculateFee(selectedListing.price);
      const { data: order, error: orderError } = await supabase
        .from('orders')
        .insert([{
          product_id: selectedListing.id,
          buyer_id: user.id,
          seller_id: selectedListing.seller_id ?? null,
          amount: selectedListing.price,
          currency: 'THB',
          platform_fee: fee,
          seller_payout: selectedListing.price - fee,
          escrow_status: 'holding',
          status: 'paid',
          auto_release_at: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString(),
        }])
        .select()
        .single();
      if (orderError) throw orderError;

      await supabase.from('wallets').update({ balance: balance - selectedListing.price }).eq('user_id', user.id);
      await supabase.from('products').update({ status: 'sold' }).eq('id', selectedListing.id);
      await supabase.from('transactions').insert([{
        user_id: user.id, type: 'Purchase', amount: selectedListing.price,
        status: 'Completed', description: `ซื้อ: ${selectedListing.title}`,
      }]);
      if (order?.id) {
        await supabase.from('messages').insert([{
          order_id: order.id, sender_id: user.id,
          content: `การซื้อขายเริ่มต้นแล้ว — "${selectedListing.title}" ราคา ฿${selectedListing.price.toLocaleString()}`,
          metadata: { event: 'order_created', amount: selectedListing.price },
        }]);
      }
      discord.newOrder({
        orderId: order?.id ?? '', product: selectedListing.title,
        amount: selectedListing.price,
        buyer: user.email ?? user.id.slice(0, 8),
        seller: selectedListing.seller ?? 'Unknown',
      });
      notify(user.id, {
        title: t('order.placed'),
        body: `"${selectedListing.title}" ฿${selectedListing.price.toLocaleString()} — ${t('order.waiting')}`,
        type: 'success',
        link: order?.id ? `/messages?orderId=${order.id}` : '/messages',
      });
      await refreshBalance();
      setSelectedListing(null);
      navigate(`/messages${order?.id ? `?orderId=${order.id}` : ''}`);
    } catch (err: any) {
      alert(t('common.error') + ': ' + err.message);
    } finally {
      setIsPurchasing(false);
    }
  };

  // ── Loading / not found ─────────────────────────────────────────────
  if (loading) {
    return (
      <div className="min-h-screen bg-brand-dark flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-brand-primary" />
      </div>
    );
  }

  if (!profile && products.length === 0) {
    return (
      <div className="min-h-screen bg-brand-dark flex items-center justify-center">
        <div className="text-center space-y-4">
          <p className="text-gray-400 text-lg">{t('profile.notFound')}</p>
          <Link to="/marketplace" className="text-brand-primary hover:underline">{t('profile.backToMarket')}</Link>
        </div>
      </div>
    );
  }

  const sellerId = profile?.id ?? id ?? '';
  const avatarUrl = profile?.avatar_url || `https://api.dicebear.com/7.x/avataaars/svg?seed=${sellerId}`;
  const displayName = profile?.display_name || profile?.username || 'Unknown Seller';
  const isOwnProfile = user?.id === sellerId;

  return (
    <div className="min-h-screen bg-brand-dark pt-16">

      {/* ── Hero Banner ──────────────────────────────────────────────── */}
      <div className="relative h-52 overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-brand-primary/20 via-brand-secondary/10 to-purple-600/10" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_70%_80%_at_10%_50%,rgba(0,255,136,0.12),transparent)]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_50%_70%_at_90%_30%,rgba(0,212,255,0.10),transparent)]" />
        <div className="absolute inset-0 opacity-[0.035]" style={{ backgroundImage: 'linear-gradient(white 1px,transparent 1px),linear-gradient(90deg,white 1px,transparent 1px)', backgroundSize: '40px 40px' }} />
        <div className="absolute bottom-0 left-0 right-0 h-32 bg-gradient-to-t from-brand-dark to-transparent" />
      </div>

      {/* ── Profile header ───────────────────────────────────────────── */}
      <div className="max-w-5xl mx-auto px-4">
        <div className="relative -mt-20 flex flex-col sm:flex-row items-start sm:items-end gap-5 pb-6">

          {/* Avatar */}
          <div className="relative shrink-0">
            <div className="w-28 h-28 rounded-3xl overflow-hidden bg-brand-surface border-4 border-brand-dark shadow-2xl">
              <img src={avatarUrl} alt={displayName} className="w-full h-full object-cover" />
            </div>
            {isVerified && (
              <div className="absolute -bottom-1.5 -right-1.5 w-8 h-8 bg-green-500 rounded-full flex items-center justify-center border-2 border-brand-dark shadow-lg">
                <ShieldCheck className="w-4 h-4 text-white" />
              </div>
            )}
          </div>

          {/* Name & meta */}
          <div className="flex-1 min-w-0 pb-1">
            <div className="flex flex-wrap items-center gap-2.5 mb-1">
              <h1 className="text-2xl font-display font-black">{displayName}</h1>
              {isVerified && (
                <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-green-500/10 border border-green-500/20 text-green-400 uppercase tracking-wider">✓ Verified Seller</span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-3 text-sm text-gray-500">
              <span>@{profile?.username || sellerId.slice(0, 8)}</span>
              {profile?.created_at && (
                <span className="flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5" />
                  {t('profile.memberSince')} {fmtDate(profile.created_at, lang)}
                </span>
              )}
            </div>
          </div>

          {/* Action button */}
          <div className="pb-1 shrink-0">
            {isOwnProfile ? (
              <Link to="/profile"
                className="flex items-center gap-2 px-5 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm font-bold hover:bg-white/10 transition-colors">
                {t('profile.editProfile')}
              </Link>
            ) : (
              <Link to="/messages"
                className="flex items-center gap-2 px-6 py-2.5 bg-brand-primary text-brand-dark rounded-xl text-sm font-bold hover:scale-105 transition-transform shadow-[0_0_20px_rgba(0,255,136,0.2)]">
                <MessageSquare className="w-4 h-4" /> {t('profile.sendMessage')}
              </Link>
            )}
          </div>
        </div>

        {/* ── Stats Cards ───────────────────────────────────────────── */}
        <div className="grid grid-cols-3 gap-3 mb-6">
          {[
            { label: t('profile.totalProducts'), value: stats.totalProducts, icon: Package, color: 'text-brand-primary', bg: 'bg-brand-primary/10', border: 'border-brand-primary/10' },
            { label: t('profile.completedSales'), value: stats.totalSales, icon: Award, color: 'text-yellow-400', bg: 'bg-yellow-400/10', border: 'border-yellow-400/10' },
            {
              label: t('profile.avgRating'),
              value: stats.avgRating > 0
                ? <span className="flex items-center gap-1.5">{stats.avgRating}<Star className="w-4 h-4 text-yellow-400 fill-yellow-400" /></span>
                : '—',
              icon: Star, color: 'text-white', bg: 'bg-white/5', border: 'border-white/5',
            },
          ].map((s, i) => (
            <motion.div key={i}
              initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.07 }}
              className={cn('flex flex-col sm:flex-row sm:items-center gap-3 p-4 rounded-2xl border bg-brand-surface/60', s.border)}
            >
              <div className={cn('w-9 h-9 rounded-xl flex items-center justify-center shrink-0', s.bg)}>
                <s.icon className={cn('w-4 h-4', s.color)} />
              </div>
              <div>
                <p className="text-xl font-display font-black leading-none">{s.value}</p>
                <p className="text-[11px] text-gray-500 mt-0.5">{s.label}</p>
              </div>
            </motion.div>
          ))}
        </div>

        {/* ── Tabs ──────────────────────────────────────────────────── */}
        <div className="flex gap-1 mb-8 bg-brand-surface/40 p-1 rounded-2xl border border-white/5">
          {(['products', 'reviews'] as const).map(tab => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={cn(
                'flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold transition-all',
                activeTab === tab
                  ? 'bg-brand-primary text-brand-dark shadow-[0_0_16px_rgba(0,255,136,0.2)]'
                  : 'text-gray-400 hover:text-white hover:bg-white/5'
              )}
            >
              {tab === 'products'
                ? <><Package className="w-4 h-4" />{t('profile.tabProducts')} <span className={cn('text-[10px] px-1.5 py-0.5 rounded-full font-bold', activeTab === tab ? 'bg-brand-dark/20 text-brand-dark' : 'bg-white/10 text-gray-400')}>{products.length}</span></>
                : <><Star className="w-4 h-4" />{t('profile.tabReviews')} <span className={cn('text-[10px] px-1.5 py-0.5 rounded-full font-bold', activeTab === tab ? 'bg-brand-dark/20 text-brand-dark' : 'bg-white/10 text-gray-400')}>{reviews.length}</span></>}
            </button>
          ))}
        </div>

        {/* ── Products tab ──────────────────────────────────────────── */}
        {activeTab === 'products' && (
          <div className="pb-16">
            {products.length === 0 ? (
              <div className="py-20 text-center space-y-3 opacity-40">
                <Package className="w-12 h-12 mx-auto" />
                <p className="text-gray-400">{t('profile.noProducts')}</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                {products.map(listing => (
                  <motion.div
                    key={listing.id}
                    whileHover={{ y: -6 }}
                    className="group bg-brand-surface border border-white/5 rounded-2xl overflow-hidden hover:border-brand-primary/30 transition-all"
                  >
                    <div className="relative aspect-[4/3] overflow-hidden">
                      <img
                        src={listing.image}
                        alt={listing.title}
                        className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                        referrerPolicy="no-referrer"
                      />
                      <div className="absolute top-3 left-3 px-2 py-1 bg-black/60 backdrop-blur-md rounded-lg text-[10px] font-bold uppercase tracking-wider">
                        {listing.game}
                      </div>
                      <div className="absolute top-3 right-3 p-2 bg-brand-primary text-brand-dark rounded-lg shadow-lg">
                        <ShoppingCart className="w-4 h-4" />
                      </div>
                    </div>
                    <div className="p-4 space-y-3">
                      <div>
                        <div className="text-[10px] text-brand-primary font-bold uppercase tracking-widest">{listing.category}</div>
                        <h3 className="text-sm font-bold leading-tight line-clamp-2 group-hover:text-brand-primary transition-colors mt-0.5">
                          {listing.title}
                        </h3>
                      </div>
                      <div className="flex items-center justify-between pt-2 border-t border-white/5">
                        <div className="text-xl font-display font-black">฿{listing.price.toLocaleString()}</div>
                        <button
                          onClick={() => setSelectedListing(listing)}
                          className="flex items-center gap-1 text-xs font-bold text-brand-primary group-hover:gap-2 transition-all"
                        >
                          {t('profile.buyNow')} <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── Reviews tab ───────────────────────────────────────────── */}
        {activeTab === 'reviews' && (
          <div className="pb-16 space-y-4">
            {reviews.length === 0 ? (
              <div className="py-20 text-center space-y-3 opacity-40">
                <Star className="w-12 h-12 mx-auto" />
                <p className="text-gray-400">{t('profile.noReviews')}</p>
              </div>
            ) : (
              <>
                {/* Summary */}
                <div className="p-6 bg-brand-surface border border-white/5 rounded-2xl flex items-center gap-6 mb-6">
                  <div className="text-center">
                    <p className="text-5xl font-display font-black">{stats.avgRating}</p>
                    <Stars rating={Math.round(stats.avgRating)} />
                    <p className="text-xs text-gray-500 mt-1">{reviews.length} รีวิว</p>
                  </div>
                  <div className="flex-1 space-y-1.5">
                    {[5, 4, 3, 2, 1].map(star => {
                      const count = reviews.filter(r => r.rating === star).length;
                      const pct = reviews.length > 0 ? (count / reviews.length) * 100 : 0;
                      return (
                        <div key={star} className="flex items-center gap-2 text-xs">
                          <span className="text-gray-500 w-4">{star}</span>
                          <Star className="w-3 h-3 text-yellow-400 fill-yellow-400 shrink-0" />
                          <div className="flex-1 h-1.5 bg-white/5 rounded-full overflow-hidden">
                            <div className="h-full bg-yellow-400 rounded-full" style={{ width: `${pct}%` }} />
                          </div>
                          <span className="text-gray-500 w-6 text-right">{count}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {reviews.map(review => (
                  <div key={review.id} className="p-5 bg-brand-surface border border-white/5 rounded-2xl space-y-3 hover:border-white/10 transition-colors">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl overflow-hidden bg-white/5 border border-white/10 shrink-0">
                          <img
                            src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${review.buyerId}`}
                            alt={review.buyerName}
                            className="w-full h-full"
                          />
                        </div>
                        <div>
                          <p className="text-sm font-bold">{review.buyerName}</p>
                          <p className="text-[10px] text-gray-500">{fmtDate(review.date, lang)}</p>
                        </div>
                      </div>
                      <Stars rating={review.rating} />
                    </div>
                    <div className="px-3 py-2 bg-white/3 border border-white/5 rounded-xl">
                      <p className="text-xs text-gray-400">
                        <span className="text-gray-300 font-medium">{t('profile.boughtItem')}</span> {review.product}
                      </p>
                      <p className="text-[10px] text-gray-600 mt-0.5">฿{review.amount.toLocaleString()}</p>
                    </div>
                    {review.comment && (
                      <p className="text-sm text-gray-300 leading-relaxed">{review.comment}</p>
                    )}
                  </div>
                ))}
              </>
            )}
          </div>
        )}
      </div>

      {/* ── Purchase modal ────────────────────────────────────────────── */}
      <AnimatePresence>
        {selectedListing && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedListing(null)}
              className="absolute inset-0 bg-brand-dark/80 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative w-full max-w-lg bg-brand-surface border border-white/10 rounded-[32px] p-8 shadow-2xl space-y-8"
            >
              <button
                onClick={() => setSelectedListing(null)}
                className="absolute top-6 right-6 p-2 hover:bg-white/5 rounded-xl transition-colors"
              >
                <X className="w-5 h-5 text-gray-500" />
              </button>

              <div className="space-y-2">
                <div className="flex items-center gap-2 text-brand-primary">
                  <ShieldCheck className="w-5 h-5" />
                  <span className="text-xs font-bold uppercase tracking-widest">{t('market.escrow')}</span>
                </div>
                <h2 className="text-3xl font-display font-black">{t('market.confirmTitle')}</h2>
              </div>

              <div className="p-6 bg-brand-dark/50 rounded-2xl border border-white/5 flex items-center gap-4">
                <img
                  src={selectedListing.image}
                  alt=""
                  className="w-20 h-20 rounded-xl object-cover border border-white/10"
                  referrerPolicy="no-referrer"
                />
                <div>
                  <h3 className="font-bold text-lg leading-tight">{selectedListing.title}</h3>
                  <p className="text-sm text-gray-500">{selectedListing.game}</p>
                  <div className="text-2xl font-display font-black text-brand-primary mt-1">
                    ฿{selectedListing.price.toLocaleString()}
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-3 p-4 bg-brand-primary/5 border border-brand-primary/20 rounded-2xl">
                <AlertCircle className="w-5 h-5 text-brand-primary shrink-0 mt-0.5" />
                <p className="text-xs text-gray-400 leading-relaxed">
                  {t('profile.escrowNote')}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <button
                  onClick={() => setSelectedListing(null)}
                  className="py-4 bg-white/5 border border-white/10 rounded-2xl font-bold hover:bg-white/10 transition-all"
                >
                  {t('market.cancel')}
                </button>
                <button
                  onClick={handleConfirmPurchase}
                  disabled={isPurchasing}
                  className="py-4 bg-brand-primary text-brand-dark font-display font-black text-lg rounded-2xl hover:scale-[1.02] active:scale-[0.98] transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  {isPurchasing ? <><Loader2 className="w-5 h-5 animate-spin" /> {t('profile.buying')}</> : t('profile.confirmBuy')}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
