import React, { useState, useEffect } from 'react';
import { AlertCircle, Loader2, CheckCircle2, Banknote } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../context/AuthContext';
import { useBalance } from '../context/BalanceContext';
import { useLanguage } from '../context/LanguageContext';
import { discord } from '../lib/discord';

const THAI_BANKS = [
  { id: 'KBANK',     name: 'ธนาคารกสิกรไทย (KBANK)' },
  { id: 'SCB',       name: 'ธนาคารไทยพาณิชย์ (SCB)' },
  { id: 'BBL',       name: 'ธนาคารกรุงเทพ (BBL)' },
  { id: 'KTB',       name: 'ธนาคารกรุงไทย (KTB)' },
  { id: 'BAY',       name: 'ธนาคารกรุงศรีอยุธยา (BAY)' },
  { id: 'TTB',       name: 'ธนาคารทหารไทยธนชาต (TTB)' },
  { id: 'CIMB',      name: 'ธนาคารซีไอเอ็มบี (CIMB)' },
  { id: 'GSB',       name: 'ธนาคารออมสิน (GSB)' },
  { id: 'GHB',       name: 'ธนาคารอาคารสงเคราะห์ (GHB)' },
  { id: 'BAAC',      name: 'ธนาคารเพื่อการเกษตร (BAAC)' },
  { id: 'PROMPTPAY', name: 'พร้อมเพย์ (PromptPay)' },
  { id: 'TRUEMONEY', name: 'TrueMoney Wallet' },
  { id: 'RABBIT',    name: 'Rabbit LINE Pay' },
];

const STORAGE_KEY = 'jatkubx_aml_form';
const EMPTY_FORM = {
  fullName: '', bankId: '', accountNumber: '',
  addressLine1: '', addressLine2: '', city: '', postalCode: '',
};

interface WithdrawalFormProps {
  onSuccess?: (amount: number) => void;
}

