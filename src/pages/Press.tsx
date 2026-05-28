import { motion } from 'motion/react';
import { Download } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';



const FACTS = [
  { th: 'ก่อตั้ง',              en: 'Founded',            value: '2024' },
  { th: 'ผู้ใช้งาน',             en: 'Users',              value: '50,000+' },
  { th: 'มูลค่าธุรกรรม',         en: 'Transaction Volume', value: '฿200M+' },
  { th: 'ประเทศที่ให้บริการ',    en: 'Countries Served',   value: '15+' },
  { th: 'ค่าธรรมเนียม',         en: 'Platform Fee',        value: '5%' },
  { th: 'อัตราความพึงพอใจ',     en: 'Satisfaction Rate',  value: '99.2%' },
];

const LOGOS = [
  { th: 'โลโก้สีเขียว', en: 'Green Logo' },
  { th: 'โลโก้สีขาว',  en: 'White Logo' },
  { th: 'โลโก้สีดำ',   en: 'Black Logo' },
];

export default function PressPage() {
  const { lang, t } = useLanguage();
  return (
    <div className="min-h-screen bg-brand-dark pt-16">
      <section className="pt-24 pb-12 px-4 text-center">
        <div className="max-w-2xl mx-auto space-y-4">
          <motion.h1 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
            className="text-5xl font-display font-black">
            Press <span className="gradient-text">Room</span>
          </motion.h1>
          <p className="text-gray-400">
            {t('press.sub')}
          </p>
        </div>
      </section>

      <div className="max-w-4xl mx-auto px-4 pb-24 space-y-16">
        {/* Brand Assets */}
        <div>
          <h2 className="text-2xl font-display font-black mb-6">Brand Assets</h2>
          <div className="grid sm:grid-cols-3 gap-4">
            {LOGOS.map(logo => (
              <div key={logo.en} className="bg-brand-surface border border-white/5 rounded-2xl p-6 text-center space-y-4 hover:border-brand-primary/20 transition-colors">
                <div className="w-full h-20 bg-white/5 rounded-xl flex items-center justify-center">
                  <span className="text-2xl font-display font-black text-brand-primary">JATKUBX</span>
                </div>
                <p className="text-sm font-medium">{logo[lang]}</p>
                <button className="flex items-center gap-2 text-xs text-brand-primary hover:underline mx-auto">
                  <Download className="w-3.5 h-3.5" /> {t('press.download')}
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Key Facts */}
        <div>
          <h2 className="text-2xl font-display font-black mb-6">
            {t('press.facts')}
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            {FACTS.map(f => (
              <div key={f.en} className="bg-brand-surface border border-white/5 rounded-2xl p-5">
                <p className="text-2xl font-display font-black text-brand-primary">{f.value}</p>
                <p className="text-xs text-gray-500 mt-1">{f[lang]}</p>
              </div>
            ))}
          </div>
        </div>

      </div>
    </div>
  );
}

