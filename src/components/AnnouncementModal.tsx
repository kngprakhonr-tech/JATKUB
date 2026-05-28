import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ShieldCheck, Megaphone } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';

const STORAGE_KEY = 'JATKUBX_announcement_seen_v1';

export default function AnnouncementModal() {
  const [visible, setVisible] = useState(false);
  const { t } = useLanguage();

  useEffect(() => {
    if (!localStorage.getItem(STORAGE_KEY)) {
      setVisible(true);
    }
  }, []);

  const dismiss = () => {
    localStorage.setItem(STORAGE_KEY, '1');
    setVisible(false);
  };

  return (
    <AnimatePresence>
      {visible && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-brand-dark/80 backdrop-blur-sm"
          />

          {/* Modal */}
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 24 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.92, y: 24 }}
            transition={{ type: 'spring', damping: 22, stiffness: 280 }}
            className="relative w-full max-w-md bg-brand-surface border border-white/10 rounded-[32px] overflow-hidden shadow-2xl"
          >
            {/* Top accent bar */}
            <div className="h-1 w-full bg-gradient-to-r from-brand-primary via-brand-secondary to-brand-primary" />

            <div className="p-8 space-y-6">
              {/* Header */}
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-brand-primary/10 border border-brand-primary/20 rounded-xl flex items-center justify-center shrink-0">
                  <Megaphone className="w-5 h-5 text-brand-primary" />
                </div>
                <span className="text-xs font-bold uppercase tracking-widest text-brand-primary">
                  {t('announce.badge')}
                </span>
              </div>

              <h2 className="text-2xl font-display font-black leading-tight">
                {t('announce.title')}
              </h2>

              {/* Body */}
              <div className="p-4 bg-brand-dark/60 border border-white/5 rounded-2xl">
                <p className="text-sm text-gray-300 leading-relaxed whitespace-pre-line">
                  {t('announce.body')}
                </p>
              </div>

              {/* Escrow badge */}
              <div className="flex items-center gap-2 px-4 py-2.5 bg-brand-primary/5 border border-brand-primary/20 rounded-xl">
                <ShieldCheck className="w-4 h-4 text-brand-primary shrink-0" />
                <span className="text-xs text-brand-primary font-bold">Escrow Protected</span>
              </div>

              {/* Accept button */}
              <button
                onClick={dismiss}
                className="w-full py-4 bg-brand-primary text-brand-dark font-display font-black text-base rounded-2xl hover:scale-[1.02] active:scale-[0.98] transition-all shadow-[0_0_20px_rgba(0,255,136,0.25)]"
              >
                {t('announce.accept')}
              </button>

              {/* Terms note */}
              <p className="text-center text-[11px] text-gray-600">
                {t('announce.terms')}{' '}
                <Link to="/terms" onClick={dismiss} className="text-brand-primary hover:underline">
                  {t('announce.termsLink')}
                </Link>
              </p>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