export default function WithdrawalForm({ onSuccess }: WithdrawalFormProps) {
  const { user } = useAuth();
  const { balance, refreshBalance } = useBalance();
  const { t } = useLanguage();

  const [amount, setAmount] = useState('');
  const [form, setForm] = useState(() => {
    try {
      const s = localStorage.getItem(STORAGE_KEY);
      return s ? { ...EMPTY_FORM, ...JSON.parse(s) } : EMPTY_FORM;
    } catch { return EMPTY_FORM; }
  });
  const [errors, setErrors] = useState<Partial<typeof form & { amount: string }>>({});
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [errMsg, setErrMsg] = useState('');

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(form)); } catch {}
  }, [form]);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm(f => ({ ...f, [k]: e.target.value }));

  const FEE_RATE = 0.015;
  const FEE_FIXED = 10;
  const withdrawAmt = Number(amount) || 0;
  const fee = withdrawAmt * FEE_RATE + FEE_FIXED;
  const youGet = Math.max(0, withdrawAmt - fee);

  function validate() {
    const e: typeof errors = {};
    if (!amount || withdrawAmt <= 0)                   e.amount        = t('withdraw.errAmount');
    if (balance !== null && withdrawAmt > balance)     e.amount        = t('withdraw.errBalance');
    if (!form.fullName.trim())                         e.fullName      = t('withdraw.errName');
    if (!form.bankId)                                  e.bankId        = t('withdraw.errBank');
    if (!form.accountNumber.trim())                    e.accountNumber = t('withdraw.errAccount');
    if (!form.addressLine1.trim())                     e.addressLine1  = t('withdraw.errAddress');
    if (!form.city.trim())                             e.city          = t('withdraw.errCity');
    if (!form.postalCode.trim())                       e.postalCode    = t('withdraw.errPostal');
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!validate() || !user) return;
    setStatus('loading');

    const bankName = THAI_BANKS.find(b => b.id === form.bankId)?.name || form.bankId;

    try {
      const { data: wallet, error: wErr } = await supabase
        .from('wallets').select('balance').eq('user_id', user.id).single();
      if (wErr) throw wErr;

      const newBalance = (wallet?.balance || 0) - withdrawAmt;
      if (newBalance < 0) throw new Error(t('withdraw.errBalance'));

      const { error: upErr } = await supabase
        .from('wallets').update({ balance: newBalance }).eq('user_id', user.id);
      if (upErr) throw upErr;

      await supabase.from('withdrawal_requests').insert([{
        seller_id: user.id,
        amount: withdrawAmt,
        currency: 'THB',
        status: 'pending',
        bank_snapshot: {
          full_name:      form.fullName,
          bank_id:        form.bankId,
          bank_name:      bankName,
          account_number: form.accountNumber,
          address_line1:  form.addressLine1,
          address_line2:  form.addressLine2,
          city:           form.city,
          postal_code:    form.postalCode,
        },
      }]);

      await supabase.from('transactions').insert([{
        user_id:     user.id,
        type:        'Withdraw',
        amount:      withdrawAmt,
        method:      bankName,
        status:      'Completed',
        description: `Withdraw via ${bankName} — ${form.fullName}`,
      }]);

      discord.withdrawalRequest({ amount: withdrawAmt, bank: bankName, name: form.fullName });

      await refreshBalance();
      setStatus('success');
      setAmount('');
      onSuccess?.(withdrawAmt);
    } catch (err: any) {
      setErrMsg(err.message || t('common.error'));
      setStatus('error');
    }
  }

  const inputCls = (hasErr: boolean) => cn(
    'w-full bg-[#0a0a0a] text-white border rounded-xl py-3 px-4 text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary/50 transition-all',
    hasErr ? 'border-red-500/50' : 'border-white/5'
  );

  const accountLabel = form.bankId === 'PROMPTPAY'
    ? t('withdraw.accountPP')
    : (form.bankId === 'TRUEMONEY' || form.bankId === 'RABBIT')
      ? t('withdraw.accountWallet')
      : t('withdraw.accountBank');

  if (status === 'success') {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="flex flex-col items-center text-center p-10 space-y-4"
      >
        <div className="w-16 h-16 bg-green-500/10 rounded-full flex items-center justify-center">
          <CheckCircle2 className="w-8 h-8 text-green-400" />
        </div>
        <h3 className="text-xl font-bold">{t('withdraw.successTitle')}</h3>
        <p className="text-gray-400 text-sm">
          {t('withdraw.successMsg')}
          {' '}<span className="text-brand-primary font-bold">฿{youGet.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
        </p>
        <button onClick={() => setStatus('idle')} className="px-6 py-3 bg-brand-primary text-brand-dark font-bold rounded-xl hover:scale-[1.02] transition-transform">
          {t('withdraw.successBtn')}
        </button>
      </motion.div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <AnimatePresence>
        {status === 'error' && (
          <motion.div
            initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
            className="p-4 bg-red-500/10 border border-red-500/20 rounded-2xl flex items-center gap-3 text-red-400 text-sm"
          >
            <AlertCircle className="w-4 h-4 shrink-0" /> {errMsg}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Amount */}
      <div className="space-y-2">
        <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">{t('withdraw.amountLabel')} *</label>
        <div className="flex gap-2">
          {['100', '500', '1000', '5000'].map(v => (
            <button key={v} type="button" onClick={() => setAmount(v)}
              className={cn('flex-1 py-2 rounded-xl border text-sm font-bold transition-all',
                amount === v ? 'bg-brand-secondary text-white border-brand-secondary' : 'bg-brand-dark border-white/5 text-gray-400 hover:border-white/20')}>
              ฿{v}
            </button>
          ))}
        </div>
        <div className="relative">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 font-bold">฿</span>
          <input type="number" min="1" placeholder={t('withdraw.placeholder')}
            className={cn(inputCls(!!errors.amount), 'pl-8 pr-16')}
            value={amount} onChange={e => setAmount(e.target.value)} />
          {balance !== null && (
            <button type="button" onClick={() => setAmount(String(balance))}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-brand-primary">MAX</button>
          )}
        </div>
        {errors.amount && <p className="text-xs text-red-400">{errors.amount}</p>}

        {withdrawAmt > 0 && (
          <div className="p-4 bg-brand-dark rounded-xl border border-white/5 space-y-1.5 text-sm">
            <div className="flex justify-between text-gray-400">
              <span>{t('withdraw.fee')}</span>
              <span className="text-red-400">-฿{fee.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
            </div>
            <div className="flex justify-between font-bold border-t border-white/5 pt-1.5">
              <span>{t('withdraw.youGet')}</span>
              <span className="text-brand-primary">฿{youGet.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
            </div>
          </div>
        )}
      </div>

      {/* AML Section */}
      <div className="space-y-4 p-5 bg-brand-surface border border-white/5 rounded-2xl">
        <div className="flex items-center gap-2 pb-2 border-b border-white/5">
          <Banknote className="w-4 h-4 text-brand-primary" />
          <h3 className="text-sm font-bold text-gray-300 uppercase tracking-wider">{t('withdraw.amlTitle')}</h3>
        </div>
        <div className="flex items-start gap-3 p-3 bg-yellow-500/10 border border-yellow-500/20 rounded-xl">
          <AlertCircle className="w-4 h-4 text-yellow-400 shrink-0 mt-0.5" />
          <p className="text-xs text-yellow-300">{t('withdraw.amlNote')}</p>
        </div>

        <Field label={t('withdraw.fullName')} error={errors.fullName}>
          <input type="text" placeholder={t('withdraw.namePlaceholder')}
            className={inputCls(!!errors.fullName)} value={form.fullName} onChange={set('fullName')} />
        </Field>

        <Field label={t('withdraw.bank')} error={errors.bankId}>
          <select className={cn(inputCls(!!errors.bankId), 'cursor-pointer')} value={form.bankId} onChange={set('bankId')}>
            <option value="" style={{ backgroundColor: '#0a0a0a', color: '#9ca3af' }}>{t('withdraw.bankDefault')}</option>
            {THAI_BANKS.map(b => (
              <option key={b.id} value={b.id} style={{ backgroundColor: '#0a0a0a', color: '#f3f4f6' }}>{b.name}</option>
            ))}
          </select>
        </Field>

        <Field label={accountLabel} error={errors.accountNumber}>
          <input type="text"
            placeholder={form.bankId === 'PROMPTPAY' ? '0XX-XXX-XXXX' : 'XXX-X-XXXXX-X'}
            className={inputCls(!!errors.accountNumber)}
            value={form.accountNumber} onChange={set('accountNumber')} />
        </Field>

        <Field label={t('withdraw.address')} error={errors.addressLine1}>
          <input type="text" placeholder={t('withdraw.addrPlaceholder')}
            className={inputCls(!!errors.addressLine1)} value={form.addressLine1} onChange={set('addressLine1')} />
          <input type="text" placeholder={t('withdraw.addr2Placeholder')} className={cn(inputCls(false), 'mt-2')}
            value={form.addressLine2} onChange={set('addressLine2')} />
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label={t('withdraw.city')} error={errors.city}>
            <input type="text" placeholder={t('withdraw.cityPlaceholder')}
              className={inputCls(!!errors.city)} value={form.city} onChange={set('city')} />
          </Field>
          <Field label={t('withdraw.postalCode')} error={errors.postalCode}>
            <input type="text" placeholder="10000"
              className={inputCls(!!errors.postalCode)} value={form.postalCode} onChange={set('postalCode')} />
          </Field>
        </div>
      </div>

      <button type="submit" disabled={status === 'loading'}
        className="w-full py-4 bg-brand-secondary text-white font-display font-black text-lg rounded-2xl hover:scale-[1.02] active:scale-[0.98] transition-all shadow-[0_0_20px_rgba(0,212,255,0.2)] disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-3">
        {status === 'loading'
          ? <><Loader2 className="w-5 h-5 animate-spin" /> {t('withdraw.submitting')}</>
          : t('withdraw.submit')}
      </button>
    </form>
  );
}

const Field = ({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) => (
  <div className="space-y-1.5">
    <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">{label} *</label>
    {children}
    {error && <p className="text-xs text-red-400">{error}</p>}
  </div>
);

