import { useState } from 'react';
import { motion } from 'motion/react';
import { Briefcase, MapPin, Clock, ChevronDown, ChevronUp, ArrowRight } from 'lucide-react';
import { cn } from '../lib/utils';
import { useLanguage } from '../context/LanguageContext';

const JOBS = [
  {
    id: 1, title: 'Senior Backend Engineer', dept: 'Engineering', location: 'Bangkok / Remote', type: 'Full-time',
    th: { desc: 'ออกแบบและพัฒนา API สำหรับระบบ Escrow และ Marketplace โดยใช้ Node.js, PostgreSQL และ Supabase', req: ['Node.js / TypeScript >= 3 ปี', 'ประสบการณ์ด้าน PostgreSQL และ RLS', 'เข้าใจระบบ payment หรือ fintech'] },
    en: { desc: 'Design and build APIs for our Escrow and Marketplace systems using Node.js, PostgreSQL, and Supabase.', req: ['Node.js / TypeScript >= 3 yrs', 'Experience with PostgreSQL and RLS', 'Understanding of payment / fintech systems'] },
  },
  {
    id: 2, title: 'Frontend Developer (React)', dept: 'Engineering', location: 'Bangkok / Remote', type: 'Full-time',
    th: { desc: 'พัฒนา UI ของ JATKUBX ด้วย React, TypeScript, Tailwind CSS ให้มีประสบการณ์ที่ดีที่สุดสำหรับผู้ใช้', req: ['React + TypeScript >= 2 ปี', 'ชำนาญ Tailwind CSS', 'มี portfolio แสดงผลงาน'] },
    en: { desc: "Build JATKUBX's UI with React, TypeScript, and Tailwind CSS to deliver the best user experience.", req: ['React + TypeScript >= 2 yrs', 'Proficient in Tailwind CSS', 'Portfolio of past work required'] },
  },
  {
    id: 3, title: 'Fraud & Trust Analyst', dept: 'Security', location: 'Bangkok', type: 'Full-time',
    th: { desc: 'วิเคราะห์และตรวจจับการทุจริตในระบบ marketplace ตรวจสอบธุรกรรมที่น่าสงสัยและดูแล KYC', req: ['ประสบการณ์ fraud detection >= 1 ปี', 'วิเคราะห์ข้อมูลด้วย SQL ได้', 'ภาษาอังกฤษดี'] },
    en: { desc: 'Analyze and detect fraudulent activity in the marketplace, review suspicious transactions, and manage KYC.', req: ['Fraud detection experience >= 1 yr', 'Ability to analyze data with SQL', 'Good English proficiency'] },
  },
  {
    id: 4, title: 'Customer Success Specialist', dept: 'Operations', location: 'Bangkok', type: 'Full-time',
    th: { desc: 'ดูแลผู้ใช้งานและผู้ขายให้มีประสบการณ์ที่ดี แก้ไขปัญหา dispute และช่วยเหลือ onboarding', req: ['ประสบการณ์ customer service >= 1 ปี', 'ภาษาไทยและอังกฤษดี', 'มีความอดทนและแก้ปัญหาเก่ง'] },
    en: { desc: 'Ensure users and sellers have a great experience, resolve disputes, and assist with onboarding.', req: ['Customer service experience >= 1 yr', 'Fluent in Thai and English', 'Patient problem-solver'] },
  },
  {
    id: 5, title: 'Growth Marketing Manager', dept: 'Marketing', location: 'Bangkok / Remote', type: 'Full-time',
    th: { desc: 'วางแผนและดำเนินกลยุทธ์ growth สำหรับ JATKUBX ทั้ง SEO, Social Media, Influencer และ Community', req: ['ประสบการณ์ growth marketing >= 2 ปี', 'รู้จัก gaming community', 'วิเคราะห์ data ได้'] },
    en: { desc: "Plan and execute JATKUBX's growth strategy across SEO, Social Media, Influencer, and Community channels.", req: ['Growth marketing experience >= 2 yrs', 'Familiar with gaming community', 'Data-driven mindset'] },
  },
];

const PERKS = [
  { emoji: '💻', th: { title: 'Remote Friendly', desc: 'ทำงานจากที่ไหนก็ได้ในเอเชีย' },           en: { title: 'Remote Friendly',    desc: 'Work from anywhere in Asia' } },
  { emoji: '🎮', th: { title: 'Gaming Budget',   desc: 'งบ ฿3,000/เดือนสำหรับซื้อเกมและไอเทม' }, en: { title: 'Gaming Budget',       desc: '฿3,000/month for games and items' } },
  { emoji: '🏥', th: { title: 'ประกันสุขภาพ',    desc: 'ดูแลทั้งตัวเองและครอบครัว' },              en: { title: 'Health Insurance',    desc: 'Covers you and your family' } },
  { emoji: '📈', th: { title: 'Stock Options',   desc: 'เป็นเจ้าของส่วนหนึ่งของบริษัท' },          en: { title: 'Stock Options',       desc: 'Own a piece of the company' } },
  { emoji: '🎓', th: { title: 'Learning Budget', desc: 'งบ ฿10,000/ปีสำหรับ courses และ conferences' }, en: { title: 'Learning Budget', desc: '฿10,000/year for courses and conferences' } },
  { emoji: '🏖️', th: { title: 'วันหยุด 20 วัน', desc: 'พักผ่อนได้เต็มที่ ไม่ต้องกังวล' },          en: { title: '20 Days Off',         desc: 'Rest fully without worry' } },
];

