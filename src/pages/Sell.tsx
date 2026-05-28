import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import {
  Package, Gamepad2, Image as ImageIcon, ShieldCheck,
  ArrowLeft, TrendingUp, Loader2, Tag, FileText
} from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Listing } from '../types';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { discord } from '../lib/discord';
import { cn } from '../lib/utils';
import { calculateFee } from '../lib/fee';

const CATEGORIES: { value: Listing['category']; label: string }[] = [
  { value: 'Account',  label: '👤 บัญชีเกม (Account)' },
  { value: 'Item',     label: '🎮 ไอเทม / ของในเกม (Item)' },
  { value: 'Service',  label: '⚡ บริการ (Service/Boosting)' },
  { value: 'Currency', label: '💰 เงินในเกม (Currency)' },
  { value: 'Boosting', label: '🚀 บูสต์แรงค์ (Boosting)' },
];


export default function SellPage() {
  const navigate = useNavigate();
  const { user, loading } = useAuth();
  const { t } = useLanguage();
  const [searchParams] = useSearchParams();
  const editId = searchParams.get('edit');

  const [form, setForm] = useState({
    title:       '',
    game:        '',
    price:       '',
    category:    'Item' as Listing['category'],
    description: '',
  });
  const [imageFile, setImageFile]         = useState<File | null>(null);
  const [imagePreview, setImagePreview]   = useState('');
  const [isSubmitting, setIsSubmitting]   = useState(false);
  const [isLoadingEdit, setIsLoadingEdit] = useState(false);
  const [sellerStatus, setSellerStatus] = useState<'checking' | 'none' | 'pending' | 'ok'>('checking');
  const [errors, setErrors] = useState<Partial<Record<keyof typeof form, string>>>({});
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    if (loading) return;
    if (!user) { setSellerStatus('none'); return; }
    supabase
      .from('sellers_onboarding')
      .select('status')
      .eq('user_id', user.id)
      .maybeSingle()
      .then(({ data }) => {
      if (!data) setSellerStatus('none');
      else if (data.status === 'approved') setSellerStatus('ok');
      else setSellerStatus('pending');
    });
  }, [user, loading]);

  useEffect(() => {
    if (!editId || !user) return;
    setIsLoadingEdit(true);
    supabase.from('products').select('*').eq('id', editId).eq('seller_id', user.id).single()
      .then(({ data, error }) => {
        if (data && !error) {
          const bank = data.seller_bank || {};
          const rawCat = data.category || 'item';
          const cat = (rawCat.charAt(0).toUpperCase() + rawCat.slice(1)) as Listing['category'];
          setForm({
            title:       data.title       || data.name     || '',
            game:        data.game        || data.game_name || '',
            price:       String(data.price || ''),
            category:    cat,
            description: data.description || '',
          });
          const img = data.image_url || data.images?.[0];
          if (img) setImagePreview(img);
        }
        setIsLoadingEdit(false);
      });
  }, [editId, user]);

  const priceNum = form.price ? parseFloat(form.price) : 0;
  const feeAmount = priceNum > 0 ? calculateFee(priceNum) : 0;
  const netPrice = priceNum > 0 ? (priceNum - feeAmount).toFixed(2) : '0.00';

  const validate = () => {
    const e: typeof errors = {};
    if (!form.title.trim())       e.title       = t('sell.errName');
    if (!form.game.trim())        e.game        = t('sell.errGame');
    if (!form.price || Number(form.price) <= 0) e.price = t('sell.errPrice');
    if (!form.description.trim()) e.description = t('sell.errDesc');
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setImageFile(file);
      const reader = new FileReader();
      reader.onloadend = () => setImagePreview(reader.result as string);
      reader.readAsDataURL(file);
    }
  };

  const set = (f: keyof typeof form) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
      setForm(prev => ({ ...prev, [f]: e.target.value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    if (!user) { navigate('/login'); return; }

    setIsSubmitting(true);

    try {
      // 1. Ensure profile exists
      const { error: profileError } = await supabase
        .from('profiles')
        .upsert([{ id: user.id, username: user.email?.split('@')[0] || 'user' }], { onConflict: 'id' });
      if (profileError) console.warn('Profile upsert:', profileError.message);

      // 2. Upload image
      let imageUrl = `https://picsum.photos/seed/${Date.now()}/400/300`;
      if (imageFile) {
        const ext  = imageFile.name.split('.').pop();
        const path = `${user.id}-${Date.now()}.${ext}`;
        const { data: up, error: upErr } = await supabase.storage
          .from('product-images').upload(path, imageFile);
        if (!upErr && up) {
          const { data: { publicUrl } } = supabase.storage
            .from('product-images').getPublicUrl(up.path);
          imageUrl = publicUrl;
        }
      }

      // 3. Insert or update product
      if (editId) {
        const { error } = await supabase.from('products').update({
          name:        form.title,
          title:       form.title,
          game:        form.game,
          game_name:   form.game,
          price:       parseFloat(form.price),
          category:    form.category.toLowerCase(),
          description: form.description,
          ...(imageFile ? { image_url: imageUrl, images: [imageUrl] } : {}),
        }).eq('id', editId).eq('seller_id', user.id);
        if (error) throw error;
        navigate('/inventory');
      } else {
        const { data: newProduct, error } = await supabase.from('products').insert([{
          name:        form.title,
          title:       form.title,
          game:        form.game,
          game_name:   form.game,
          price:       parseFloat(form.price),
          category:    form.category.toLowerCase(),
          description: form.description,
          image_url:   imageUrl,
          images:      [imageUrl],
          seller_id:   user.id,
          status:      'available',
        }]).select('id').single();
        if (error) throw error;
        discord.newListing({
          title:     form.title,
          game:      form.game,
          category:  form.category,
          price:     parseFloat(form.price),
          seller:    user.email?.split('@')[0] || user.id,
          listingId: newProduct?.id || user.id,
        });
        navigate('/marketplace');
      }
    } catch (err: any) {
      alert(t('common.error') + ': ' + err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const fieldCls = (hasErr: boolean) =>
    cn('w-full bg-white/5 border rounded-xl py-3 px-4 focus:outline-none focus:ring-2 focus:ring-brand-primary/50 transition-all',
      hasErr ? 'border-red-500/50' : 'border-white/10');

  if (sellerStatus === 'checking') {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-brand-primary" />
      </div>
    );
  }

  if (sellerStatus === 'none') {
    return (
      <div className="min-h-screen pt-24 pb-20 px-4 flex items-center justify-center">
        <div className="max-w-md w-full text-center space-y-6">
          <div className="w-20 h-20 bg-brand-primary/10 rounded-full flex items-center justify-center mx-auto">
            <ShieldCheck className="w-10 h-10 text-brand-primary" />
          </div>
          <div>
            <h2 className="text-2xl font-display font-black">{t('sell.needSeller')}</h2>
            <p className="text-gray-400 mt-2 text-sm leading-relaxed">
              {!user ? t('sell.needSellerSub') : t('sell.notRegistered')}
            </p>
          </div>
          {user ? (
            <Link to="/verify-seller" className="inline-flex items-center gap-2 px-8 py-4 bg-brand-primary text-brand-dark font-display font-black rounded-2xl hover:scale-105 transition-transform">
              <ShieldCheck className="w-5 h-5" /> {t('sell.registerSeller')}
            </Link>
          ) : (
            <Link to="/login" className="inline-flex items-center gap-2 px-8 py-4 bg-brand-primary text-brand-dark font-display font-black rounded-2xl hover:scale-105 transition-transform">
              {t('sell.login')}
            </Link>
          )}
        </div>
      </div>
    );
  }

  if (sellerStatus === 'pending') {
    return (
      <div className="min-h-screen pt-24 pb-20 px-4 flex items-center justify-center">
        <div className="max-w-md w-full text-center space-y-6">
          <div className="w-20 h-20 bg-yellow-500/10 rounded-full flex items-center justify-center mx-auto">
            <ShieldCheck className="w-10 h-10 text-yellow-400" />
          </div>
          <div>
            <h2 className="text-2xl font-display font-black">รอการอนุมัติ</h2>
            <p className="text-gray-400 mt-2 text-sm leading-relaxed">
              ใบสมัครของคุณอยู่ระหว่างการตรวจสอบ<br />กรุณารอทีมงานอนุมัติก่อนจึงจะลงขายสินค้าได้
            </p>
          </div>
          <div className="px-6 py-4 bg-yellow-500/10 border border-yellow-500/20 rounded-2xl text-sm text-yellow-400 font-bold">
            ⏳ อยู่ระหว่างรอการอนุมัติ
          </div>
        </div>
      </div>
    );
  }

  if (isLoadingEdit) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-brand-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen pt-24 pb-20 px-4">
      <div className="max-w-3xl mx-auto space-y-8">

        {/* Header */}
        <div className="flex items-center gap-4">
          <Link to={editId ? '/inventory' : '/marketplace'} className="p-2 hover:bg-white/5 rounded-xl text-gray-400 transition-colors">
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <h1 className="text-3xl font-display font-black">{editId ? t('sell.editTitle') : t('sell.newTitle')}</h1>
            <p className="text-gray-400 text-sm">{editId ? t('sell.editSub') : t('sell.newSub')}</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">

          {/* Fee summary */}
          <div className="p-4 bg-brand-primary/10 border border-brand-primary/20 rounded-2xl flex items-center justify-between">
            <div className="flex items-center gap-3">
              <TrendingUp className="w-5 h-5 text-brand-primary" />
              <div>
                <p className="text-sm font-bold text-white">{t('sell.fee')}</p>
                <p className="text-xs text-gray-400">
                  {priceNum > 0 ? `ค่าบริการ escrow ฿${feeAmount.toLocaleString()}` : t('sell.feeNote')}
                </p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-xs text-gray-400">{t('sell.youGet')}</p>
              <p className="text-xl font-display font-black text-brand-primary">฿{Number(netPrice).toLocaleString()}</p>
            </div>
          </div>

          {/* Success message */}
          {successMsg && (
            <div className="p-4 bg-green-500/10 border border-green-500/20 rounded-2xl text-green-400 text-sm font-bold text-center">
              ✅ {successMsg}
            </div>
          )}

          {/* Section: Product Info */}
          <Section title={t('sell.infoSection')} icon={Package}>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Field label={t('sell.name')} required error={errors.title}>
                <input placeholder={t('sell.namePlaceholder')} className={fieldCls(!!errors.title)}
                  value={form.title} onChange={set('title')} />
              </Field>
              <Field label={t('sell.game')} required error={errors.game}>
                <div className="relative">
                  <Gamepad2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                  <input placeholder={t('sell.gamePlaceholder')} className={cn(fieldCls(!!errors.game), 'pl-10')}
                    value={form.game} onChange={set('game')} />
                </div>
              </Field>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Field label={t('sell.price')} required error={errors.price}>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 font-bold">฿</span>
                  <input type="number" min="1" placeholder="0" className={cn(fieldCls(!!errors.price), 'pl-8')}
                    value={form.price} onChange={set('price')} />
                </div>
              </Field>
              <Field label={t('sell.type')} required>
                <select
                  className={cn(fieldCls(false), 'bg-[#1a1a1a] text-white cursor-pointer')}
                  value={form.category}
                  onChange={set('category')}
                >
                  {CATEGORIES.map(c => (
                    <option
                      key={c.value}
                      value={c.value}
                      style={{ backgroundColor: '#1a1a1a', color: '#f3f4f6' }}
                    >
                      {c.label}
                    </option>
                  ))}
                </select>
              </Field>
            </div>

            <Field label={t('sell.desc')} required error={errors.description}>
              <textarea rows={4} placeholder={t('sell.descPlaceholder')}
                className={cn(fieldCls(!!errors.description), 'resize-none')}
                value={form.description} onChange={set('description')} />
            </Field>

            <Field label={t('sell.images')}>
              <div className="relative">
                <ImageIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                <input type="file" accept="image/*" onChange={handleImageChange}
                  className="w-full bg-white/5 border border-white/10 rounded-xl py-3 pl-10 pr-4 file:mr-3 file:py-1 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-brand-primary file:text-brand-dark hover:file:bg-brand-primary/80 transition-all" />
              </div>
              {imagePreview && (
                <img src={imagePreview} alt="Preview" className="mt-2 w-32 h-32 object-cover rounded-xl border border-white/10" />
              )}
            </Field>
          </Section>


          <motion.button
            type="submit"
            disabled={isSubmitting}
            whileHover={{ scale: 1.01 }}
            whileTap={{ scale: 0.98 }}
            className="w-full py-5 bg-brand-primary text-brand-dark font-display font-black text-xl rounded-2xl shadow-[0_0_30px_rgba(0,255,136,0.3)] disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-3"
          >
            {isSubmitting
              ? <><Loader2 className="w-5 h-5 animate-spin" /> {editId ? t('sell.submittingEdit') : t('sell.submitting')}</>
              : <><ShieldCheck className="w-5 h-5" /> {editId ? t('sell.submitEdit') : t('sell.submitNew')}</>}
          </motion.button>

          <p className="text-center text-xs text-gray-500">
            {t('sell.disclaimer')}
          </p>
        </form>
      </div>
    </div>
  );
}

// ── Helpers ──────────────────────────────────────────────────────────
const Section = ({ title, icon: Icon, children }: { title: string; icon: React.ElementType; children: React.ReactNode }) => (
  <div className="bg-white/3 border border-white/8 rounded-2xl p-6 space-y-4">
    <div className="flex items-center gap-2 pb-2 border-b border-white/5">
      <Icon className="w-4 h-4 text-brand-primary" />
      <h3 className="text-sm font-bold text-gray-300 uppercase tracking-wider">{title}</h3>
    </div>
    {children}
  </div>
);

const Field = ({ label, required, error, children }: {
  label: string; required?: boolean; error?: string; children: React.ReactNode;
}) => (
  <div className="space-y-1.5">
    <label className="text-xs font-bold text-gray-400 uppercase tracking-wider">
      {label}{required && <span className="text-red-400 ml-0.5">*</span>}
    </label>
    {children}
    {error && <p className="text-xs text-red-400">{error}</p>}
  </div>
);
