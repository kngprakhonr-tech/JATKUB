import { Gamepad2 } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';

const HIDE_ON = ['/messages', '/seller-hub', '/inventory', '/sales-history', '/login', '/verify-seller'];

export default function Footer() {
  const { pathname } = useLocation();
  const { t } = useLanguage();
  if (HIDE_ON.includes(pathname)) return null;

  return (
    <footer className="bg-brand-surface border-t border-white/5 mt-20">
      <div className="max-w-7xl mx-auto px-4 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-12">
          <div className="space-y-6">
            <Link to="/" className="flex items-center gap-2">
              <div className="w-8 h-8 bg-brand-primary rounded flex items-center justify-center">
                <Gamepad2 className="text-brand-dark w-5 h-5" />
              </div>
              <span className="text-xl font-display font-bold tracking-tighter">JATKUBXX</span>
            </Link>
            <p className="text-gray-500 text-sm leading-relaxed">{t('footer.desc')}</p>
          </div>

          <div>
            <h4 className="font-bold mb-6">{t('footer.marketplace')}</h4>
            <ul className="space-y-4 text-sm text-gray-500">
              <li><Link to="/marketplace"                          className="hover:text-brand-primary transition-colors">{t('footer.allGames')}</Link></li>
              <li><Link to="/marketplace?category=Accounts"        className="hover:text-brand-primary transition-colors">{t('footer.accounts')}</Link></li>
              <li><Link to="/marketplace?category=Items"           className="hover:text-brand-primary transition-colors">{t('footer.items')}</Link></li>
              <li><Link to="/marketplace?category=Boosting"        className="hover:text-brand-primary transition-colors">{t('footer.boosting')}</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="font-bold mb-6">{t('footer.company')}</h4>
            <ul className="space-y-4 text-sm text-gray-500">
              <li><Link to="/about"   className="hover:text-brand-primary transition-colors">{t('footer.about')}</Link></li>
              <li><Link to="/careers" className="hover:text-brand-primary transition-colors">{t('footer.careers')}</Link></li>
              <li><Link to="/press"   className="hover:text-brand-primary transition-colors">{t('footer.press')}</Link></li>
              <li><Link to="/blog"    className="hover:text-brand-primary transition-colors">{t('footer.blog')}</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="font-bold mb-6">{t('footer.support')}</h4>
            <ul className="space-y-4 text-sm text-gray-500">
              <li><Link to="/support" className="hover:text-brand-primary transition-colors">{t('footer.helpCenter')}</Link></li>
              <li><Link to="/safety"  className="hover:text-brand-primary transition-colors">{t('footer.safetyTips')}</Link></li>
              <li><Link to="/support" className="hover:text-brand-primary transition-colors">{t('footer.contactUs')}</Link></li>
              <li><Link to="/terms"   className="hover:text-brand-primary transition-colors">{t('footer.terms')}</Link></li>
            </ul>
          </div>
        </div>

        <div className="pt-12 mt-12 border-t border-white/5 flex flex-col md:flex-row items-center justify-between gap-6">
          <p className="text-gray-500 text-sm">{t('footer.copyright')}</p>
        </div>
      </div>
    </footer>
  );
}