function JobCard({ job, lang }: { job: typeof JOBS[0]; lang: 'th' | 'en' }) {
  const [open, setOpen] = useState(false);
  const content = job[lang];
  const applyLabel = lang === 'th' ? 'สมัครงาน' : 'Apply Now';
  const reqLabel   = lang === 'th' ? 'คุณสมบัติ' : 'Requirements';
  return (
    <div className={cn('bg-brand-surface border rounded-2xl transition-all', open ? 'border-brand-primary/30' : 'border-white/5')}>
      <button onClick={() => setOpen(v => !v)} className="w-full flex items-start justify-between p-6 text-left">
        <div className="space-y-2">
          <h3 className="font-bold text-lg">{job.title}</h3>
          <div className="flex flex-wrap items-center gap-3 text-xs text-gray-500">
            <span className="flex items-center gap-1"><Briefcase className="w-3 h-3" />{job.dept}</span>
            <span className="flex items-center gap-1"><MapPin className="w-3 h-3" />{job.location}</span>
            <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{job.type}</span>
          </div>
        </div>
        <div className="shrink-0 ml-4 mt-1">
          {open ? <ChevronUp className="w-5 h-5 text-brand-primary" /> : <ChevronDown className="w-5 h-5 text-gray-500" />}
        </div>
      </button>
      {open && (
        <div className="px-6 pb-6 space-y-4 border-t border-white/5 pt-4">
          <p className="text-sm text-gray-400 leading-relaxed">{content.desc}</p>
          <div>
            <p className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-2">{reqLabel}</p>
            <ul className="space-y-1">
              {content.req.map(r => (
                <li key={r} className="flex items-center gap-2 text-sm text-gray-300">
                  <div className="w-1.5 h-1.5 rounded-full bg-brand-primary shrink-0" />{r}
                </li>
              ))}
            </ul>
          </div>
          <a
            href={`mailto:supportjatkub@gmail.com?subject=${lang === 'th' ? 'สมัครงาน' : 'Apply for'}: ${job.title}`}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-brand-primary text-brand-dark font-bold rounded-xl text-sm hover:scale-105 transition-transform"
          >
            {applyLabel} <ArrowRight className="w-4 h-4" />
          </a>
        </div>
      )}
    </div>
  );
}

export default function CareersPage() {
  const { lang } = useLanguage();
  return (
    <div className="min-h-screen bg-brand-dark pt-16">
      <section className="pt-24 pb-16 px-4 text-center">
        <div className="max-w-2xl mx-auto space-y-6">
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            className="text-brand-primary font-bold uppercase tracking-widest text-xs">
            {lang === 'th' ? 'ร่วมทีมกับเรา' : 'JOIN THE TEAM'}
          </motion.p>
          <motion.h1 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
            className="text-5xl font-display font-black">
            {lang === 'th' ? <>ร่วมสร้าง<br /><span className="gradient-text">อนาคตของ Gaming</span></> : <>Build the<br /><span className="gradient-text">Future of Gaming</span></>}
          </motion.h1>
          <motion.p initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
            className="text-gray-400 text-lg">
            {lang === 'th'
              ? 'เราหาคนที่มีความหลงใหลในเกมและ technology มาร่วมสร้าง marketplace ที่ดีที่สุดในเอเชีย'
              : 'We are looking for people passionate about gaming and technology to help build the best marketplace in Asia.'}
          </motion.p>
        </div>
      </section>

      {/* Perks */}
      <section className="max-w-5xl mx-auto px-4 pb-16">
        <h2 className="text-2xl font-display font-black mb-6 text-center">
          {lang === 'th' ? 'สวัสดิการ' : 'Perks & Benefits'}
        </h2>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          {PERKS.map(p => {
            const perk = p[lang];
            return (
              <div key={p.emoji} className="p-5 bg-brand-surface border border-white/5 rounded-2xl space-y-2 hover:border-brand-primary/20 transition-colors">
                <span className="text-2xl">{p.emoji}</span>
                <p className="font-bold text-sm">{perk.title}</p>
                <p className="text-xs text-gray-500">{perk.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Jobs */}
      <section className="max-w-3xl mx-auto px-4 pb-24">
        <h2 className="text-2xl font-display font-black mb-6">
          {lang === 'th' ? 'ตำแหน่งที่เปิดรับ' : 'Open Positions'}
        </h2>
        <div className="space-y-4">
          {JOBS.map(job => <JobCard key={job.id} job={job} lang={lang} />)}
        </div>
        <p className="text-center text-sm text-gray-500 mt-8">
          {lang === 'th' ? 'ไม่เจอตำแหน่งที่ใช่?' : "Don't see the right role?"}{' '}
          <a href="mailto:supportjatkub@gmail.com" className="text-brand-primary hover:underline">
            {lang === 'th' ? 'ส่ง resume มาหาเราได้เลย' : 'Send us your resume anyway'}
          </a>
        </p>
      </section>
    </div>
  );
}


