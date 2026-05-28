import { motion } from 'motion/react';
import { Calendar, Clock } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

const POSTS = [
  {
    id: 1,
    th: { title: 'วิธีขายไอเทมเกมให้ปลอดภัยในปี 2026', excerpt: 'มาเรียนรู้วิธีปกป้องตัวเองจากการโกงในตลาดซื้อขายไอเทมเกม พร้อมเทคนิคการใช้ Escrow ให้เกิดประโยชน์สูงสุด', category: 'คู่มือ', date: '10 พ.ค. 2026', readTime: '5 นาที' },
    en: { title: 'How to Sell Game Items Safely in 2026', excerpt: 'Learn how to protect yourself from scams in the game item marketplace, plus tips on getting the most out of Escrow.', category: 'Guide', date: '10 May 2026', readTime: '5 min' },
    image: 'https://picsum.photos/seed/blog-safety/800/400',
  },
  {
    id: 2,
    th: { title: 'JATKUBX ก้าวสู่ 50,000 ผู้ใช้งาน', excerpt: 'เราขอขอบคุณผู้ใช้งานทุกคนที่ไว้วางใจ JATKUBX มาตลอด 2 ปี และเปิดเผยแผนการพัฒนาในอนาคต', category: 'ข่าวสาร', date: '5 พ.ค. 2026', readTime: '3 นาที' },
    en: { title: 'JATKUBX Reaches 50,000 Users', excerpt: "We thank every user who has trusted JATKUBX over the past 2 years, and share our plans for the future.", category: 'News', date: '5 May 2026', readTime: '3 min' },
    image: 'https://picsum.photos/seed/blog-milestone/800/400',
  },
  {
    id: 3,
    th: { title: 'อัปเดตระบบ: การยืนยันตัวตนผู้ขาย (KYC) เวอร์ชัน 2.0', excerpt: 'ระบบ KYC ใหม่ของเราเร็วขึ้น 3 เท่า มีการตรวจสอบเอกสารอัตโนมัติ และรองรับ passport จาก 50 ประเทศ', category: 'อัปเดต', date: '1 พ.ค. 2026', readTime: '4 นาที' },
    en: { title: 'System Update: Seller Verification (KYC) v2.0', excerpt: 'Our new KYC system is 3× faster, features automatic document checks, and supports passports from 50 countries.', category: 'Update', date: '1 May 2026', readTime: '4 min' },
    image: 'https://picsum.photos/seed/blog-kyc/800/400',
  },
  {
    id: 4,
    th: { title: 'เกม 5 อันดับที่มีการซื้อขายบน JATKUBX มากที่สุด', excerpt: 'Valorant, Genshin Impact, PUBG Mobile, ROV และ Free Fire ยังคงครองตลาดไอเทมเกมในไทย', category: 'รายงาน', date: '25 เม.ย. 2026', readTime: '6 นาที' },
    en: { title: 'Top 5 Most-Traded Games on JATKUBX', excerpt: 'Valorant, Genshin Impact, PUBG Mobile, ROV, and Free Fire continue to dominate the Thai game item market.', category: 'Report', date: '25 Apr 2026', readTime: '6 min' },
    image: 'https://picsum.photos/seed/blog-games/800/400',
  },
  {
    id: 5,
    th: { title: 'วิธีตั้งราคาขายไอเทมให้ขายได้ไวที่สุด', excerpt: 'เทคนิคการวิเคราะห์ราคาตลาด การตั้ง keyword ที่ดี และวิธีทำภาพถ่ายสินค้าให้น่าสนใจ', category: 'คู่มือ', date: '20 เม.ย. 2026', readTime: '7 นาที' },
    en: { title: 'How to Price Your Items for Fast Sales', excerpt: 'Market analysis techniques, effective keywords, and how to take compelling product photos.', category: 'Guide', date: '20 Apr 2026', readTime: '7 min' },
    image: 'https://picsum.photos/seed/blog-pricing/800/400',
  },
  {
    id: 6,
    th: { title: 'JATKUBX เปิดตัวระบบแจ้งเตือน Real-time', excerpt: 'ตอนนี้คุณได้รับการแจ้งเตือนทันทีเมื่อมีคำสั่งซื้อ ฝากเงิน และอัปเดตสถานะออเดอร์', category: 'อัปเดต', date: '14 เม.ย. 2026', readTime: '2 นาที' },
    en: { title: 'JATKUBX Launches Real-Time Notifications', excerpt: 'You now get instant alerts for new orders, deposits, and order status updates.', category: 'Update', date: '14 Apr 2026', readTime: '2 min' },
    image: 'https://picsum.photos/seed/blog-notif/800/400',
  },
];

