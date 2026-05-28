import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useSearchParams } from 'react-router-dom';
import {
  HelpCircle, Send, CheckCircle2, AlertCircle,
  ChevronDown, MessageSquare, Shield, Zap, Loader2
} from 'lucide-react';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { cn } from '../lib/utils';
import { discord } from '../lib/discord';
import { sendConfirmation, sendAdminNotify } from '../lib/email';

const FAQS = [
  {
    th: { q: 'ระบบ Escrow ทำงานอย่างไร?', a: 'เมื่อซื้อสินค้า เงินจะถูกพักไว้กับ JATKUBX จนกว่าผู้ซื้อยืนยันรับสินค้า จึงจะโอนเงินให้ผู้ขาย' },
    en: { q: 'How does the Escrow system work?', a: 'When you buy an item, funds are held by JATKUBX until the buyer confirms receipt, then released to the seller.' },
  },
  {
    th: { q: 'ขอคืนเงินได้อย่างไร?', a: 'กดปุ่ม "ขอคืนเงิน" ในหน้า Messages ภายใน 3 วัน หลังจากซื้อ ทีมงานจะตรวจสอบและดำเนินการภายใน 24 ชั่วโมง' },
    en: { q: 'How do I request a refund?', a: 'Tap "Request Refund" on the Messages page within 3 days of purchase. Our team will review and process it within 24 hours.' },
  },
  {
    th: { q: 'ใช้เวลานานแค่ไหนในการถอนเงิน?', a: '1–3 วันทำการสำหรับโอนผ่านธนาคาร และ PromptPay โอนภายใน 24 ชั่วโมง' },
    en: { q: 'How long does a withdrawal take?', a: '1–3 business days for bank transfers. PromptPay transfers are processed within 24 hours.' },
  },
  {
    th: { q: 'จะเป็น Seller ได้อย่างไร?', a: 'ไปที่ Profile > Become a Seller กรอกข้อมูล KYC และรอการอนุมัติจาก Admin ภายใน 1–3 วันทำการ' },
    en: { q: 'How do I become a seller?', a: 'Go to Profile > Become a Seller, fill in your KYC details, and wait for Admin approval within 1–3 business days.' },
  },
  {
    th: { q: 'ค่าธรรมเนียมมีเท่าไหร่?', a: 'ผู้ขายถูกหักค่าธรรมเนียม 5% ต่อการขาย และ 1.5% + ฿10 สำหรับการถอนเงิน' },
    en: { q: 'What are the fees?', a: 'Sellers are charged a 5% platform fee per sale, and 1.5% + ฿10 per withdrawal.' },
  },
];

