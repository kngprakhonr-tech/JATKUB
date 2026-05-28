import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Wallet as WalletIcon,
  ArrowUpRight,
  ArrowDownLeft,
  History,
  ShieldCheck,
  CreditCard,
  QrCode,
  Banknote,
  Bitcoin,
  Lock,
  AlertCircle,
  CheckCircle2,
  TrendingUp,
  BarChart3,
  Settings,
  HelpCircle,
  Loader2,
  ShoppingCart,
  Search,
  Filter,
  Download,
  Copy,
  Clock,
  ChevronRight,
  Building2,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import generatePayload from 'promptpay-qr';
import { cn } from '../lib/utils';
import { supabase } from '../lib/supabaseClient';
import { useBalance } from '../context/BalanceContext';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import WithdrawalForm from '../components/WithdrawalForm';
import { discord } from '../lib/discord';
import { notify } from '../lib/notifications';

interface RawTx {
  id: string;
  type: string;
  amount: number;
  method: string | null;
  status: string;
  description: string | null;
  created_at: string;
}

const TX_TYPE_CFG: Record<string, { labelKey: string; icon: any; color: string; bg: string; sign: string }> = {
  Deposit:  { labelKey: 'tx.deposit',  icon: ArrowDownLeft, color: 'text-green-400',    bg: 'bg-green-500/10',     sign: '+' },
  Withdraw: { labelKey: 'tx.withdraw', icon: ArrowUpRight,  color: 'text-red-400',       bg: 'bg-red-500/10',       sign: '-' },
  Purchase: { labelKey: 'tx.purchase', icon: ShoppingCart,  color: 'text-yellow-400',    bg: 'bg-yellow-500/10',    sign: '-' },
  Payout:   { labelKey: 'tx.payout',  icon: TrendingUp,    color: 'text-brand-primary', bg: 'bg-brand-primary/10', sign: '+' },
};

const TX_STATUS_CFG: Record<string, { labelKey: string; cls: string }> = {
  Completed: { labelKey: 'txStatus.completed', cls: 'bg-green-500/10 text-green-400' },
  Pending:   { labelKey: 'txStatus.pending',   cls: 'bg-yellow-500/10 text-yellow-400' },
  Rejected:  { labelKey: 'txStatus.rejected',  cls: 'bg-red-500/10 text-red-400' },
  Failed:    { labelKey: 'txStatus.failed',    cls: 'bg-red-500/10 text-red-400' },
};

const TX_FILTER_KEYS = [
  { key: 'all',      labelKey: 'tx.all' },
  { key: 'Deposit',  labelKey: 'tx.deposit' },
  { key: 'Withdraw', labelKey: 'tx.withdraw' },
  { key: 'Purchase', labelKey: 'tx.purchase' },
];

