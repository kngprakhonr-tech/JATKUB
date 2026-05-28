import { Home, Store, MessageSquare, Wallet, User } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { cn } from '../lib/utils';
import { useLanguage } from '../context/LanguageContext';

const ITEMS = [
  { to: '/',            icon: Home,          labelKey: 'nav.home' },
  { to: '/marketplace', icon: Store,         labelKey: 'nav.marketplace' },
  { to: '/messages',    icon: MessageSquare, labelKey: 'nav.messages' },
  { to: '/wallet',      icon: Wallet,        labelKey: 'nav.wallet' },
  { to: '/profile',     icon: User,          labelKey: 'nav.profile' },
];

export default function BottomNav() {
  const { pathname } = useLocation();
  const { t } = useLanguage();

  // ซ่อนใน login และ /wallet (wallet มี bottom tabs ของตัวเอง)
  if (pathname === '/login' || pathname === '/wallet') return null;

  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-brand-surface border-t border-white/10 flex safe-area-bottom">
      {ITEMS.map(({ to, icon: Icon, labelKey }) => {
        const active = pathname === to || (to !== '/' && pathname.startsWith(to));
        return (
          <Link key={to} to={to}
            className={cn(
              'flex-1 flex flex-col items-center gap-1 py-3 text-[10px] font-bold transition-colors',
              active ? 'text-brand-primary' : 'text-gray-500'
            )}
          >
            <Icon className="w-5 h-5" />
            <span>{t(labelKey)}</span>
          </Link>
        );
      })}
    </nav>
  );
}
