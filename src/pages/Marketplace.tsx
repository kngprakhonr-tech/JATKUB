import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Search, Filter, ShoppingCart, Star, ChevronRight, X, ShieldCheck, AlertCircle } from 'lucide-react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { Listing, DB_CATEGORY_MAP } from '../types';
import { CATEGORIES } from '../constants';
import { cn } from '../lib/utils';
import { useBalance } from '../context/BalanceContext';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabaseClient';
import { useLanguage } from '../context/LanguageContext';
import { calculateFee, FEE_TIERS } from '../lib/fee';

interface ListingCardProps {
  listing: Listing;
  onBuy: (listing: Listing) => void;
  buyNowLabel: string;
  key?: string;
}

const ListingCard = ({ listing, onBuy, buyNowLabel }: ListingCardProps) => {
  return (
    <motion.div
      whileHover={{ y: -8 }}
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

      <div className="p-5 space-y-4">
        <div className="space-y-1">
          <div className="text-xs text-brand-primary font-bold uppercase tracking-widest">{listing.category}</div>
          <h3 className="text-lg font-display font-bold leading-tight line-clamp-2 group-hover:text-brand-primary transition-colors">
            {listing.title}
          </h3>
        </div>

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 bg-white/10 rounded-full overflow-hidden">
              {listing.seller_id && (
                <img src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${listing.seller_id}`} alt="" className="w-full h-full" />
              )}
            </div>
            {listing.seller_id ? (
              <Link
                to={`/user/${listing.seller_id}`}
                onClick={e => e.stopPropagation()}
                className="text-sm text-gray-400 hover:text-brand-primary transition-colors"
              >
                {listing.seller}
              </Link>
            ) : (
              <span className="text-sm text-gray-400">{listing.seller}</span>
            )}
          </div>
          <div className="flex items-center gap-1 text-yellow-500">
            <Star className="w-3 h-3 fill-current" />
            <span className="text-xs font-bold">{listing.rating}</span>
          </div>
        </div>

        <div className="pt-4 border-t border-white/5 flex items-center justify-between">
          <div className="text-2xl font-display font-black">฿{listing.price.toLocaleString()}</div>
          <button
            onClick={() => onBuy(listing)}
            className="flex items-center gap-1 text-sm font-bold text-brand-primary group-hover:gap-2 transition-all"
          >
            {buyNowLabel} <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </motion.div>
  );
};

export default function MarketplacePage() {
  const { t } = useLanguage();
  const [listings, setListings] = useState<Listing[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchParams] = useSearchParams();
  const VALID_CATS = ['All', 'Accounts', 'Items', 'Boosting', 'Currency'];
  const [activeCategory, setActiveCategory] = useState(() => {
    const cat = searchParams.get('category');
    return cat && VALID_CATS.includes(cat) ? cat : 'All';
  });

  useEffect(() => {
    const cat = searchParams.get('category');
    setActiveCategory(cat && VALID_CATS.includes(cat) ? cat : 'All');
  }, [searchParams]);
  const [selectedListing, setSelectedListing] = useState<Listing | null>(null);
  const [showFilter, setShowFilter] = useState(false);
  const [priceMin, setPriceMin] = useState('');
  const [priceMax, setPriceMax] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    const fetchProducts = async () => {
      const { data, error } = await supabase.from('products').select('*');
      if (error) { console.error('Error fetching products:', error); return; }
      if (!data) return;

      const sellerIds = [...new Set(data.map((p: any) => p.seller_id).filter(Boolean))];
      let sellerMap: Record<string, string> = {};
      if (sellerIds.length > 0) {
        const { data: profiles } = await supabase
          .from('profiles')
          .select('id, username, display_name')
          .in('id', sellerIds);
        if (profiles) {
          sellerMap = Object.fromEntries(
            profiles.map((p: any) => [p.id, p.display_name || p.username])
          );
        }
      }

      const mappedListings: Listing[] = data.map((product: any) => ({
        id: product.id,
        title: product.name || product.title,
        game: product.game_name || product.game || 'Unknown Game',
        price: Number(product.price),
        seller: sellerMap[product.seller_id] || product.seller_username || product.seller || 'Unknown Seller',
        seller_id: product.seller_id,
        rating: Number(product.avg_rating) || 0,
        image: product.image_url || (product.images?.[0]) || 'https://picsum.photos/seed/product/400/300',
        category: DB_CATEGORY_MAP[String(product.category).toLowerCase()] || 'Item',
        description: product.description,
        status: product.status === 'available' || product.status === 'active' ? 'Available' : 'Sold',
      }));
      setListings(mappedListings);
    };

    fetchProducts();
  }, []);

  const filteredListings = listings.filter(listing => {
    const categoryMap: Record<string, string[]> = {
      'All':      [],
      'Accounts': ['Account'],
      'Items':    ['Item'],
      'Boosting': ['Service', 'Boosting'],
      'Currency': ['Currency'],
    };
    const matchesCategory = activeCategory === 'All' ||
      (categoryMap[activeCategory] ?? []).includes(listing.category);
    const matchesSearch = listing.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          listing.game.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesMin = priceMin === '' || listing.price >= Number(priceMin);
    const matchesMax = priceMax === '' || listing.price <= Number(priceMax);
    return matchesCategory && matchesSearch && matchesMin && matchesMax && listing.status !== 'Sold';
  });

  const { balance, refreshBalance } = useBalance();
  const { user } = useAuth(); // ต้อง import useAuth

  const [isPurchasing, setIsPurchasing] = useState(false);

  const handleConfirmPurchase = async () => {
    if (!selectedListing || !user) return;
    if (balance === null) {
      alert('กำลังโหลดข้อมูลกระเป๋าเงิน กรุณารอสักครู่');
      return;
    }
    if (balance < selectedListing.price) {
      alert(t('market.noBalance'));
      return;
    }

    setIsPurchasing(true);

    try {
      const fee = calculateFee(selectedListing.price);
      const sellerPayout = selectedListing.price - fee;

      // 1. สร้าง order + lock เงิน (escrow)
      const { data: order, error: orderError } = await supabase
        .from('orders')
        .insert([{
          product_id:   selectedListing.id,
          buyer_id:     user.id,
          seller_id:    selectedListing.seller_id ?? null,
          amount:       selectedListing.price,
          currency:     'THB',
          platform_fee: fee,
          seller_payout: sellerPayout,
          escrow_status: 'holding',
          status:        'paid',
          auto_release_at: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString(),
        }])
        .select()
        .single();

      if (orderError) throw orderError;

      // 2. หักเงินจาก wallet (lock ไว้ใน escrow)
      const { error: walletError } = await supabase
        .from('wallets')
        .update({ balance: balance - selectedListing.price })
        .eq('user_id', user.id);

      if (walletError) throw walletError;

      // 3. อัปเดตสถานะสินค้า
      await supabase.from('products').update({ status: 'sold' }).eq('id', selectedListing.id);

      // 4. บันทึก transaction
      await supabase.from('transactions').insert([{
        user_id:     user.id,
        type:        'Purchase',
        amount:      selectedListing.price,
        status:      'Completed',
        description: `ซื้อ: ${selectedListing.title}`,
      }]);

      // 5. สร้าง system message เริ่มต้น chat
      if (order?.id) {
        await supabase.from('messages').insert([{
          order_id:  order.id,
          sender_id: user.id,
          content:   `การซื้อขายเริ่มต้นแล้ว — "${selectedListing.title}" ราคา ฿${selectedListing.price.toLocaleString()}`,
          metadata:  { event: 'order_created', amount: selectedListing.price },
        }]);
      }

      await refreshBalance();
      setSelectedListing(null);
      navigate(`/messages${order?.id ? `?orderId=${order.id}` : ''}`);
    } catch (err: any) {
      console.error('Purchase error:', err);
      alert(t('common.error') + ': ' + err.message);
    } finally {
      setIsPurchasing(false);
    }
  };

  return (
    <div className="min-h-screen pt-24 pb-20 px-4">
      <div className="max-w-7xl mx-auto space-y-12">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="space-y-2">
            <h1 className="text-4xl font-display font-black">{t('market.title')}</h1>
            <p className="text-gray-400">{t('market.sub')}</p>
          </div>
          <div className="relative w-full md:w-96">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
            <input
              type="text"
              placeholder={t('market.search')}
              className="w-full bg-white/5 border border-white/10 rounded-xl py-3 pl-12 pr-4 focus:outline-none focus:ring-2 focus:ring-brand-primary/50 transition-all"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        {/* Categories + Filter button row */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-3 overflow-x-auto pb-1 no-scrollbar flex-1">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.name}
                onClick={() => setActiveCategory(cat.name)}
                className={cn(
                  "flex items-center gap-2 px-5 py-2.5 rounded-xl border transition-all whitespace-nowrap font-medium text-sm shrink-0",
                  activeCategory === cat.name
                    ? "bg-brand-primary border-brand-primary text-brand-dark shadow-[0_0_20px_rgba(0,255,136,0.3)]"
                    : "bg-white/5 border-white/10 text-gray-400 hover:border-white/20"
                )}
              >
                <cat.icon className="w-4 h-4" />
                {t(`cat.${cat.name}`)}
              </button>
            ))}
          </div>
          <button
            onClick={() => setShowFilter(v => !v)}
            className={cn(
              'shrink-0 flex items-center gap-2 px-4 py-2.5 border rounded-xl transition-all text-sm font-medium',
              showFilter
                ? 'bg-brand-primary/10 border-brand-primary/40 text-brand-primary'
                : 'bg-white/5 border-white/10 text-gray-400 hover:bg-white/10'
            )}
          >
            <Filter className="w-4 h-4" />
            {t('market.filter')}
            {(priceMin || priceMax) && (
              <span className="w-2 h-2 rounded-full bg-brand-primary" />
            )}
          </button>
        </div>

        {/* Filter Panel — ไม่อยู่ใน overflow-x-auto */}
        <AnimatePresence>
          {showFilter && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.15 }}
              className="bg-brand-surface border border-white/10 rounded-2xl p-6 space-y-6"
            >
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold">{t('market.filter')}</h4>
                <button
                  onClick={() => { setPriceMin(''); setPriceMax(''); }}
                  className="text-xs text-gray-500 hover:text-brand-primary transition-colors"
                >
                  {t('market.clearAll')}
                </button>
              </div>

              <div className="grid sm:grid-cols-2 gap-6">
                {/* Price range */}
                <div className="space-y-3">
                  <p className="text-xs font-bold text-gray-500 uppercase tracking-widest">{t('market.priceRange')}</p>
                  <div className="flex gap-2 items-center">
                    <div className="relative flex-1">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 text-sm font-bold">฿</span>
                      <input
                        type="number"
                        placeholder={t('market.min')}
                        value={priceMin}
                        onChange={e => setPriceMin(e.target.value)}
                        className="w-full bg-brand-dark/60 border border-white/10 rounded-xl py-2.5 pl-8 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary/50 transition-all"
                      />
                    </div>
                    <span className="text-gray-600">—</span>
                    <div className="relative flex-1">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 text-sm font-bold">฿</span>
                      <input
                        type="number"
                        placeholder={t('market.max')}
                        value={priceMax}
                        onChange={e => setPriceMax(e.target.value)}
                        className="w-full bg-brand-dark/60 border border-white/10 rounded-xl py-2.5 pl-8 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary/50 transition-all"
                      />
                    </div>
                  </div>
                  <div className="flex gap-2 flex-wrap">
                    {[['< ฿500', '', '500'], ['฿500–2K', '500', '2000'], ['฿2K–10K', '2000', '10000'], ['฿10K+', '10000', '']].map(([label, min, max]) => (
                      <button
                        key={label}
                        onClick={() => { setPriceMin(min); setPriceMax(max); }}
                        className={cn(
                          'px-3 py-1 rounded-lg border text-xs font-medium transition-all',
                          priceMin === min && priceMax === max
                            ? 'bg-brand-primary/10 border-brand-primary/40 text-brand-primary'
                            : 'border-white/10 text-gray-500 hover:border-white/20'
                        )}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Item type */}
                <div className="space-y-3">
                  <p className="text-xs font-bold text-gray-500 uppercase tracking-widest">{t('market.itemType')}</p>
                  <div className="flex flex-wrap gap-2">
                    {[
                      { labelKey: 'cat.All', value: 'All' },
                      { labelKey: 'cat.Accounts', value: 'Accounts' },
                      { labelKey: 'cat.Items', value: 'Items' },
                      { labelKey: 'cat.Boosting', value: 'Boosting' },
                      { labelKey: 'cat.Currency', value: 'Currency' },
                    ].map(({ labelKey, value }) => (
                      <button
                        key={value}
                        onClick={() => setActiveCategory(value)}
                        className={cn(
                          'px-3 py-1.5 rounded-xl border text-xs font-bold transition-all',
                          activeCategory === value
                            ? 'bg-brand-primary border-brand-primary text-brand-dark'
                            : 'border-white/10 text-gray-400 hover:border-white/20 hover:text-white'
                        )}
                      >
                        {t(labelKey)}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {filteredListings.length > 0 ? (
            filteredListings.map((listing) => (
              <ListingCard
                key={listing.id}
                listing={listing}
                onBuy={(l) => setSelectedListing(l)}
                buyNowLabel={t('market.buyNow')}
              />
            ))
          ) : (
            <div className="col-span-full py-20 text-center space-y-4">
              <div className="text-gray-500 text-lg">{t('market.noResult')}</div>
              <button
                onClick={() => { setActiveCategory('All'); setSearchQuery(''); }}
                className="text-brand-primary font-bold hover:underline"
              >
                {t('market.clearFilter')}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Purchase Confirmation Modal */}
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
                  <div className="text-2xl font-display font-black text-brand-primary mt-1">฿{selectedListing.price.toLocaleString()}</div>
                </div>
              </div>

              <div className="space-y-4">
                {/* Fee breakdown */}
                {(() => {
                  const fee = calculateFee(selectedListing.price);
                  const payout = selectedListing.price - fee;
                  return (
                    <div className="bg-brand-dark/60 border border-white/8 rounded-2xl p-4 space-y-2.5 text-sm">
                      <div className="flex justify-between text-gray-400">
                        <span>ราคาสินค้า</span>
                        <span className="font-bold text-white">฿{selectedListing.price.toLocaleString()}</span>
                      </div>
                      <div className="flex justify-between text-gray-400">
                        <span className="flex items-center gap-1">
                          <ShieldCheck className="w-3.5 h-3.5 text-brand-primary" />
                          ค่าบริการ escrow
                        </span>
                        <span className="font-bold text-yellow-400">-฿{fee.toLocaleString()}</span>
                      </div>
                      <div className="border-t border-white/8 pt-2.5 flex justify-between">
                        <span className="text-gray-400">คนขายได้รับ</span>
                        <span className="font-display font-black text-brand-primary">฿{payout.toLocaleString()}</span>
                      </div>
                      <div className="pt-1 flex justify-between font-display font-black">
                        <span>คุณจ่ายทั้งหมด</span>
                        <span className="text-lg">฿{selectedListing.price.toLocaleString()}</span>
                      </div>
                    </div>
                  );
                })()}

                <div className="flex items-start gap-3 p-4 bg-brand-primary/5 border border-brand-primary/20 rounded-2xl">
                  <AlertCircle className="w-5 h-5 text-brand-primary shrink-0 mt-0.5" />
                  <p className="text-xs text-gray-400 leading-relaxed">
                    {t('market.confirmDesc')}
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
                    className="py-4 bg-brand-primary text-brand-dark font-display font-black text-lg rounded-2xl hover:scale-[1.02] active:scale-[0.98] transition-all shadow-[0_0_20px_rgba(0,255,136,0.2)] disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isPurchasing ? t('market.processing') : t('market.confirmBuy')}
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