const CATEGORY_COLOR: Record<string, string> = {
  'คู่มือ': 'bg-brand-primary/10 text-brand-primary',
  Guide:    'bg-brand-primary/10 text-brand-primary',
  'ข่าวสาร':'bg-blue-500/10 text-blue-400',
  News:     'bg-blue-500/10 text-blue-400',
  'อัปเดต': 'bg-purple-500/10 text-purple-400',
  Update:   'bg-purple-500/10 text-purple-400',
  'รายงาน': 'bg-yellow-500/10 text-yellow-400',
  Report:   'bg-yellow-500/10 text-yellow-400',
};

export default function BlogPage() {
  const { lang, t } = useLanguage();
  const [featured, ...rest] = POSTS;
  const fl = featured[lang];
  return (
    <div className="min-h-screen bg-brand-dark pt-16">
      <section className="pt-20 pb-10 px-4 text-center">
        <div className="max-w-2xl mx-auto space-y-4">
          <motion.h1 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
            className="text-5xl font-display font-black">
            JATKUBX <span className="gradient-text">Blog</span>
          </motion.h1>
          <motion.p initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
            className="text-gray-400">
            {t('blog.sub')}
          </motion.p>
        </div>
      </section>

      <div className="max-w-5xl mx-auto px-4 pb-24">
        {/* Featured */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
          className="group relative rounded-3xl overflow-hidden border border-white/5 hover:border-brand-primary/30 transition-all mb-10 cursor-pointer">
          <div className="aspect-[21/7] overflow-hidden">
            <img src={featured.image} alt={fl.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
            <div className="absolute inset-0 bg-gradient-to-t from-brand-dark via-brand-dark/40 to-transparent" />
          </div>
          <div className="absolute bottom-0 left-0 right-0 p-8 space-y-3">
            <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full ${CATEGORY_COLOR[fl.category] || 'bg-white/10 text-white'}`}>{fl.category}</span>
            <h2 className="text-2xl md:text-3xl font-display font-black">{fl.title}</h2>
            <p className="text-gray-400 text-sm max-w-xl">{fl.excerpt}</p>
            <div className="flex items-center gap-4 text-xs text-gray-500">
              <span className="flex items-center gap-1"><Calendar className="w-3 h-3" />{fl.date}</span>
              <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{fl.readTime}</span>
            </div>
          </div>
        </motion.div>

        {/* Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {rest.map((post, i) => {
            const p = post[lang];
            return (
              <motion.div key={post.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
                className="group bg-brand-surface border border-white/5 rounded-2xl overflow-hidden hover:border-brand-primary/30 transition-all cursor-pointer">
                <div className="aspect-video overflow-hidden">
                  <img src={post.image} alt={p.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                </div>
                <div className="p-5 space-y-3">
                  <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full ${CATEGORY_COLOR[p.category] || 'bg-white/10 text-white'}`}>{p.category}</span>
                  <h3 className="font-bold text-sm leading-snug group-hover:text-brand-primary transition-colors">{p.title}</h3>
                  <p className="text-xs text-gray-500 leading-relaxed line-clamp-2">{p.excerpt}</p>
                  <div className="flex items-center justify-between text-[10px] text-gray-600 pt-2 border-t border-white/5">
                    <span className="flex items-center gap-1"><Calendar className="w-3 h-3" />{p.date}</span>
                    <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{p.readTime}</span>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

