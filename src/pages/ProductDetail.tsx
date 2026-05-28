import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  ArrowLeft, Star, ShieldCheck, Package, Gamepad2,
  Loader2, MessageSquare, User
} from 'lucide-react';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../context/AuthContext';
import { cn } from '../lib/utils';

interface Product {
  id: string;
  title: string;
  game_name: string;
  description: string;
  price: number;
  category: string;
  image_url: string | null;
  images: string[];
  seller_id: string;
  status: string;
}

interface Seller {
  id: string;
  username: string;
  display_name: string | null;
}

interface Review {
  id: string;
  rating: number;
  comment: string | null;
  created_at: string;
  reviewer_id: string;
  reviewer?: { username: string; display_name: string | null };
}

const Stars = ({ value, onChange }: { value: number; onChange?: (v: number) => void }) => (
  <div className="flex gap-1">
    {[1, 2, 3, 4, 5].map(i => (
      <button
        key={i}
        type="button"
        onClick={() => onChange?.(i)}
        className={cn('transition-colors', onChange ? 'cursor-pointer hover:scale-110' : 'cursor-default')}
      >
        <Star className={cn('w-4 h-4', i <= value ? 'fill-yellow-400 text-yellow-400' : 'text-gray-600')} />
      </button>
    ))}
  </div>
);

