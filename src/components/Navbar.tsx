import { useState, useEffect, useRef } from 'react';
import { Gamepad2, User, Menu, X, MessageSquare, Wallet, Bell, LogOut, HelpCircle, CheckCheck, Trash2, Languages, LayoutDashboard, ShieldCheck } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { useBalance } from '../context/BalanceContext';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { supabase } from '../lib/supabaseClient';
import { cn } from '../lib/utils';

interface Notification {
  id: string;
  title: string;
  body: string | null;
  type: 'success' | 'info' | 'warning' | 'error';
  is_read: boolean;
  link: string | null;
  created_at: string;
}

const TYPE_COLOR: Record<string, string> = {
  success: 'bg-green-500',
  error:   'bg-red-500',
  warning: 'bg-yellow-500',
  info:    'bg-brand-primary',
};

const TYPE_BG: Record<string, string> = {
  success: 'border-green-500/20 bg-green-500/5',
  error:   'border-red-500/20 bg-red-500/5',
  warning: 'border-yellow-500/20 bg-yellow-500/5',
  info:    'border-brand-primary/20 bg-brand-primary/5',
};

function fmtTime(iso: string, t: (k: string) => string, lang: string) {
  const d = new Date(iso);
  const diff = Date.now() - d.getTime();
  if (diff < 60000)    return t('time.justNow');
  if (diff < 3600000)  return `${Math.floor(diff / 60000)} ${t('time.minAgo')}`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)} ${t('time.hrAgo')}`;
  return d.toLocaleDateString(lang === 'th' ? 'th-TH' : 'en-GB', { day: 'numeric', month: 'short' });
}

export default function Navbar() {
  const [isMenuOpen, setIsMenuOpen]         = useState(false);
  const [showNotif, setShowNotif]           = useState(false);
  const [notifications, setNotifications]   = useState<Notification[]>([]);
  const { balance }  = useBalance();
  const { user, signOut } = useAuth();
  const location  = useLocation();
  const navigate  = useNavigate();
  const bellRef   = useRef<HTMLDivElement>(null);

  const { lang, toggle: toggleLang, t } = useLanguage();
  const unread = notifications.filter(n => !n.is_read).length;
  const isAdmin = user && ['kngprakhonr@gmail.com', 'supportjatkub@gmail.com'].includes(user.email ?? '');

  // Fetch notifications
  useEffect(() => {
    if (!user) return;
    supabase
      .from('notifications')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(20)
      .then(({ data }) => { if (data) setNotifications(data as Notification[]); });

    // Realtime
    const channel = supabase
      .channel('navbar-notif')
      .on('postgres_changes', {
        event: 'INSERT', schema: 'public', table: 'notifications',
        filter: `user_id=eq.${user.id}`,
      }, payload => {
        setNotifications(prev => [payload.new as Notification, ...prev]);
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [user]);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (bellRef.current && !bellRef.current.contains(e.target as Node)) {
        setShowNotif(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const markAllRead = async () => {
    if (!user) return;
    await supabase.from('notifications').update({ is_read: true })
      .eq('user_id', user.id).eq('is_read', false);
    setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
  };

  const markRead = async (id: string) => {
    await supabase.from('notifications').update({ is_read: true }).eq('id', id);
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, is_read: true } : n));
  };

  const clearAll = async () => {
    if (!user) return;
    if (!confirm('ลบการแจ้งเตือนทั้งหมด?')) return;
    await supabase.from('notifications').delete().eq('user_id', user.id);
    setNotifications([]);
  };

  const handleNotifClick = (n: Notification) => {
    markRead(n.id);
    setShowNotif(false);
    if (n.link) navigate(n.link);
  };

  if (location.pathname === '/login') return null;

  const handleSignOut = async () => {
    await signOut();
    navigate('/login');
  };

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 glass border-b border-white/5">
      <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2 group">
          <div className="w-10 h-10 bg-brand-primary rounded-lg flex items-center justify-center group-hover:scale-110 transition-transform">
            <Gamepad2 className="text-brand-dark w-6 h-6" />
          </div>
          <span className="text-xl font-display font-black tracking-tighter">JATKUBX</span>
        </Link>

        {/* Desktop Nav */}
        <div className="hidden md:flex items-center gap-8 text-sm font-medium text-gray-400">
          <Link to="/marketplace"   className="hover:text-brand-primary transition-colors">{t('nav.marketplace')}</Link>
          <Link to="/sell"          className="hover:text-brand-primary transition-colors">{t('nav.sell')}</Link>
          <Link to="/messages"      className="hover:text-brand-primary transition-colors">{t('nav.messages')}</Link>
          <Link to="/wallet"        className="hover:text-brand-primary transition-colors">{t('nav.wallet')}</Link>
          <Link to="/support"       className="hover:text-brand-primary transition-colors flex items-center gap-1">
            <HelpCircle className="w-3.5 h-3.5" /> {t('nav.support')}
          </Link>
        </div>

        <div className="flex items-center gap-4">
          <Link to="/wallet" className="hidden sm:flex items-center gap-2 px-3 py-1.5 bg-white/5 border border-white/10 rounded-xl hover:bg-white/10 transition-all group">
            <Wallet className="w-4 h-4 text-brand-primary" />
            <span className="text-sm font-display font-black">฿{(balance || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
          </Link>

          {/* Bell + Notification Dropdown */}
          <div ref={bellRef} className="relative">
            <button
              onClick={() => setShowNotif(v => !v)}
              className="p-2 hover:bg-white/5 rounded-full transition-colors relative text-gray-400"
            >
              <Bell className="w-5 h-5" />
              {unread > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-red-500 text-white text-[9px] font-black rounded-full flex items-center justify-center">
                  {unread > 9 ? '9+' : unread}
                </span>
              )}
            </button>

            <AnimatePresence>
              {showNotif && (
                <motion.div
                  initial={{ opacity: 0, y: -8, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -8, scale: 0.95 }}
                  transition={{ duration: 0.15 }}
                  className="absolute right-0 top-12 w-[calc(100vw-2rem)] sm:w-80 max-w-sm bg-brand-surface border border-white/10 rounded-2xl shadow-2xl overflow-hidden z-50"
                >
                  {/* Header */}
                  <div className="flex items-center justify-between px-4 py-3 border-b border-white/5">
                    <h3 className="font-bold text-sm">{t('nav.notifications')}</h3>
                    <div className="flex items-center gap-2">
                      {unread > 0 && (
                        <button onClick={markAllRead} className="text-[10px] text-brand-primary hover:underline flex items-center gap-1">
                          <CheckCheck className="w-3 h-3" /> {t('nav.readAll')}
                        </button>
                      )}
                      {notifications.length > 0 && (
                        <button onClick={clearAll} className="text-[10px] text-gray-500 hover:text-red-400 transition-colors">
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* List */}
                  <div className="max-h-96 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <div className="py-10 text-center space-y-2 opacity-40">
                        <Bell className="w-8 h-8 mx-auto" />
                        <p className="text-xs text-gray-400">{t('nav.noNotif')}</p>
                      </div>
                    ) : (
                      notifications.map(n => (
                        <button
                          key={n.id}
                          onClick={() => handleNotifClick(n)}
                          className={cn(
                            'w-full flex items-start gap-3 px-4 py-3 text-left border-b border-white/5 hover:bg-white/5 transition-colors',
                            !n.is_read && 'bg-white/3'
                          )}
                        >
                          <div className={cn('w-2 h-2 rounded-full mt-1.5 shrink-0', TYPE_COLOR[n.type] || TYPE_COLOR.info)} />
                          <div className={cn('flex-1 min-w-0 p-2 rounded-xl border', TYPE_BG[n.type] || TYPE_BG.info)}>
                            <p className="text-xs font-bold leading-snug">{n.title}</p>
                            {n.body && <p className="text-[11px] text-gray-400 mt-0.5 leading-relaxed">{n.body}</p>}
                            <p className="text-[10px] text-gray-600 mt-1">{fmtTime(n.created_at, t, lang)}</p>
                          </div>
                          {!n.is_read && <div className="w-1.5 h-1.5 rounded-full bg-brand-primary mt-2 shrink-0" />}
                        </button>
                      ))
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <Link to="/messages" className="p-2 hover:bg-white/5 rounded-full transition-colors relative text-gray-400">
            <MessageSquare className="w-5 h-5" />
          </Link>

          {user ? (
            <div className="flex items-center gap-1">
              <Link to="/seller-hub"
                className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 bg-brand-primary/10 border border-brand-primary/20 rounded-xl hover:bg-brand-primary/20 transition-all text-xs font-bold text-brand-primary"
                title="Seller Hub"
              >
                <LayoutDashboard className="w-3.5 h-3.5" />
                {t('sidebar.dashboard')}
              </Link>
              {isAdmin && (
                <Link to="/admin"
                  className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 bg-red-500/10 border border-red-500/20 rounded-xl hover:bg-red-500/20 transition-all text-xs font-bold text-red-400"
                  title="Admin Panel"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Admin
                </Link>
              )}
              <Link to="/profile" className="p-1 hover:bg-white/5 rounded-full transition-colors border border-transparent hover:border-white/10">
                <div className="w-8 h-8 bg-brand-surface rounded-full flex items-center justify-center overflow-hidden border border-white/10">
                  <img src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${user.id}`} alt="Avatar" />
                </div>
              </Link>
              <button onClick={handleSignOut} className="p-1.5 hover:bg-white/5 rounded-full transition-colors group" title={t('nav.logout')}>
                <LogOut className="w-4 h-4 text-gray-400 group-hover:text-red-500" />
              </button>
            </div>
          ) : (
            <Link to="/login" className="flex items-center gap-2 p-1 pr-3 hover:bg-white/5 rounded-full transition-colors group border border-transparent hover:border-white/10">
              <div className="w-8 h-8 bg-brand-surface rounded-full flex items-center justify-center overflow-hidden border border-white/10">
                <User className="w-4 h-4 text-gray-400" />
              </div>
            </Link>
          )}

          <button
            onClick={toggleLang}
            className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 bg-white/5 border border-white/10 rounded-xl hover:bg-white/10 transition-all text-xs font-bold text-gray-400"
            title="Switch language"
          >
            <Languages className="w-3.5 h-3.5" />
            {lang === 'th' ? 'TH' : 'EN'}
          </button>

          <button className="md:hidden p-2 hover:bg-white/5 rounded-lg transition-colors" onClick={() => setIsMenuOpen(!isMenuOpen)}>
            {isMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {/* Mobile Menu */}
      <AnimatePresence>
        {isMenuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="md:hidden absolute top-16 left-0 right-0 bg-brand-surface border-b border-white/10 p-4 flex flex-col gap-4"
          >
            <Link to="/marketplace"  onClick={() => setIsMenuOpen(false)} className="text-lg font-medium">{t('nav.marketplace')}</Link>
            <Link to="/sell"         onClick={() => setIsMenuOpen(false)} className="text-lg font-medium">{t('nav.sell')}</Link>
            <Link to="/seller-hub"   onClick={() => setIsMenuOpen(false)} className="text-lg font-medium">Seller Hub</Link>
            <Link to="/messages"     onClick={() => setIsMenuOpen(false)} className="text-lg font-medium">{t('nav.messages')}</Link>
            <Link to="/wallet"       onClick={() => setIsMenuOpen(false)} className="text-lg font-medium">{t('nav.wallet')}</Link>
            <Link to="/support"      onClick={() => setIsMenuOpen(false)} className="text-lg font-medium">{t('nav.support')}</Link>
            <button onClick={toggleLang} className="flex items-center gap-2 text-lg font-medium text-gray-400">
              <Languages className="w-5 h-5" /> {lang === 'th' ? 'ภาษาไทย → English' : 'English → ภาษาไทย'}
            </button>
            <hr className="border-white/5" />
            {user ? (
              <button onClick={handleSignOut} className="w-full py-3 bg-red-500/10 text-red-500 font-bold rounded-xl">{t('nav.logout')}</button>
            ) : (
              <Link to="/login" onClick={() => setIsMenuOpen(false)} className="w-full py-3 bg-brand-primary text-brand-dark font-bold rounded-xl text-center">{t('nav.login')}</Link>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  );
}