export default function SupportPage() {
  const { user } = useAuth();
  const { t, lang } = useLanguage();
  const [searchParams] = useSearchParams();

  const CATEGORIES = [
    { id: 'payment',  label: t('support.catPayment'), icon: Zap },
    { id: 'order',    label: t('support.catOrder'),   icon: Shield },
    { id: 'account',  label: t('support.catAccount'), icon: HelpCircle },
    { id: 'dispute',  label: t('support.catDispute'), icon: AlertCircle },
    { id: 'other',    label: t('support.catOther'),   icon: MessageSquare },
  ];

  const [form, setForm] = useState({
    subject:    '',
    category:   '',
    orderId:    '',
    message:    '',
    email:      user?.email || '',
  });
  const [errors, setErrors]         = useState<Partial<typeof form>>({});
  const [status, setStatus]         = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [openFaq, setOpenFaq]       = useState<number | null>(null);

  useEffect(() => {
    const orderId  = searchParams.get('orderId')  || '';
    const category = searchParams.get('category') || '';
    if (orderId || category) {
      setForm(f => ({
        ...f,
        orderId,
        category: category || f.category,
        subject:  orderId ? `ปัญหาออเดอร์ #${orderId.slice(0, 8).toUpperCase()}` : f.subject,
        message:  orderId ? `Order ID: ${orderId}\n\n` : f.message,
      }));
    }
  }, [searchParams]);

  const validate = () => {
    const e: Partial<typeof form> = {};
    if (!form.email.trim())    e.email    = t('support.errEmail');
    if (!form.category)        e.category = t('support.errCategory');
    if (!form.subject.trim())  e.subject  = t('support.errSubject');
    if (!form.message.trim())  e.message  = t('support.errMessage');
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    setStatus('loading');

    try {
      // 1. Save to Supabase support_tickets table
      const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      const { error: dbError } = await supabase.from('support_tickets').insert([{
        user_id:   user?.id ?? null,
        order_id:  uuidRe.test(form.orderId) ? form.orderId : null,
        subject:   `[${form.category.toUpperCase()}] ${form.subject}`,
        message:   form.message,
        email:     form.email,
        status:    'open',
        metadata:  {
          category:   form.category,
          order_id:   form.orderId,
          submitted_at: new Date().toISOString(),
          user_agent: navigator.userAgent,
        },
      }]);

      if (dbError) throw dbError;

      // 2. ส่ง email อัตโนมัติ (EmailJS)
      await Promise.allSettled([
        // confirm ถึงผู้ใช้
        sendConfirmation({
          to_email:  form.email,
          subject:   form.subject,
          category:  form.category,
          order_id:  form.orderId || undefined,
        }),
        // แจ้ง admin
        sendAdminNotify({
          from_email: form.email,
          subject:    form.subject,
          category:   form.category,
          message:    form.message,
          order_id:   form.orderId || undefined,
        }),
      ]);

      discord.newSupportTicket({
        email:    form.email,
        subject:  form.subject,
        category: form.category,
        orderId:  form.orderId || undefined,
      });

      setStatus('success');
      setForm({ subject: '', category: '', orderId: '', message: '', email: user?.email || '' });
    } catch (err) {
      console.error(err);
      setStatus('error');
    }
  };

  return (
    <div className="min-h-screen pt-24 pb-20 px-4 bg-brand-dark">
      <div className="max-w-5xl mx-auto space-y-16">

        {/* Header */}
        <div className="text-center space-y-4">
          <div className="inline-flex items-center gap-2 px-4 py-2 bg-brand-primary/10 border border-brand-primary/20 rounded-full text-brand-primary text-xs font-bold uppercase tracking-widest">
            <HelpCircle className="w-4 h-4" /> {t('support.badge')}
          </div>
          <h1 className="text-4xl md:text-5xl font-display font-black">{t('support.title')}</h1>
          <p className="text-gray-400 max-w-lg mx-auto">
            {t('support.sub')}
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-5 gap-10">

          {/* ── Form ─────────────────────────────────────────── */}
          <div className="lg:col-span-3">
            <AnimatePresence mode="wait">
              {status === 'success' ? (
                <motion.div
                  key="success"
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="flex flex-col items-center text-center p-10 bg-brand-surface border border-white/5 rounded-[32px] space-y-4"
                >
                  <div className="w-20 h-20 bg-green-500/10 rounded-full flex items-center justify-center">
                    <CheckCircle2 className="w-10 h-10 text-green-400" />
                  </div>
                  <h2 className="text-2xl font-bold">{t('support.successTitle')}</h2>
                  <p className="text-gray-400 text-sm">
                    {t('support.successMsg')}
                  </p>
                  <button
                    onClick={() => setStatus('idle')}
                    className="mt-2 px-6 py-3 bg-brand-primary text-brand-dark font-bold rounded-xl hover:scale-[1.02] transition-transform"
                  >
                    {t('support.newRequest')}
                  </button>
                </motion.div>
              ) : (
                <motion.form
                  key="form"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  onSubmit={handleSubmit}
                  className="bg-brand-surface border border-white/5 rounded-[32px] p-8 space-y-6"
                >
                  <h2 className="text-xl font-display font-black">{t('support.formTitle')}</h2>

                  {status === 'error' && (
                    <div className="p-4 bg-red-500/10 border border-red-500/20 text-red-400 rounded-2xl text-sm flex items-center gap-2">
                      <AlertCircle className="w-4 h-4" /> {t('common.error')} — {t('common.retry')}
                    </div>
                  )}

                  {/* Email */}
                  <Field label={t('support.email')} required error={errors.email}>
                    <input
                      type="email"
                      placeholder="your@email.com"
                      className={inputCls(!!errors.email)}
                      value={form.email}
                      onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
                    />
                  </Field>

                  {/* Category */}
                  <Field label={t('support.catLabel')} required error={errors.category}>
                    <div className="grid grid-cols-2 gap-2">
                      {CATEGORIES.map(cat => {
                        const Icon = cat.icon;
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => setForm(f => ({ ...f, category: cat.id }))}
                            className={cn(
                              'flex items-center gap-2 p-3 rounded-xl border text-sm font-medium text-left transition-all',
                              form.category === cat.id
                                ? 'bg-brand-primary/10 border-brand-primary/50 text-brand-primary'
                                : 'bg-brand-dark border-white/5 text-gray-400 hover:border-white/20'
                            )}
                          >
                            <Icon className="w-4 h-4 shrink-0" />
                            <span className="text-xs">{cat.label}</span>
                          </button>
                        );
                      })}
                    </div>
                    {errors.category && <p className="text-xs text-red-400 mt-1">{errors.category}</p>}
                  </Field>

                  {/* Order ID (optional) */}
                  <Field label={t('support.orderId')}>
                    <input
                      type="text"
                      placeholder="xxxxxxxx-xxxx-xxxx"
                      className={inputCls(false)}
                      value={form.orderId}
                      onChange={e => setForm(f => ({ ...f, orderId: e.target.value }))}
                    />
                  </Field>

                  {/* Subject */}
                  <Field label={t('support.subject')} required error={errors.subject}>
                    <input
                      type="text"
                      placeholder={t('support.subjectPlaceholder')}
                      className={inputCls(!!errors.subject)}
                      value={form.subject}
                      onChange={e => setForm(f => ({ ...f, subject: e.target.value }))}
                    />
                  </Field>

                  {/* Message */}
                  <Field label={t('support.detail')} required error={errors.message}>
                    <textarea
                      rows={5}
                      placeholder={t('support.detailPlaceholder')}
                      className={cn(inputCls(!!errors.message), 'resize-none')}
                      value={form.message}
                      onChange={e => setForm(f => ({ ...f, message: e.target.value }))}
                    />
                    <p className="text-xs text-gray-600 text-right">{form.message.length}/2000</p>
                  </Field>

                  <button
                    type="submit"
                    disabled={status === 'loading'}
                    className="w-full py-4 bg-brand-secondary text-white font-display font-black text-lg rounded-2xl hover:scale-[1.02] active:scale-[0.98] transition-all shadow-[0_0_20px_rgba(0,212,255,0.2)] disabled:opacity-50 flex items-center justify-center gap-3"
                  >
                    {status === 'loading'
                      ? <><Loader2 className="w-5 h-5 animate-spin" /> {t('support.submitting')}</>
                      : <><Send className="w-5 h-5" /> {t('support.submit')}</>}
                  </button>
                </motion.form>
              )}
            </AnimatePresence>
          </div>

          {/* ── FAQ ──────────────────────────────────────────── */}
          <div className="lg:col-span-2 space-y-4">
            <h2 className="text-lg font-display font-black">{t('support.faq')}</h2>
            <div className="space-y-3">
              {FAQS.map((faq, i) => (
                <div key={i} className="bg-brand-surface border border-white/5 rounded-2xl overflow-hidden">
                  <button
                    onClick={() => setOpenFaq(openFaq === i ? null : i)}
                    className="w-full flex items-center justify-between p-4 text-left gap-3"
                  >
                    <span className="text-sm font-medium">{faq[lang].q}</span>
                    <ChevronDown
                      className={cn('w-4 h-4 text-gray-500 shrink-0 transition-transform', openFaq === i && 'rotate-180')}
                    />
                  </button>
                  <AnimatePresence>
                    {openFaq === i && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        className="overflow-hidden"
                      >
                        <p className="px-4 pb-4 text-sm text-gray-400 border-t border-white/5 pt-3">{faq[lang].a}</p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              ))}
            </div>

            {/* Response time badge */}
            <div className="p-4 bg-brand-primary/5 border border-brand-primary/20 rounded-2xl space-y-2">
              <p className="text-xs font-bold text-brand-primary uppercase tracking-widest">{t('support.rt.label')}</p>
              <div className="space-y-1 text-sm">
                <div className="flex justify-between"><span className="text-gray-400">Live Chat</span><span className="font-bold text-green-400">{t('support.rt.live')}</span></div>
                <div className="flex justify-between"><span className="text-gray-400">{t('support.rtLabel.email')}</span><span className="font-bold text-yellow-400">{t('support.rt.email')}</span></div>
                <div className="flex justify-between"><span className="text-gray-400">{t('support.rtLabel.dispute')}</span><span className="font-bold text-orange-400">{t('support.rt.dispute')}</span></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Helpers ────────────────────────────────────────────────────────
const inputCls = (hasError: boolean) =>
  cn('w-full bg-brand-dark border rounded-xl py-3 px-4 text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary/50 transition-all',
    hasError ? 'border-red-500/50' : 'border-white/5');

const Field = ({
  label, required, error, children,
}: {
  label: string; required?: boolean; error?: string; children: React.ReactNode;
}) => (
  <div className="space-y-1.5">
    <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">
      {label}{required && <span className="text-red-400 ml-0.5">*</span>}
    </label>
    {children}
    {error && <p className="text-xs text-red-400">{error}</p>}
  </div>
);