export default function ProductDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [product, setProduct] = useState<Product | null>(null);
  const [seller, setSeller] = useState<Seller | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [canReview, setCanReview] = useState<string | null>(null); // orderId if eligible
  const [myReview, setMyReview] = useState<Review | null>(null);

  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!id) return;
    (async () => {
      setLoading(true);
      const { data: p } = await supabase.from('products').select('*').eq('id', id).single();
      if (!p) { setLoading(false); return; }
      setProduct(p);

      const { data: s } = await supabase.from('profiles').select('id, username, display_name').eq('id', p.seller_id).single();
      if (s) setSeller(s);

      const { data: rv } = await supabase.from('reviews').select('*').eq('product_id', id).order('created_at', { ascending: false });
      if (rv) {
        const reviewerIds = rv.map((r: Review) => r.reviewer_id);
        const { data: profiles } = await supabase.from('profiles').select('id, username, display_name').in('id', reviewerIds);
        const profileMap = Object.fromEntries((profiles || []).map((pr: Seller) => [pr.id, pr]));
        const enriched = rv.map((r: Review) => ({ ...r, reviewer: profileMap[r.reviewer_id] }));
        setReviews(enriched);
      }

      if (user) {
        const { data: orders } = await supabase.from('orders')
          .select('id')
          .eq('product_id', id)
          .eq('buyer_id', user.id)
          .eq('status', 'completed')
          .limit(1);
        if (orders && orders.length > 0) {
          const orderId = orders[0].id;
          const { data: existing } = await supabase.from('reviews').select('*').eq('order_id', orderId).single();
          if (existing) setMyReview(existing);
          else setCanReview(orderId);
        }
      }
      setLoading(false);
    })();
  }, [id, user]);

  const submitReview = async () => {
    if (!canReview || !user || !id) return;
    setSubmitting(true);
    const { data, error } = await supabase.from('reviews').insert([{
      product_id: id,
      order_id: canReview,
      reviewer_id: user.id,
      rating,
      comment: comment.trim() || null,
    }]).select('*').single();
    if (!error && data) {
      setMyReview(data);
      setCanReview(null);
      setReviews(prev => [{ ...data, reviewer: { username: user.email?.split('@')[0] || '', display_name: null } }, ...prev]);
    }
    setSubmitting(false);
  };

  const avgRating = reviews.length > 0 ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length : 0;
  const img = product?.images?.[0] || product?.image_url;

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center">
      <Loader2 className="w-8 h-8 animate-spin text-brand-primary" />
    </div>
  );

  if (!product) return (
    <div className="min-h-screen flex items-center justify-center text-gray-400">ไม่พบสินค้า</div>
  );

  return (
    <div className="min-h-screen pt-24 pb-20 px-4">
      <div className="max-w-4xl mx-auto space-y-8">

        <button onClick={() => navigate(-1)} className="flex items-center gap-2 text-gray-400 hover:text-white transition-colors">
          <ArrowLeft className="w-4 h-4" /> ย้อนกลับ
        </button>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {/* Image */}
          <div className="aspect-video rounded-2xl overflow-hidden bg-white/5 border border-white/10">
            {img
              ? <img src={img} alt={product.title} className="w-full h-full object-cover" />
              : <div className="w-full h-full flex items-center justify-center"><Package className="w-12 h-12 text-gray-600" /></div>
            }
          </div>

          {/* Info */}
          <div className="space-y-5">
            <div>
              <span className="text-xs font-bold text-brand-primary uppercase tracking-widest">{product.category}</span>
              <h1 className="text-2xl font-display font-black mt-1">{product.title}</h1>
              <div className="flex items-center gap-2 mt-1 text-gray-400 text-sm">
                <Gamepad2 className="w-4 h-4" />
                <span>{product.game_name}</span>
              </div>
            </div>

            {reviews.length > 0 && (
              <div className="flex items-center gap-2">
                <Stars value={Math.round(avgRating)} />
                <span className="text-sm text-gray-400">{avgRating.toFixed(1)} ({reviews.length} รีวิว)</span>
              </div>
            )}

            <div className="text-3xl font-display font-black text-brand-primary">
              ฿{Number(product.price).toLocaleString()}
            </div>

            {product.description && (
              <p className="text-sm text-gray-400 leading-relaxed bg-white/3 border border-white/5 rounded-xl p-4">
                {product.description}
              </p>
            )}

            {seller && (
              <Link to={`/user/${seller.id}`} className="flex items-center gap-3 p-3 bg-white/5 border border-white/10 rounded-xl hover:bg-white/10 transition-colors">
                <img
                  src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${seller.id}`}
                  alt=""
                  className="w-10 h-10 rounded-xl"
                />
                <div>
                  <p className="text-xs text-gray-500">ผู้ขาย</p>
                  <p className="font-bold text-sm">{seller.display_name || seller.username}</p>
                </div>
                <ShieldCheck className="w-4 h-4 text-brand-primary ml-auto" />
              </Link>
            )}

            {product.status === 'available' && user && user.id !== product.seller_id && (
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => navigate(`/messages`)}
                className="w-full py-4 bg-brand-primary text-brand-dark font-display font-black text-lg rounded-2xl shadow-[0_0_30px_rgba(0,255,136,0.2)] flex items-center justify-center gap-2"
              >
                <MessageSquare className="w-5 h-5" /> ติดต่อผู้ขาย
              </motion.button>
            )}
          </div>
        </div>

        {/* Reviews */}
        <div className="space-y-6">
          <h2 className="text-xl font-display font-black">รีวิว {reviews.length > 0 && `(${reviews.length})`}</h2>

          {/* Write review */}
          {canReview && !myReview && (
            <div className="p-5 bg-white/3 border border-white/10 rounded-2xl space-y-4">
              <p className="text-sm font-bold">เขียนรีวิวสินค้านี้</p>
              <div className="flex items-center gap-3">
                <span className="text-xs text-gray-400">คะแนน</span>
                <Stars value={rating} onChange={setRating} />
                <span className="text-sm font-bold text-yellow-400">{rating}/5</span>
              </div>
              <textarea
                rows={3}
                placeholder="แชร์ประสบการณ์ของคุณ..."
                className="w-full bg-white/5 border border-white/10 rounded-xl py-3 px-4 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-brand-primary/40"
                value={comment}
                onChange={e => setComment(e.target.value)}
              />
              <button
                onClick={submitReview}
                disabled={submitting}
                className="px-6 py-2.5 bg-brand-primary text-brand-dark font-bold rounded-xl hover:scale-105 transition-transform disabled:opacity-50 flex items-center gap-2"
              >
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Star className="w-4 h-4" />}
                ส่งรีวิว
              </button>
            </div>
          )}

          {myReview && (
            <div className="p-4 bg-brand-primary/5 border border-brand-primary/20 rounded-2xl text-sm text-brand-primary font-bold flex items-center gap-2">
              <ShieldCheck className="w-4 h-4" /> คุณรีวิวสินค้านี้แล้ว
            </div>
          )}

          {reviews.length === 0 ? (
            <div className="py-12 text-center opacity-30 space-y-2">
              <Star className="w-8 h-8 mx-auto" />
              <p className="text-sm">ยังไม่มีรีวิว</p>
            </div>
          ) : (
            <div className="space-y-4">
              {reviews.map(r => (
                <div key={r.id} className="p-4 bg-white/3 border border-white/8 rounded-2xl space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center overflow-hidden">
                        <img src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${r.reviewer_id}`} alt="" className="w-full h-full" />
                      </div>
                      <span className="text-sm font-bold">{r.reviewer?.display_name || r.reviewer?.username || 'ผู้ใช้'}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Stars value={r.rating} />
                      <span className="text-[10px] text-gray-500">
                        {new Date(r.created_at).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' })}
                      </span>
                    </div>
                  </div>
                  {r.comment && <p className="text-sm text-gray-300 leading-relaxed">{r.comment}</p>}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