export default function WalletPage() {
  const { balance, refreshBalance } = useBalance();
  const { user } = useAuth();
  const { t, lang } = useLanguage();

  const fmtTxDate = (iso: string) => {
    const d = new Date(iso);
    const diff = Date.now() - d.getTime();
    if (diff < 60000)    return t('time.justNow');
    if (diff < 3600000)  return `${Math.floor(diff / 60000)} ${t('time.minAgo')}`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)} ${t('time.hrAgo')}`;
    return d.toLocaleDateString(lang === 'th' ? 'th-TH' : 'en-GB', { day: 'numeric', month: 'short', year: '2-digit', hour: '2-digit', minute: '2-digit' });
  };
  const [activeTab, setActiveTab] = useState<'deposit' | 'withdraw' | 'transactions'>('deposit');
  const [selectedMethod, setSelectedMethod] = useState('card');
  const [amount, setAmount] = useState('');
  const [transactions, setTransactions] = useState<RawTx[]>([]);
  const [txSearch, setTxSearch] = useState('');
  const [txTypeFilter, setTxTypeFilter] = useState('all');
  const [txShowFilter, setTxShowFilter] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isProcessing, setIsProcessing] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);
  // Deposit flow state
  const [depositStep, setDepositStep] = useState<1 | 2 | 3>(1);
  const [reference, setReference] = useState('');
  const [pendingDeposits, setPendingDeposits] = useState<any[]>([]);
  const [copied, setCopied] = useState(false);

  const BANK_INFO = {
    promptpay: '094-761-3327',
    bank: 'ธนาคารกรุงไทย (Krungthai)',
    accountName: 'ระพีวิชญ กงประโคน',
    accountNumber: '316-0-82109-9',
  };

  const DEPOSIT_METHODS = [
    { id: 'qr',     name: 'QR PromptPay',  icon: QrCode,     behavior: 'scan',    instruction: t('wallet.instrQR') },
    { id: 'card',   name: 'Credit/Debit',  icon: CreditCard, behavior: 'input',   instruction: t('wallet.instrCard') },
    { id: 'true',   name: 'TrueMoney',     icon: Banknote,   behavior: 'phone',   instruction: t('wallet.instrTrue') },
    { id: 'crypto', name: 'Crypto',        icon: Bitcoin,    behavior: 'address', instruction: t('wallet.instrCrypto') },
  ];

  useEffect(() => {
    fetchTransactions();
    fetchBalance();
    fetchPendingDeposits();
  }, [user]);

  useEffect(() => {
    if (statusMessage) {
      const timer = setTimeout(() => setStatusMessage(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [statusMessage]);

  async function fetchBalance() {
    try {
      await refreshBalance();
    } catch (err) {
      console.error('Unexpected error:', err);
    } finally {
      setIsLoading(false);
    }
  }

  async function fetchTransactions() {
    if (!user) return;
    try {
      const { data, error } = await supabase
        .from('transactions')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });
      if (error) { console.error('Error fetching transactions:', error); setTransactions([]); }
      else setTransactions((data || []) as RawTx[]);
    } catch (err) {
      console.error('Unexpected error fetching transactions:', err);
      setTransactions([]);
    }
  }

  async function fetchPendingDeposits() {
    if (!user) return;
    const { data } = await supabase
      .from('deposit_requests')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(5);
    setPendingDeposits(data || []);
  }

  async function submitDepositRequest() {
    if (!amount || Number(amount) <= 0 || !user) return;
    setIsProcessing(true);
    try {
      const { error } = await supabase.from('deposit_requests').insert([{
        user_id: user.id,
        amount: Number(amount),
        reference: reference.trim() || null,
        status: 'pending',
      }]);
      if (error) throw error;
      notify(user.id, {
        title: '📋 แจ้งโอนเงินแล้ว',
        body: `รอแอดมินตรวจสอบ ฿${Number(amount).toLocaleString()} · ref: ${reference || '-'}`,
        type: 'info',
        link: '/wallet',
      });
      discord.depositFunds({ amount: Number(amount), method: 'BankTransfer', email: user.email ?? user.id.slice(0, 8) });
      await fetchPendingDeposits();
      setDepositStep(3);
      setAmount('');
      setReference('');
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err.message });
    } finally {
      setIsProcessing(false);
    }
  }

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  async function handleDeposit() {
    if (!amount || isNaN(Number(amount)) || Number(amount) <= 0) {
      setStatusMessage({ type: 'error', text: t('wallet.errAmount') });
      return;
    }
    if (!user) return;

    setIsProcessing(true);
    const depositAmount = Number(amount);
    const method = DEPOSIT_METHODS.find(m => m.id === selectedMethod)?.name || 'Unknown';

    try {
      let { data, error: fetchError } = await supabase
        .from('wallets')
        .select('balance')
        .eq('user_id', user.id)
        .single();

      if (fetchError && fetchError.code === 'PGRST116') {
        // ถ้าไม่พบข้อมูล ให้สร้างกระเป๋าเงินใหม่ให้ผู้ใช้
        const { data: newData, error: insertError } = await supabase
          .from('wallets')
          .insert([{ user_id: user.id, balance: 0 }])
          .select('balance')
          .single();

        if (insertError) throw insertError;
        data = newData;
      } else if (fetchError) {
        console.error('Deposit fetch error:', fetchError);
        throw fetchError;
      }

      const newBalance = (data?.balance || 0) + depositAmount;

      // Update Balance
      const { error: updateError } = await supabase
        .from('wallets')
        .update({ balance: newBalance })
        .eq('user_id', user.id);

      if (updateError) {
        console.error('Deposit update error:', updateError);
        throw updateError;
      }

      // Record Transaction
      const { error: insertError } = await supabase.from('transactions').insert([{
        user_id: user.id,
        type: 'Deposit',
        amount: depositAmount,
        method: method,
        status: 'Completed',
        description: `Deposit via ${method}`
      }]);

      if (insertError) {
        console.error('Deposit insert error details:', JSON.stringify(insertError, null, 2));
        throw insertError;
      }

      refreshBalance();
      fetchTransactions();
      discord.depositFunds({ amount: depositAmount, method, email: user.email ?? user.id.slice(0, 8) });
      notify(user.id, {
        title: 'ฝากเงินเรียบร้อย',
        body: `฿${depositAmount.toLocaleString()} ผ่านช่องทาง ${method}`,
        type: 'success',
        link: '/wallet',
      });
      setStatusMessage({ type: 'success', text: `${t('wallet.depositOk')}: ฿${newBalance.toLocaleString()}` });
      setAmount('');
    } catch (error: any) {
      console.error('Deposit full error details:', JSON.stringify(error, null, 2));
      setStatusMessage({ type: 'error', text: `${t('wallet.errGeneral')}: ${error.message || ''}` });
    } finally {
      setIsProcessing(false);
    }
  }

  async function handleWithdraw() {
    if (!amount || isNaN(Number(amount)) || Number(amount) <= 0) {
      setStatusMessage({ type: 'error', text: t('wallet.errAmount') });
      return;
    }
    if (!validateAml()) {
      setStatusMessage({ type: 'error', text: t('wallet.errAml') });
      return;
    }
    if (!user) return;

    const withdrawAmount = Number(amount);
    const fee = withdrawAmount * 0.015 + 10;
    const method = THAI_BANKS.find(b => b.id === amlForm.bankId)?.name || amlForm.bankId;

    if (balance !== null && withdrawAmount > balance) {
      setStatusMessage({ type: 'error', text: t('wallet.errBalance') });
      return;
    }

    setIsProcessing(true);

    try {
      let { data, error: fetchError } = await supabase
        .from('wallets')
        .select('balance')
        .eq('user_id', user.id)
        .single();

      if (fetchError && fetchError.code === 'PGRST116') {
        // ถ้าไม่พบข้อมูล ให้สร้างกระเป๋าเงินใหม่ให้ผู้ใช้ (ยอดเป็น 0)
        const { data: newData, error: insertError } = await supabase
          .from('wallets')
          .insert([{ user_id: user.id, balance: 0 }])
          .select('balance')
          .single();

        if (insertError) throw insertError;
        data = newData;
      } else if (fetchError) {
        throw fetchError;
      }

      const newBalance = (data?.balance || 0) - withdrawAmount;

      if (newBalance < 0) {
        setStatusMessage({ type: 'error', text: t('wallet.errBalance') });
        setIsProcessing(false);
        return;
      }

      // Update Balance
      const { error: updateError } = await supabase
        .from('wallets')
        .update({ balance: newBalance })
        .eq('user_id', user.id);

      if (updateError) throw updateError;

      // Record Transaction + AML snapshot
      const { error: insertError } = await supabase.from('transactions').insert([{
        user_id:     user.id,
        type:        'Withdraw',
        amount:      withdrawAmount,
        method:      method,
        status:      'Pending',
        description: `ถอนเงินผ่าน ${method} — ${amlForm.fullName} เลขบัญชี ${amlForm.accountNumber.slice(-4).padStart(amlForm.accountNumber.length, '•')}`,
      }]);

      if (insertError) {
        console.error('Withdraw insert error details:', JSON.stringify(insertError, null, 2));
        throw insertError;
      }

      // Save withdrawal request with AML data
      await supabase.from('withdrawal_requests').insert([{
        seller_id:   user.id,
        amount:      withdrawAmount,
        currency:    'THB',
        status:      'pending',
        bank_snapshot: {
          full_name:      amlForm.fullName,
          bank_id:        amlForm.bankId,
          bank_name:      method,
          account_number: amlForm.accountNumber,
          address_line1:  amlForm.addressLine1,
          address_line2:  amlForm.addressLine2,
          city:           amlForm.city,
          postal_code:    amlForm.postalCode,
        },
      }]);

      refreshBalance();
      fetchTransactions();
      notify(user.id, {
        title: 'ถอนเงินสำเร็จ',
        body: `฿${withdrawAmount.toLocaleString()} — กำลังดำเนินการโอนเข้าบัญชี`,
        type: 'success',
        link: '/wallet',
      });
      setStatusMessage({ type: 'success', text: `${t('wallet.withdrawOk')} ฿${(withdrawAmount - fee).toLocaleString()} ${t('wallet.afterFee')}` });
      setAmount('');
    } catch (error: any) {
      console.error('Withdrawal error details:', JSON.stringify(error, null, 2));
      setStatusMessage({ type: 'error', text: `${t('wallet.errGeneral')}: ${error.message || ''}` });
    } finally {
      setIsProcessing(false);
    }
  }

  // ── AML Withdrawal form state ──
  const THAI_BANKS = [
    { id: 'KBANK', name: 'ธนาคารกสิกรไทย (KBANK)' },
    { id: 'SCB',   name: 'ธนาคารไทยพาณิชย์ (SCB)' },
    { id: 'BBL',   name: 'ธนาคารกรุงเทพ (BBL)' },
    { id: 'KTB',   name: 'ธนาคารกรุงไทย (KTB)' },
    { id: 'BAY',   name: 'ธนาคารกรุงศรีอยุธยา (BAY)' },
    { id: 'TTB',   name: 'ธนาคารทหารไทยธนชาต (TTB)' },
    { id: 'CIMB',  name: 'ธนาคารซีไอเอ็มบี (CIMB)' },
    { id: 'GSB',   name: 'ธนาคารออมสิน (GSB)' },
    { id: 'GHB',   name: 'ธนาคารอาคารสงเคราะห์ (GHB)' },
    { id: 'BAAC',  name: 'ธนาคารเพื่อการเกษตร (BAAC)' },
    { id: 'PROMPTPAY', name: 'พร้อมเพย์ (PromptPay)' },
    { id: 'TRUEMONEY', name: 'TrueMoney Wallet' },
    { id: 'RABBIT',    name: 'Rabbit LINE Pay' },
  ];

  const AML_STORAGE_KEY = 'jatkubx_aml_form';
  const [amlForm, setAmlForm] = useState(() => {
    try {
      const saved = localStorage.getItem(AML_STORAGE_KEY);
      if (saved) return JSON.parse(saved);
    } catch {}
    return { fullName: '', bankId: '', accountNumber: '', addressLine1: '', addressLine2: '', city: '', postalCode: '' };
  });

  useEffect(() => {
    try { localStorage.setItem(AML_STORAGE_KEY, JSON.stringify(amlForm)); } catch {}
  }, [amlForm]);
  const [amlErrors, setAmlErrors] = useState<Partial<typeof amlForm>>({});

  const validateAml = () => {
    const e: Partial<typeof amlForm> = {};
    if (!amlForm.fullName.trim())      e.fullName      = 'กรุณากรอกชื่อ-นามสกุลจริง';
    if (!amlForm.bankId)               e.bankId        = 'กรุณาเลือกธนาคาร';
    if (!amlForm.accountNumber.trim()) e.accountNumber = 'กรุณากรอกเลขบัญชี';
    if (!amlForm.addressLine1.trim())  e.addressLine1  = 'กรุณากรอกที่อยู่';
    if (!amlForm.city.trim())          e.city          = 'กรุณากรอกเมือง/จังหวัด';
    if (!amlForm.postalCode.trim())    e.postalCode    = 'กรุณากรอกรหัสไปรษณีย์';
    setAmlErrors(e);
    return Object.keys(e).length === 0;
  };

  return (
    <div className="flex min-h-screen pt-16 bg-brand-dark">
      {/* Mobile Tabs */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-brand-surface border-t border-white/10 flex">
        {[
          { key: 'deposit',      label: 'เติมเงิน',   icon: ArrowDownLeft },
          { key: 'withdraw',     label: 'ถอนเงิน',   icon: ArrowUpRight },
          { key: 'transactions', label: 'ประวัติ',    icon: History },
        ].map(({ key, label, icon: Icon }) => (
          <button key={key} onClick={() => setActiveTab(key as any)}
            className={cn('flex-1 flex flex-col items-center gap-1 py-3 text-[10px] font-bold transition-colors',
              activeTab === key ? 'text-brand-primary' : 'text-gray-500')}>
            <Icon className="w-5 h-5" />
            {label}
          </button>
        ))}
      </div>

      {/* Sidebar */}
      <div className="w-64 border-r border-white/5 bg-brand-surface/50 hidden md:flex flex-col p-6 space-y-8">
        <div className="flex items-center gap-3 px-2">
          <div className="w-10 h-10 bg-brand-primary/20 rounded-xl flex items-center justify-center">
            <ShieldCheck className="text-brand-primary w-6 h-6" />
          </div>
          <div>
            <h3 className="font-bold text-sm">Neon Bastion</h3>
            <p className="text-[10px] text-brand-primary font-bold uppercase tracking-widest">Verified Account</p>
          </div>
        </div>

        <div className="space-y-2">
          <button
            onClick={() => setActiveTab('deposit')}
            className={cn(
              "w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all font-medium text-sm",
              (activeTab === 'deposit' || activeTab === 'withdraw') ? "bg-brand-primary/10 text-brand-primary border border-brand-primary/20" : "text-gray-400 hover:bg-white/5"
            )}
          >
            <WalletIcon className="w-5 h-5" />
            {t('nav.wallet')}
          </button>
          <button
            onClick={() => setActiveTab('transactions')}
            className={cn(
              "w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all font-medium text-sm",
              activeTab === 'transactions' ? "bg-brand-primary/10 text-brand-primary border border-brand-primary/20" : "text-gray-400 hover:bg-white/5"
            )}
          >
            <History className="w-5 h-5" />
            {t('wallet.history')}
          </button>
          <Link to="/sales-history" className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-gray-400 hover:bg-white/5 transition-all font-medium text-sm">
            <BarChart3 className="w-5 h-5" />
            {t('wallet.salesHistory')}
          </Link>
          <Link to="/profile" className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-gray-400 hover:bg-white/5 transition-all font-medium text-sm">
            <Lock className="w-5 h-5" />
            {t('wallet.security2')}
          </Link>
        </div>

        <div className="mt-auto space-y-2">
          <Link to="/profile" className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-gray-400 hover:bg-white/5 transition-all font-medium text-sm">
            <Settings className="w-5 h-5" />
            {t('wallet.settings')}
          </Link>
          <Link to="/support" className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-gray-400 hover:bg-white/5 transition-all font-medium text-sm">
            <HelpCircle className="w-5 h-5" />
            {t('sidebar.support')}
          </Link>
          <div className="pt-4">
            <button
              onClick={() => setActiveTab('deposit')}
              className="w-full py-3 bg-brand-primary text-brand-dark font-bold rounded-xl hover:scale-[1.02] transition-transform"
            >
              {t('wallet.depositFunds')}
            </button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 p-4 md:p-8 overflow-y-auto pb-24 md:pb-8">
        <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-3 gap-6 md:gap-8">

          <div className="lg:col-span-2 space-y-8">
            {/* Header */}
            <div className="space-y-2">
              <h1 className="text-4xl font-display font-black">
                {activeTab === 'deposit' ? t('wallet.depositTitle') : activeTab === 'withdraw' ? t('wallet.withdrawTitle') : t('wallet.history')}
              </h1>
              <p className="text-gray-400">
                {activeTab === 'deposit' ? t('wallet.depositSub') :
                 activeTab === 'withdraw' ? t('wallet.withdrawSub') :
                 t('wallet.historySub')}
              </p>
            </div>

            {/* Status Message */}
            <AnimatePresence>
              {statusMessage && (
                <motion.div
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className={cn(
                    "p-4 rounded-2xl border flex items-center gap-3",
                    statusMessage.type === 'success' ? "bg-green-500/10 border-green-500/20 text-green-500" : "bg-red-500/10 border-red-500/20 text-red-500"
                  )}
                >
                  {statusMessage.type === 'success' ? <CheckCircle2 className="w-5 h-5" /> : <AlertCircle className="w-5 h-5" />}
                  <p className="text-sm font-bold">{statusMessage.text}</p>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Withdraw UI — full WithdrawalForm component */}
            {activeTab === 'withdraw' && (
              <WithdrawalForm onSuccess={() => { fetchTransactions(); setActiveTab('transactions'); }} />
            )}

            {/* Deposit UI — 3 Step Flow */}
            {activeTab === 'deposit' && (
              <div className="space-y-6">

                {/* Step indicator */}
                <div className="flex items-center gap-2">
                  {[1, 2, 3].map(s => (
                    <div key={s} className="flex items-center gap-2">
                      <div className={cn(
                        'w-7 h-7 rounded-full flex items-center justify-center text-xs font-black transition-all',
                        depositStep === s ? 'bg-brand-primary text-brand-dark' :
                        depositStep > s  ? 'bg-green-500 text-white' : 'bg-white/10 text-gray-500'
                      )}>
                        {depositStep > s ? '✓' : s}
                      </div>
                      <span className={cn('text-xs font-bold hidden sm:block', depositStep === s ? 'text-white' : 'text-gray-500')}>
                        {s === 1 ? 'เลือกจำนวน' : s === 2 ? 'โอนเงิน' : 'แจ้งโอน'}
                      </span>
                      {s < 3 && <div className="w-8 h-px bg-white/10" />}
                    </div>
                  ))}
                </div>

                <AnimatePresence mode="wait">

                  {/* Step 1 — เลือกจำนวน */}
                  {depositStep === 1 && (
                    <motion.div key="step1" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="space-y-5">
                      <h3 className="font-bold text-lg">ต้องการเติมเงินเท่าไหร่?</h3>
                      <div className="grid grid-cols-4 gap-3">
                        {['100', '300', '500', '1000', '2000', '5000', '10000', '20000'].map(val => (
                          <button key={val} onClick={() => setAmount(val)}
                            className={cn('py-3.5 rounded-2xl border font-display font-black text-base transition-all',
                              amount === val
                                ? 'bg-brand-primary text-brand-dark border-brand-primary shadow-[0_0_20px_rgba(0,255,136,0.2)]'
                                : 'bg-brand-surface border-white/5 hover:border-white/15')}>
                            ฿{Number(val).toLocaleString()}
                          </button>
                        ))}
                      </div>
                      <div className="relative">
                        <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500 font-bold">฿</span>
                        <input type="number" placeholder="กรอกจำนวนที่ต้องการ..." value={amount} onChange={e => setAmount(e.target.value)}
                          className="w-full bg-brand-surface border border-white/5 rounded-2xl py-4 pl-10 pr-4 text-lg font-medium focus:outline-none focus:ring-2 focus:ring-brand-primary/50 transition-all" />
                      </div>
                      <button onClick={() => { if (Number(amount) > 0) setDepositStep(2); }} disabled={!amount || Number(amount) <= 0}
                        className="w-full py-4 bg-brand-primary text-brand-dark font-display font-black text-lg rounded-2xl hover:scale-[1.01] active:scale-[0.99] transition-all shadow-[0_0_24px_rgba(0,255,136,0.2)] disabled:opacity-40 flex items-center justify-center gap-2">
                        ดำเนินการต่อ <ChevronRight className="w-5 h-5" />
                      </button>
                    </motion.div>
                  )}

                  {/* Step 2 — แสดงเลขบัญชี + QR */}
                  {depositStep === 2 && (() => {
                    const qrPayload = generatePayload(BANK_INFO.promptpay.replace(/-/g, ''), { amount: Number(amount) });
                    return (
                      <motion.div key="step2" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="space-y-5">
                        <div className="flex items-center justify-between">
                          <h3 className="font-bold text-lg">สแกนจ่าย / โอนเงิน</h3>
                          <span className="text-3xl font-display font-black text-brand-primary">฿{Number(amount).toLocaleString()}</span>
                        </div>

                        {/* QR Code card */}
                        <div className="bg-white rounded-3xl p-6 flex flex-col items-center gap-4">
                          <div className="text-center">
                            <p className="text-gray-500 text-xs font-bold uppercase tracking-widest mb-1">Thai QR Payment · PromptPay</p>
                            <p className="text-gray-800 font-display font-black text-sm">{BANK_INFO.accountName}</p>
                          </div>
                          <div className="p-3 bg-white rounded-2xl border-2 border-gray-100 shadow-inner">
                            <QRCodeSVG
                              value={qrPayload}
                              size={200}
                              bgColor="#ffffff"
                              fgColor="#0a0a0a"
                              level="M"
                            />
                          </div>
                          <div className="text-center space-y-0.5">
                            <p className="text-gray-500 text-xs">จำนวนเงินในคิวอาร์โค้ด</p>
                            <p className="text-2xl font-display font-black text-gray-900">฿{Number(amount).toLocaleString()}</p>
                          </div>
                        </div>

                        {/* Bank details */}
                        <div className="bg-brand-surface border border-white/10 rounded-3xl p-5 space-y-4">
                          <p className="text-[10px] text-gray-500 uppercase tracking-widest font-bold">หรือโอนผ่านบัญชีธนาคาร</p>

                          {/* PromptPay */}
                          <div className="flex items-center gap-4">
                            <div className="w-10 h-10 rounded-xl bg-brand-primary/10 flex items-center justify-center shrink-0">
                              <QrCode className="w-5 h-5 text-brand-primary" />
                            </div>
                            <div className="flex-1">
                              <p className="text-[10px] text-gray-500 uppercase tracking-wider font-bold">PromptPay</p>
                              <p className="text-lg font-display font-black tracking-widest">{BANK_INFO.promptpay}</p>
                            </div>
                            <button onClick={() => copyToClipboard(BANK_INFO.promptpay)}
                              className="p-2.5 bg-brand-primary/10 border border-brand-primary/20 rounded-xl hover:bg-brand-primary/20 transition-colors">
                              {copied ? <CheckCircle2 className="w-4 h-4 text-green-400" /> : <Copy className="w-4 h-4 text-brand-primary" />}
                            </button>
                          </div>

                          <div className="border-t border-white/5" />

                          {/* Bank account */}
                          <div className="flex items-center gap-4">
                            <div className="w-10 h-10 rounded-xl bg-brand-secondary/10 flex items-center justify-center shrink-0">
                              <Building2 className="w-5 h-5 text-brand-secondary" />
                            </div>
                            <div className="flex-1">
                              <p className="text-[10px] text-gray-500 uppercase tracking-wider font-bold">{BANK_INFO.bank}</p>
                              <p className="font-bold text-sm">{BANK_INFO.accountName}</p>
                              <p className="text-lg font-display font-black tracking-widest mt-0.5">{BANK_INFO.accountNumber}</p>
                            </div>
                            <button onClick={() => copyToClipboard(BANK_INFO.accountNumber)}
                              className="p-2.5 bg-brand-secondary/10 border border-brand-secondary/20 rounded-xl hover:bg-brand-secondary/20 transition-colors">
                              {copied ? <CheckCircle2 className="w-4 h-4 text-green-400" /> : <Copy className="w-4 h-4 text-brand-secondary" />}
                            </button>
                          </div>
                        </div>

                        <div className="flex items-start gap-3 p-4 bg-yellow-500/5 border border-yellow-500/20 rounded-2xl text-sm text-yellow-300">
                          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                          <span>โอนเงินให้ตรงจำนวน <strong>฿{Number(amount).toLocaleString()}</strong> พอดี เพื่อให้แอดมินตรวจสอบได้ง่าย</span>
                        </div>

                        <button onClick={() => setDepositStep(3)}
                          className="w-full py-4 bg-brand-primary text-brand-dark font-display font-black text-lg rounded-2xl hover:scale-[1.01] transition-all shadow-[0_0_24px_rgba(0,255,136,0.2)] flex items-center justify-center gap-2">
                          โอนแล้ว แจ้งชำระเงิน <ChevronRight className="w-5 h-5" />
                        </button>
                        <button onClick={() => setDepositStep(1)} className="w-full text-sm text-gray-500 hover:text-gray-300 transition-colors">← ย้อนกลับ</button>
                      </motion.div>
                    );
                  })()}

                  {/* Step 3 — กรอกอ้างอิง + Submit */}
                  {depositStep === 3 && (
                    <motion.div key="step3" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="space-y-5">
                      <h3 className="font-bold text-lg">แจ้งโอนเงิน</h3>

                      {pendingDeposits.some(d => d.status === 'pending') ? (
                        /* แสดง pending ที่รออยู่ */
                        <div className="space-y-3">
                          <div className="flex items-center gap-3 p-4 bg-yellow-500/5 border border-yellow-500/20 rounded-2xl text-sm text-yellow-300">
                            <Clock className="w-5 h-5 shrink-0" />
                            <span>มีคำขอรออยู่ — แอดมินกำลังตรวจสอบ อาจใช้เวลา 5–30 นาที</span>
                          </div>
                          {pendingDeposits.filter(d => d.status === 'pending').map(d => (
                            <div key={d.id} className="flex items-center justify-between p-4 bg-brand-surface border border-yellow-500/15 rounded-2xl">
                              <div>
                                <p className="font-bold">฿{Number(d.amount).toLocaleString()}</p>
                                <p className="text-xs text-gray-500 mt-0.5">ref: {d.reference || '—'} · {new Date(d.created_at).toLocaleString('th-TH', { hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'short' })}</p>
                              </div>
                              <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-yellow-500/10 border border-yellow-500/20 text-yellow-400">⏳ รอตรวจสอบ</span>
                            </div>
                          ))}
                          <button onClick={() => { setDepositStep(1); fetchPendingDeposits(); }} className="w-full py-3 text-sm font-bold bg-white/5 border border-white/10 rounded-2xl hover:bg-white/10 transition-colors">
                            + เพิ่มคำขอใหม่
                          </button>
                        </div>
                      ) : (
                        /* ฟอร์มแจ้งโอน */
                        <div className="space-y-4">
                          <div className="p-4 bg-brand-surface border border-white/5 rounded-2xl space-y-2 text-sm">
                            <div className="flex justify-between">
                              <span className="text-gray-500">จำนวนเงิน</span>
                              <span className="font-bold text-brand-primary">฿{Number(amount).toLocaleString()}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-gray-500">สถานะ</span>
                              <span className="font-bold text-yellow-400">รอการยืนยัน</span>
                            </div>
                          </div>

                          <div className="space-y-2">
                            <label className="text-xs font-bold text-gray-500 uppercase tracking-wider ml-1">เลขอ้างอิงการโอน (6 หลักท้าย หรือ ref)</label>
                            <input
                              type="text"
                              value={reference}
                              onChange={e => setReference(e.target.value)}
                              placeholder="เช่น 123456 หรือ ref ที่ธนาคารให้"
                              className="w-full bg-brand-surface border border-white/5 rounded-2xl py-4 px-5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-brand-primary/50 transition-all"
                            />
                            <p className="text-xs text-gray-600 ml-1">* ไม่บังคับ แต่ช่วยให้แอดมินยืนยันได้เร็วขึ้น</p>
                          </div>

                          <button onClick={submitDepositRequest} disabled={isProcessing}
                            className="w-full py-4 bg-brand-primary text-brand-dark font-display font-black text-lg rounded-2xl hover:scale-[1.01] active:scale-[0.99] transition-all shadow-[0_0_24px_rgba(0,255,136,0.2)] disabled:opacity-50 flex items-center justify-center gap-2">
                            {isProcessing ? <Loader2 className="w-5 h-5 animate-spin" /> : <CheckCircle2 className="w-5 h-5" />}
                            แจ้งโอนเงิน ฿{Number(amount).toLocaleString()}
                          </button>
                          <button onClick={() => setDepositStep(2)} className="w-full text-sm text-gray-500 hover:text-gray-300 transition-colors">← ย้อนกลับ</button>
                        </div>
                      )}
                    </motion.div>
                  )}

                </AnimatePresence>

                {/* ประวัติคำขอเติมเงิน */}
                {pendingDeposits.length > 0 && depositStep === 1 && (
                  <div className="space-y-2 pt-2 border-t border-white/5">
                    <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">คำขอเติมเงินล่าสุด</p>
                    {pendingDeposits.slice(0, 3).map(d => (
                      <div key={d.id} className="flex items-center justify-between p-3 bg-brand-surface border border-white/5 rounded-xl text-sm">
                        <div>
                          <p className="font-bold">฿{Number(d.amount).toLocaleString()}</p>
                          <p className="text-xs text-gray-500">{new Date(d.created_at).toLocaleString('th-TH', { hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'short' })}</p>
                        </div>
                        <span className={cn('text-[10px] font-bold px-2 py-0.5 rounded-full border',
                          d.status === 'approved' ? 'bg-green-500/10 border-green-500/20 text-green-400' :
                          d.status === 'rejected' ? 'bg-red-500/10 border-red-500/20 text-red-400' :
                          'bg-yellow-500/10 border-yellow-500/20 text-yellow-400'
                        )}>
                          {d.status === 'approved' ? '✅ อนุมัติแล้ว' : d.status === 'rejected' ? '❌ ปฏิเสธ' : '⏳ รอตรวจสอบ'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Transactions List */}
            {activeTab === 'transactions' && (() => {
              const totalDeposit  = transactions.filter(t => t.type === 'Deposit'  && t.status === 'Completed').reduce((s, t) => s + t.amount, 0);
              const totalWithdraw = transactions.filter(t => t.type === 'Withdraw' && t.status === 'Completed').reduce((s, t) => s + t.amount, 0);
              const totalSpent    = transactions.filter(t => t.type === 'Purchase' && t.status === 'Completed').reduce((s, t) => s + t.amount, 0);
              const totalPayout   = transactions.filter(t => t.type === 'Payout'   && t.status === 'Completed').reduce((s, t) => s + t.amount, 0);

              const filtered = transactions.filter(t => {
                const matchType = txTypeFilter === 'all' || t.type === txTypeFilter;
                const matchSearch = !txSearch ||
                  (t.description || '').toLowerCase().includes(txSearch.toLowerCase()) ||
                  (t.method || '').toLowerCase().includes(txSearch.toLowerCase()) ||
                  t.type.toLowerCase().includes(txSearch.toLowerCase());
                return matchType && matchSearch;
              });

              const exportCSV = () => {
                const rows = filtered.map(t => [
                  t.id, t.type, t.amount, t.method || '', t.status,
                  t.description || '', new Date(t.created_at).toLocaleString('th-TH'),
                ]);
                const csv = [['ID','Type','Amount','Method','Status','Description','Date'], ...rows]
                  .map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
                const a = Object.assign(document.createElement('a'), {
                  href: URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' })),
                  download: `transactions-${new Date().toISOString().slice(0,10)}.csv`,
                });
                a.click();
              };

              return (
                <div className="space-y-5">
                  {/* Stats */}
                  <div className="grid grid-cols-2 gap-3">
                    {[
                      { label: 'ฝากรวม',       value: totalDeposit,  icon: ArrowDownLeft, color: 'text-green-400',      bg: 'bg-green-500/10' },
                      { label: 'ถอนรวม',        value: totalWithdraw, icon: ArrowUpRight,  color: 'text-red-400',         bg: 'bg-red-500/10' },
                      { label: 'ซื้อรวม',       value: totalSpent,    icon: ShoppingCart,  color: 'text-yellow-400',      bg: 'bg-yellow-500/10' },
                      { label: 'รับจากการขาย',  value: totalPayout,   icon: TrendingUp,    color: 'text-brand-primary',   bg: 'bg-brand-primary/10' },
                    ].map(s => (
                      <div key={s.label} className="bg-brand-surface border border-white/5 rounded-2xl p-4 space-y-2">
                        <div className={cn('w-8 h-8 rounded-xl flex items-center justify-center', s.bg)}>
                          <s.icon className={cn('w-4 h-4', s.color)} />
                        </div>
                        <p className={cn('text-xl font-display font-black', s.color)}>
                          ฿{s.value.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                        </p>
                        <p className="text-[11px] text-gray-500">{s.label}</p>
                      </div>
                    ))}
                  </div>

                  {/* Search + filter + export */}
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                      <input
                        type="text" placeholder={t('common.search') + '...'}
                        value={txSearch} onChange={e => setTxSearch(e.target.value)}
                        className="w-full bg-brand-surface border border-white/10 rounded-xl py-2.5 pl-10 pr-4 text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                      />
                    </div>
                    <button onClick={() => setTxShowFilter(v => !v)}
                      className={cn('flex items-center gap-1.5 px-3 py-2.5 border rounded-xl text-sm font-bold transition-all',
                        txShowFilter ? 'bg-brand-primary/10 border-brand-primary/30 text-brand-primary' : 'bg-white/5 border-white/10 text-gray-400 hover:bg-white/10')}>
                      <Filter className="w-4 h-4" />
                    </button>
                    <button onClick={exportCSV} disabled={filtered.length === 0}
                      className="flex items-center gap-1.5 px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm font-bold hover:bg-white/10 transition-colors disabled:opacity-40">
                      <Download className="w-4 h-4" />
                    </button>
                  </div>

                  <AnimatePresence>
                    {txShowFilter && (
                      <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}
                        className="flex gap-2 flex-wrap overflow-hidden">
                        {TX_FILTER_KEYS.map(f => (
                          <button key={f.key} onClick={() => setTxTypeFilter(f.key)}
                            className={cn('px-4 py-2 rounded-xl text-sm font-bold border transition-all',
                              txTypeFilter === f.key ? 'bg-brand-primary text-brand-dark border-transparent' : 'bg-white/5 border-white/10 text-gray-400 hover:border-white/20')}>
                            {t(f.labelKey)}
                          </button>
                        ))}
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* List */}
                  {filtered.length === 0 ? (
                    <div className="text-center py-12 space-y-3 opacity-30">
                      <History className="w-12 h-12 mx-auto" />
                      <p className="text-sm">{t('wallet.noItems')}</p>
                    </div>
                  ) : (
                    <div className="bg-brand-surface border border-white/5 rounded-2xl overflow-hidden divide-y divide-white/5">
                      {filtered.map((tx, i) => {
                        const cfg  = TX_TYPE_CFG[tx.type]   || TX_TYPE_CFG.Deposit;
                        const sCfg = TX_STATUS_CFG[tx.status] || TX_STATUS_CFG.Pending;
                        const Icon = cfg.icon;
                        return (
                          <motion.div key={tx.id} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: i * 0.02 }}
                            className="flex items-center gap-4 px-5 py-4 hover:bg-white/3 transition-colors">
                            <div className={cn('w-10 h-10 rounded-xl flex items-center justify-center shrink-0', cfg.bg)}>
                              <Icon className={cn('w-5 h-5', cfg.color)} />
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2">
                                <p className="font-bold text-sm">{t(cfg.labelKey)}</p>
                                <span className={cn('text-[10px] font-bold px-2 py-0.5 rounded-full', sCfg.cls)}>{t(sCfg.labelKey)}</span>
                              </div>
                              <p className="text-xs text-gray-500 truncate">
                                {tx.description || tx.method || t(cfg.labelKey)} · {fmtTxDate(tx.created_at)}
                              </p>
                            </div>
                            <div className="text-right shrink-0">
                              <p className={cn('font-display font-black text-lg', cfg.sign === '+' ? 'text-green-400' : 'text-red-400')}>
                                {cfg.sign}฿{tx.amount.toLocaleString()}
                              </p>
                            </div>
                          </motion.div>
                        );
                      })}
                    </div>
                  )}
                  <p className="text-center text-xs text-gray-600">{filtered.length} {t('wallet.txCount')}</p>
                </div>
              );
            })()}
          </div>

          {/* Right Sidebar - Balance Info */}
          <div className="space-y-8">
            <div className="p-8 rounded-3xl bg-brand-surface border border-white/5 space-y-6">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-gray-500 uppercase tracking-widest">{t('wallet.balance')}</h3>
                <button
                  onClick={() => setActiveTab('deposit')}
                  className="p-1 hover:bg-white/5 rounded-lg text-gray-500 text-xs font-bold text-brand-primary"
                >
                  {t('wallet.topUp')}
                </button>
              </div>
              <div className="space-y-1">
                <div className="text-5xl font-display font-black">
                  {isLoading ? (
                    <div className="h-12 w-32 bg-white/5 animate-pulse rounded-lg" />
                  ) : (
                    `฿${(balance || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                  )}
                </div>
                <div className="flex items-center gap-2 text-green-500 text-sm font-bold">
                  <TrendingUp className="w-4 h-4" />
                  +12.4% from last month
                </div>
              </div>

              <div className="pt-6 border-t border-white/5 flex gap-4">
                <button
                  onClick={() => setActiveTab('deposit')}
                  className="flex-1 py-3 bg-white/5 border border-white/10 rounded-xl text-xs font-bold uppercase tracking-wider hover:bg-white/10 transition-all"
                >
                  {t('wallet.deposit')}
                </button>
                <button
                  onClick={() => setActiveTab('withdraw')}
                  className="flex-1 py-3 bg-white/5 border border-white/10 rounded-xl text-xs font-bold uppercase tracking-wider hover:bg-white/10 transition-all"
                >
                  {t('wallet.withdraw')}
                </button>
              </div>
            </div>

            <div className="p-6 rounded-3xl bg-brand-surface border border-white/5 space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 bg-brand-primary/10 rounded-lg flex items-center justify-center">
                  <Lock className="text-brand-primary w-4 h-4" />
                </div>
                <h4 className="font-bold text-sm">{t('wallet.security')}</h4>
              </div>
              <p className="text-xs text-gray-500 leading-relaxed">
                {t('wallet.securitySub')}
              </p>
              <div className="flex gap-2">
                <div className="px-2 py-1 bg-white/5 rounded text-[8px] font-bold text-gray-400 uppercase">PCI-DSS Compliant</div>
                <div className="px-2 py-1 bg-white/5 rounded text-[8px] font-bold text-gray-400 uppercase">JATKUBX Escrow®</div>
              </div>
            </div>

            <div className="relative rounded-3xl overflow-hidden aspect-video bg-gradient-to-br from-brand-primary/20 to-brand-secondary/20 border border-white/10 p-6 flex flex-col justify-end">
              <div className="absolute top-0 left-0 w-full h-full bg-[url('https://picsum.photos/seed/shield/800/400')] opacity-20 mix-blend-overlay" />
              <div className="relative space-y-2">
                <h4 className="font-display font-black text-lg">Security Shield</h4>
                <p className="text-[10px] text-gray-400 leading-relaxed">
                  All withdrawals are held in escrow for 24 hours to ensure account integrity.
                </p>
              </div>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}

