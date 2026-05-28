import { useState, useEffect } from 'react';
import {
  ArrowLeft, Search, Plus, Eye, MoreVertical, ShieldCheck,
  LayoutDashboard, Package, BarChart3, Wallet, Settings,
  HelpCircle, AlertCircle, Loader2
} from 'lucide-react';
import { motion } from 'motion/react';
import { Link, useNavigate } from 'react-router-dom';
import { cn } from '../lib/utils';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { supabase } from '../lib/supabaseClient';

export default function InventoryPage() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [listings, setListings] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'active' | 'sold'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (!user) return;
    const fetchListings = async () => {
      const { data, error } = await supabase
        .from('products')
        .select('*, orders(id)')
        .eq('seller_id', user.id)
        .order('created_at', { ascending: false });

      if (!error && data) setListings(data);
      setIsLoading(false);
    };
    fetchListings();
  }, [user]);

  const filteredItems = listings.filter(item => {
    const status = (item.status || '').toLowerCase();
    const matchesFilter = filter === 'all' || status === filter;
    const title = (item.name || item.title || '').toLowerCase();
    return matchesFilter && title.includes(searchQuery.toLowerCase());
  });

  const getStatusLabel = (status: string) => {
    if (status === 'active') return t('inv.statusActive');
    if (status === 'sold')   return t('inv.statusSold');
    return t('inv.statusEscrow');
  };

  return (
    <div className="flex min-h-screen pt-16 bg-brand-dark">
      {/* Sidebar */}
      <div className="w-64 border-r border-white/5 bg-brand-surface/50 hidden lg:flex flex-col p-6 space-y-8">
        <Link to="/" className="flex items-center gap-3 px-2 group">
          <div className="w-10 h-10 bg-brand-primary/20 rounded-xl flex items-center justify-center group-hover:bg-brand-primary/30 transition-colors">
            <ShieldCheck className="text-brand-primary w-6 h-6" />
          </div>
          <div>
            <h3 className="font-bold text-sm">JATKUBX</h3>
            <p className="text-[10px] text-gray-500 font-bold uppercase tracking-widest">Seller Hub</p>
          </div>
        </Link>

        <nav className="space-y-2">
          <NavItem icon={LayoutDashboard} label={t('sidebar.dashboard')} to="/seller-hub" />
          <NavItem icon={Package}         label={t('sidebar.inventory')} to="/inventory" active />
          <NavItem icon={BarChart3}       label={t('sidebar.history')}   to="/sales-history" />
          <NavItem icon={Wallet}          label={t('sidebar.payouts')}   to="/wallet" />
          <div className="pt-4 mt-4 border-t border-white/5">
            <Link to="/" className="w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all font-medium text-sm text-gray-400 hover:bg-white/5 hover:text-white">
              <ArrowLeft className="w-5 h-5" />
              {t('sidebar.exitHub')}
            </Link>
          </div>
        </nav>

        <div className="pt-4">
          <Link to="/sell" className="w-full py-3 bg-brand-secondary text-white font-bold rounded-xl hover:scale-[1.02] transition-transform flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(0,212,255,0.2)]">
            <Plus className="w-4 h-4" />
            {t('inv.listAsset')}
          </Link>
        </div>

        <div className="mt-auto space-y-2">
          <NavItem icon={Settings}  label={t('sidebar.settings')} to="/profile" />
          <NavItem icon={HelpCircle} label={t('sidebar.support')} to="/support" />
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 p-8 overflow-y-auto">
        <div className="max-w-7xl mx-auto space-y-8">

          {/* Header */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <Link to="/seller-hub" className="p-2 hover:bg-white/5 rounded-xl text-gray-400 transition-colors">
                <ArrowLeft className="w-5 h-5" />
              </Link>
              <div>
                <h1 className="text-2xl font-display font-black">{t('inv.title')}</h1>
                <p className="text-sm text-gray-500">{t('inv.sub')}</p>
              </div>
            </div>
            <Link to="/sell" className="flex items-center gap-2 px-6 py-3 bg-brand-primary text-brand-dark font-display font-black rounded-2xl hover:scale-105 transition-transform shadow-[0_0_20px_rgba(0,255,136,0.2)]">
              <Plus className="w-5 h-5" />
              {t('inv.listNew')}
            </Link>
          </div>

          {/* Filters & Tabs */}
          <div className="flex flex-col md:flex-row gap-4 items-center justify-between">
            <div className="flex bg-white/5 rounded-2xl p-1">
              {(['all', 'active', 'sold'] as const).map(f => (
                <button
                  key={f}
                  onClick={() => setFilter(f)}
                  className={cn('px-6 py-2 text-sm font-bold rounded-xl transition-all',
                    filter === f ? 'bg-brand-primary/20 text-brand-primary' : 'text-gray-500 hover:text-gray-300')}
                >
                  {f === 'all' ? t('inv.allItems') : f === 'active' ? t('inv.filterActive') : t('inv.filterSold')}
                </button>
              ))}
            </div>
            <div className="relative w-full md:w-64">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
              <input
                type="text"
                placeholder={t('inv.search')}
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full bg-brand-surface border border-white/10 rounded-2xl py-3 pl-12 pr-4 text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary/50 transition-all"
              />
            </div>
          </div>

          {/* Inventory Grid */}
          {isLoading ? (
            <div className="flex justify-center py-20">
              <Loader2 className="w-8 h-8 animate-spin text-brand-primary" />
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="py-20 text-center space-y-4">
              <Package className="w-12 h-12 text-gray-600 mx-auto" />
              <p className="text-gray-500">{t('dash.noListings')}</p>
              <Link to="/sell" className="inline-block px-6 py-3 bg-brand-primary text-brand-dark font-bold rounded-xl hover:scale-105 transition-transform">
                {t('dash.firstListing')}
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
              {filteredItems.map((item) => {
                const statusLabel = getStatusLabel(item.status || '');
                const image = item.image_url || item.images?.[0] || `https://picsum.photos/seed/${item.id}/400/300`;
                const title = item.name || item.title || 'Untitled';
                const game = item.game_name || item.game || '-';

                return (
                  <motion.div
                    key={item.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="bg-brand-surface border border-white/5 rounded-[32px] overflow-hidden group hover:border-brand-primary/30 transition-all"
                  >
                    <div className="relative aspect-video overflow-hidden">
                      <img src={image} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" alt="" />
                      <div className="absolute top-4 right-4">
                        <div className={cn(
                          'px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider backdrop-blur-md border',
                          statusLabel === t('inv.statusActive') ? 'bg-brand-primary/20 border-brand-primary/30 text-brand-primary' :
                          statusLabel === t('inv.statusSold') ? 'bg-brand-secondary/20 border-brand-secondary/30 text-brand-secondary' :
                          'bg-purple-500/20 border-purple-500/30 text-purple-400'
                        )}>
                          {statusLabel}
                        </div>
                      </div>
                    </div>
                    <div className="p-6 space-y-4">
                      <div className="flex justify-between items-start">
                        <div>
                          <h3 className="font-bold text-lg">{title}</h3>
                          <p className="text-xs text-gray-500 uppercase tracking-widest font-bold">{game}</p>
                        </div>
                        <button
                          onClick={() => navigate(`/sell?edit=${item.id}`)}
                          className="p-2 hover:bg-white/5 rounded-xl transition-colors"
                          title={t('inv.editTitle')}
                        >
                          <MoreVertical className="w-4 h-4 text-gray-500" />
                        </button>
                      </div>

                      <div className="flex items-center justify-between pt-2">
                        <div>
                          <p className="text-[10px] text-gray-500 uppercase font-bold">{t('inv.price')}</p>
                          <p className="text-2xl font-display font-black text-brand-primary">฿{Number(item.price).toFixed(2)}</p>
                        </div>
                        <div className="text-right">
                          <p className="text-[10px] text-gray-500 uppercase font-bold">{t('inv.category')}</p>
                          <div className="flex items-center gap-1.5 text-gray-300 font-bold text-sm">
                            <Eye className="w-4 h-4" />
                            <span>{item.category || 'Item'}</span>
                          </div>
                        </div>
                      </div>

                      <div className="pt-4 flex gap-3">
                        {statusLabel === 'Active' ? (
                          <>
                            <Link to={`/sell?edit=${item.id}`} className="flex-1 py-3 bg-brand-primary text-brand-dark font-bold rounded-xl hover:scale-105 transition-transform text-center text-sm">
                                {t('inv.editRelist')}
                            </Link>
                            <button className="px-4 py-3 bg-white/5 border border-white/10 rounded-xl hover:bg-white/10 transition-colors">
                              <AlertCircle className="w-5 h-5 text-gray-400" />
                            </button>
                          </>
                        ) : (
                          <Link
                            to={item.orders?.[0]?.id ? `/messages?orderId=${item.orders[0].id}` : '/messages'}
                            className="w-full py-3 bg-white/5 border border-white/10 rounded-xl text-sm font-bold hover:bg-white/10 transition-colors flex items-center justify-center gap-2"
                          >
                            {t('inv.viewOrder')}
                            <ArrowLeft className="w-4 h-4 rotate-180" />
                          </Link>
                        )}
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function NavItem({ icon: Icon, label, to = '#', active = false }: { icon: any; label: string; to?: string; active?: boolean }) {
  return (
    <Link to={to} className={cn(
      'w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all font-medium text-sm',
      active ? 'bg-brand-primary/10 text-brand-primary border border-brand-primary/20' : 'text-gray-400 hover:bg-white/5'
    )}>
      <Icon className="w-5 h-5" />
      {label}
    </Link>
  );
}

