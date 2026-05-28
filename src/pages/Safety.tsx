import { motion } from 'motion/react';
import { Shield, AlertTriangle, CheckCircle, Lock, Eye, Phone, CreditCard, MessageSquare } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';

export default function SafetyPage() {
  const { t } = useLanguage();

  const DO_LIST = [t('safety.do1'), t('safety.do2'), t('safety.do3'), t('safety.do4'), t('safety.do5')];
  const DONT_LIST = [t('safety.dont1'), t('safety.dont2'), t('safety.dont3'), t('safety.dont4'), t('safety.dont5')];

  const SCAM_TYPES = [
    { icon: CreditCard,   title: 'Payment Scam',      color: 'text-red-400',    descKey: 'safety.scam1Desc' },
    { icon: Eye,          title: 'Phishing',           color: 'text-orange-400', descKey: 'safety.scam2Desc' },
    { icon: MessageSquare,title: 'Fake Support',       color: 'text-yellow-400', descKey: 'safety.scam3Desc' },
    { icon: Phone,        title: 'Social Engineering', color: 'text-purple-400', descKey: 'safety.scam4Desc' },
  ];

  const STEPS = [
    { step: '1', titleKey: 'safety.step1Title', descKey: 'safety.step1Desc' },
    { step: '2', titleKey: 'safety.step2Title', descKey: 'safety.step2Desc' },
    { step: '3', titleKey: 'safety.step3Title', descKey: 'safety.step3Desc' },
  ];

  return (
    <div className="min-h-screen bg-brand-dark pt-16">
      <section className="pt-24 pb-16 px-4 text-center">
        <div className="max-w-2xl mx-auto space-y-6">
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            className="w-16 h-16 bg-brand-primary/10 rounded-2xl flex items-center justify-center mx-auto border border-brand-primary/20">
            <Shield className="w-8 h-8 text-brand-primary" />
          </motion.div>
          <motion.h1 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
            className="text-5xl font-display font-black">
            Safety <span className="gradient-text">Tips</span>
          </motion.h1>
          <motion.p initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
            className="text-gray-400 text-lg">
            {t('safety.sub')}
          </motion.p>
        </div>
      </section>

      <div className="max-w-4xl mx-auto px-4 pb-24 space-y-12">
        {/* Do & Don't */}
        <div className="grid md:grid-cols-2 gap-6">
          <div className="bg-brand-surface border border-green-500/20 rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-2">
              <CheckCircle className="w-5 h-5 text-green-400" />
              <h2 className="font-bold text-green-400">{t('safety.doTitle')}</h2>
            </div>
            <ul className="space-y-3">
              {DO_LIST.map((item, i) => (
                <li key={i} className="flex items-start gap-2 text-sm text-gray-300">
                  <div className="w-1.5 h-1.5 rounded-full bg-green-400 mt-2 shrink-0" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
          <div className="bg-brand-surface border border-red-500/20 rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-red-400" />
              <h2 className="font-bold text-red-400">{t('safety.dontTitle')}</h2>
            </div>
            <ul className="space-y-3">
              {DONT_LIST.map((item, i) => (
                <li key={i} className="flex items-start gap-2 text-sm text-gray-300">
                  <div className="w-1.5 h-1.5 rounded-full bg-red-400 mt-2 shrink-0" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Scam Types */}
        <div>
          <h2 className="text-2xl font-display font-black mb-6">{t('safety.scamTitle')}</h2>
          <div className="grid md:grid-cols-2 gap-4">
            {SCAM_TYPES.map(s => (
              <div key={s.title} className="flex items-start gap-4 p-5 bg-brand-surface border border-white/5 rounded-2xl">
                <div className="w-10 h-10 bg-white/5 rounded-xl flex items-center justify-center shrink-0">
                  <s.icon className={`w-5 h-5 ${s.color}`} />
                </div>
                <div>
                  <h3 className={`font-bold mb-1 ${s.color}`}>{s.title}</h3>
                  <p className="text-sm text-gray-400 leading-relaxed">{t(s.descKey)}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Escrow Explained */}
        <div className="p-8 bg-brand-primary/5 border border-brand-primary/20 rounded-3xl space-y-4">
          <div className="flex items-center gap-3">
            <Lock className="w-6 h-6 text-brand-primary" />
            <h2 className="text-xl font-display font-black">{t('safety.escrowTitle')}</h2>
          </div>
          <div className="grid md:grid-cols-3 gap-4">
            {STEPS.map(s => (
              <div key={s.step} className="text-center space-y-2">
                <div className="w-10 h-10 bg-brand-primary text-brand-dark font-black rounded-full flex items-center justify-center mx-auto text-lg">
                  {s.step}
                </div>
                <p className="font-bold text-sm">{t(s.titleKey)}</p>
                <p className="text-xs text-gray-400">{t(s.descKey)}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Report */}
        <div className="text-center space-y-4">
          <p className="text-gray-400">{t('safety.reportPrompt')}</p>
          <Link to="/support" className="inline-flex items-center gap-2 px-6 py-3 bg-brand-primary text-brand-dark font-bold rounded-xl hover:scale-105 transition-transform">
            <Shield className="w-4 h-4" /> {t('safety.report')}
          </Link>
        </div>
      </div>
    </div>
  );
}
