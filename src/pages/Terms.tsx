import { useState } from 'react';
import { motion } from 'motion/react';
import { FileText, ChevronDown, ChevronUp } from 'lucide-react';
import { cn } from '../lib/utils';
import { useLanguage } from '../context/LanguageContext';

const SECTION_KEYS = [
  { title: 'terms.s1.title', body: 'terms.s1.body' },
  { title: 'terms.s2.title', body: 'terms.s2.body' },
  { title: 'terms.s3.title', body: 'terms.s3.body' },
  { title: 'terms.s4.title', body: 'terms.s4.body' },
  { title: 'terms.s5.title', body: 'terms.s5.body' },
  { title: 'terms.s6.title', body: 'terms.s6.body' },
  { title: 'terms.s7.title', body: 'terms.s7.body' },
  { title: 'terms.s8.title', body: 'terms.s8.body' },
  { title: 'terms.s9.title', body: 'terms.s9.body' },
];

function Section({ titleKey, bodyKey }: { titleKey: string; bodyKey: string }) {
  const [open, setOpen] = useState(false);
  const { t } = useLanguage();
  return (
    <div className={cn('border rounded-2xl transition-all overflow-hidden', open ? 'border-brand-primary/30 bg-brand-surface' : 'border-white/5 bg-brand-surface/50')}>
      <button onClick={() => setOpen(v => !v)} className="w-full flex items-center justify-between p-5 text-left">
        <h3 className="font-bold text-sm">{t(titleKey)}</h3>
        {open ? <ChevronUp className="w-4 h-4 text-brand-primary shrink-0" /> : <ChevronDown className="w-4 h-4 text-gray-500 shrink-0" />}
      </button>
      {open && (
        <div className="px-5 pb-5 border-t border-white/5 pt-4">
          <p className="text-sm text-gray-400 leading-relaxed whitespace-pre-line">{t(bodyKey)}</p>
        </div>
      )}
    </div>
  );
}

export default function TermsPage() {
  const { t } = useLanguage();
  return (
    <div className="min-h-screen bg-brand-dark pt-16">
      <section className="pt-24 pb-12 px-4 text-center">
        <div className="max-w-xl mx-auto space-y-4">
          <div className="w-14 h-14 bg-brand-primary/10 border border-brand-primary/20 rounded-2xl flex items-center justify-center mx-auto">
            <FileText className="w-7 h-7 text-brand-primary" />
          </div>
          <motion.h1 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
            className="text-4xl font-display font-black">
            {t('terms.title')}
          </motion.h1>
          <p className="text-xs text-gray-500">{t('terms.updated')}</p>
          <p className="text-sm text-gray-400">{t('terms.intro')}</p>
        </div>
      </section>

      <div className="max-w-3xl mx-auto px-4 pb-24 space-y-3">
        {SECTION_KEYS.map(s => (
          <Section key={s.title} titleKey={s.title} bodyKey={s.body} />
        ))}
        <p className="text-center text-xs text-gray-600 pt-4">
          {t('terms.contact')}{' '}
          <a href="mailto:supportjatkub@gmail.com" className="text-brand-primary hover:underline">{t('terms.contactLink')}</a>
        </p>
      </div>
    </div>
  );
}


