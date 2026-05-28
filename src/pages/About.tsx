import { motion } from 'motion/react';
import { Shield, Zap, Globe, Users, TrendingUp, Award } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';

const TEAM = [
  { name: 'Krit Nakhon',   role: 'CEO & Co-Founder',     seed: 'ceo1' },
  { name: 'Ploy Saengchan',role: 'CTO & Co-Founder',     seed: 'cto2' },
  { name: 'Nat Worapon',   role: 'Head of Security',      seed: 'sec3' },
  { name: 'Mink Siriporn', role: 'Head of Operations',    seed: 'ops4' },
];

export default function AboutPage() {
  const { t } = useLanguage();

  const STATS = [
    { labelKey: 'about.statUsers',        value: '50,000+',  icon: Users },
    { labelKey: 'about.statTx',           value: '200,000+', icon: TrendingUp },
    { labelKey: 'about.statCountries',    value: '15+',      icon: Globe },
    { labelKey: 'about.statSatisfaction', value: '99.2%',    icon: Award },
  ];

  const VALUES = [
    { icon: Shield, titleKey: 'about.valSecurity',     descKey: 'about.valSecurityDesc' },
    { icon: Zap,    titleKey: 'about.valSpeed',         descKey: 'about.valSpeedDesc' },
    { icon: Globe,  titleKey: 'about.valTransparency',  descKey: 'about.valTransparencyDesc' },
  ];

  return (
    <div className="min-h-screen bg-brand-dark pt-16">
      {/* Hero */}
      <section className="relative pt-24 pb-20 px-4 overflow-hidden text-center">
        <div className="absolute inset-0 bg-brand-primary/5 blur-[200px] pointer-events-none" />
        <div className="max-w-3xl mx-auto relative space-y-6">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
            className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-primary/10 border border-brand-primary/20 text-brand-primary text-xs font-bold uppercase tracking-widest">
            <Shield className="w-3 h-3" /> {t('about.badge')}
          </motion.div>
          <motion.h1 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
            className="text-5xl md:text-6xl font-display font-black leading-tight">
            {t('about.h1a')}<br /><span className="gradient-text">{t('about.h1b')}</span>
          </motion.h1>
          <motion.p initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}
            className="text-gray-400 text-lg leading-relaxed">
            {t('about.desc')}
          </motion.p>
        </div>
      </section>

      {/* Stats */}
      <section className="max-w-5xl mx-auto px-4 pb-16">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
          {STATS.map((s, i) => (
            <motion.div key={s.labelKey} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.1 }}
              className="bg-brand-surface border border-white/5 rounded-2xl p-6 text-center space-y-3">
              <div className="w-10 h-10 bg-brand-primary/10 rounded-xl flex items-center justify-center mx-auto">
                <s.icon className="w-5 h-5 text-brand-primary" />
              </div>
              <p className="text-3xl font-display font-black text-brand-primary">{s.value}</p>
              <p className="text-xs text-gray-500">{t(s.labelKey)}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Mission */}
      <section className="max-w-5xl mx-auto px-4 pb-16">
        <div className="grid md:grid-cols-2 gap-12 items-center">
          <div className="space-y-6">
            <h2 className="text-4xl font-display font-black">{t('about.mission')}</h2>
            <p className="text-gray-400 leading-relaxed">{t('about.missionP1')}</p>
            <p className="text-gray-400 leading-relaxed">{t('about.missionP2')}</p>
            <Link to="/marketplace" className="inline-flex items-center gap-2 px-6 py-3 bg-brand-primary text-brand-dark font-bold rounded-xl hover:scale-105 transition-transform">
              {t('about.cta')}
            </Link>
          </div>
          <div className="grid grid-cols-1 gap-4">
            {VALUES.map(v => (
              <div key={v.titleKey} className="flex items-start gap-4 p-5 bg-brand-surface border border-white/5 rounded-2xl">
                <div className="w-10 h-10 bg-brand-primary/10 rounded-xl flex items-center justify-center shrink-0">
                  <v.icon className="w-5 h-5 text-brand-primary" />
                </div>
                <div>
                  <h3 className="font-bold mb-1">{t(v.titleKey)}</h3>
                  <p className="text-sm text-gray-500">{t(v.descKey)}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Team */}
      <section className="max-w-5xl mx-auto px-4 pb-24">
        <h2 className="text-3xl font-display font-black mb-8 text-center">{t('about.team')}</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
          {TEAM.map(m => (
            <div key={m.name} className="bg-brand-surface border border-white/5 rounded-2xl p-6 text-center space-y-3 hover:border-brand-primary/20 transition-colors">
              <div className="w-16 h-16 rounded-2xl overflow-hidden mx-auto bg-white/5 border border-white/10">
                <img src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${m.seed}`} alt={m.name} className="w-full h-full" />
              </div>
              <div>
                <p className="font-bold text-sm">{m.name}</p>
                <p className="text-xs text-brand-primary">{m.role}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
