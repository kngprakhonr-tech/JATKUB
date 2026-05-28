import { useState, useEffect, useRef, useCallback } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import {
  Search, Send, Check, CheckCheck, ShieldCheck, AlertCircle,
  Package, MessageSquare, Zap, RefreshCw, Eye, Loader2,
  CheckCircle2, Info, ChevronDown, ChevronRight
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { cn } from '../lib/utils';
import { discord } from '../lib/discord';
import { notify } from '../lib/notifications';

// ── Types ──────────────────────────────────────────────────────────
interface OrderParty {
  id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
}

interface OrderProduct {
  id: string;
  title: string;
  images: string[];
  image_url: string | null;
  game_name: string;
  description: string | null;
}

interface Order {
  id: string;
  buyer_id: string;
  seller_id: string;
  amount: number;
  currency: string;
  status: string;
  escrow_status: string;
  created_at: string;
  buyer: OrderParty;
  seller: OrderParty;
  product: OrderProduct;
}

interface Message {
  id: string;
  order_id: string;
  sender_id: string;
  content: string;
  type: 'text' | 'image' | 'system' | 'offer';
  metadata: Record<string, any>;
  created_at: string;
  is_read: boolean;
  sender: OrderParty;
}

// ── Utility ────────────────────────────────────────────────────────
const avatar = (party: OrderParty | null) =>
  party?.avatar_url ||
  `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(party?.id || party?.username || '?')}`;

const fmtTime = (iso: string) =>
  new Date(iso).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString('th-TH', { day: 'numeric', month: 'short' });

const STATUS_CONFIG: Record<string, { labelKey: string; color: string }> = {
  paid:       { labelKey: 'status.paid',      color: 'text-blue-400' },
  delivering: { labelKey: 'status.delivering', color: 'text-yellow-400' },
  completed:  { labelKey: 'status.completed',  color: 'text-green-400' },
  cancelled:  { labelKey: 'status.cancelled',  color: 'text-gray-500' },
  refunded:   { labelKey: 'status.refunded',   color: 'text-orange-400' },
  disputed:   { labelKey: 'status.dispute',    color: 'text-red-400' },
};

// ── Fetch helpers ──────────────────────────────────────────────────
const fetchProfiles = async (ids: string[]): Promise<Record<string, OrderParty>> => {
  const unique = [...new Set(ids.filter(Boolean))];
  if (unique.length === 0) return {};
  const { data } = await supabase
    .from('profiles')
    .select('id, username, display_name, avatar_url')
    .in('id', unique);
  return Object.fromEntries((data || []).map(p => [p.id, p]));
};

const fallbackParty = (id: string): OrderParty => ({
  id, username: id.slice(0, 8), display_name: null, avatar_url: null
});

// ── Main Component ─────────────────────────────────────────────────
export default function MessagesPage() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const targetOrderId = searchParams.get('orderId');

  const [orders, setOrders] = useState<Order[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [messageText, setMessageText] = useState('');
  const [activeTab, setActiveTab] = useState<'buyer' | 'seller'>('buyer');
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [sending, setSending] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [sendError, setSendError] = useState<string | null>(null);
  const [showDetails, setShowDetails] = useState(false);
  const [showProductDesc, setShowProductDesc] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  // Compute early so all functions below can reference it safely
  const isBuyer = user?.id === selectedOrder?.buyer_id;

  // ── Fetch orders (two-step: orders → profiles) ───────────────────
  const fetchOrders = useCallback(async () => {
    if (!user) return;
    setLoadingOrders(true);

    const { data: raw, error } = await supabase
      .from('orders')
      .select('id, buyer_id, seller_id, amount, currency, status, escrow_status, created_at, product:products(id, title, image_url, images, game_name, description)')
      .or(`buyer_id.eq.${user.id},seller_id.eq.${user.id}`)
      .order('created_at', { ascending: false })
      .limit(200);

    if (error) {
      console.error('[Messages] fetchOrders error:', error);
    }
    if (!error && raw) {
      const allIds = raw.flatMap(o => [o.buyer_id, o.seller_id].filter(Boolean));
      const profiles = await fetchProfiles(allIds);

      const fullOrders: Order[] = raw.map(o => ({
        ...o,
        buyer:  profiles[o.buyer_id]  || fallbackParty(o.buyer_id),
        seller: o.seller_id ? (profiles[o.seller_id] || fallbackParty(o.seller_id)) : fallbackParty(''),
        product: (o.product as unknown as OrderProduct) || { id: '', title: '', images: [], image_url: null, game_name: '', description: null },
      }));

      setOrders(fullOrders);

      if (targetOrderId) {
        const target = fullOrders.find(o => o.id === targetOrderId);
        if (target) setSelectedOrder(target);
      } else if (fullOrders.length > 0 && !selectedOrder) {
        setSelectedOrder(fullOrders[0]);
      }
    }
    setLoadingOrders(false);
  }, [user, targetOrderId]);

  useEffect(() => { fetchOrders(); }, [fetchOrders]);

  // ── Fetch messages + Realtime ────────────────────────────────────
  useEffect(() => {
    if (!selectedOrder) return;
    setLoadingMsgs(true);

    channelRef.current?.unsubscribe();

    const markAsRead = async (orderId: string, myId: string) => {
      await supabase
        .from('messages')
        .update({ is_read: true })
        .eq('order_id', orderId)
        .neq('sender_id', myId)
        .eq('is_read', false);
    };

    supabase
      .from('messages')
      .select('id, order_id, sender_id, content, type, metadata, created_at, is_read')
      .eq('order_id', selectedOrder.id)
      .order('created_at', { ascending: true })
      .then(async ({ data }) => {
        const rawMsgs = data || [];
        const senderIds = rawMsgs.map(m => m.sender_id);
        const profiles = await fetchProfiles(senderIds);
        const msgs: Message[] = rawMsgs.map(m => ({
          ...m,
          type: m.type as Message['type'],
          metadata: m.metadata || {},
          is_read: m.is_read ?? false,
          sender: profiles[m.sender_id] || fallbackParty(m.sender_id),
        }));
        setMessages(msgs);
        setLoadingMsgs(false);
        setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
        if (user) markAsRead(selectedOrder.id, user.id);
      });

    channelRef.current = supabase
      .channel(`order-chat-${selectedOrder.id}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages', filter: `order_id=eq.${selectedOrder.id}` },
        async (payload) => {
          const { data } = await supabase
            .from('messages')
            .select('id, order_id, sender_id, content, type, metadata, created_at, is_read')
            .eq('id', payload.new.id)
            .single();
          if (data) {
            const profiles = await fetchProfiles([data.sender_id]);
            const msg: Message = {
              ...data,
              type: data.type as Message['type'],
              metadata: data.metadata || {},
              is_read: data.is_read ?? false,
              sender: profiles[data.sender_id] || fallbackParty(data.sender_id),
            };
            setMessages(prev => [...prev, msg]);
            setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
            // Mark incoming message as read immediately (we're viewing this chat)
            if (user && data.sender_id !== user.id) {
              markAsRead(selectedOrder.id, user.id);
            }
          }
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'messages', filter: `order_id=eq.${selectedOrder.id}` },
        (payload) => {
          setMessages(prev => prev.map(m =>
            m.id === payload.new.id ? { ...m, is_read: payload.new.is_read ?? m.is_read } : m
          ));
        }
      )
      .subscribe();

    return () => { channelRef.current?.unsubscribe(); };
  }, [selectedOrder?.id]);

  // ── Send message ─────────────────────────────────────────────────
  const sendMessage = async () => {
    if (!messageText.trim() || !selectedOrder || !user || sending) return;
    setSendError(null);
    setSending(true);
    const text = messageText.trim();
    setMessageText('');

    // Optimistic: insert into local state immediately
    const tempMsg: Message = {
      id: `temp-${Date.now()}`,
      order_id: selectedOrder.id,
      sender_id: user.id,
      content: text,
      type: 'text',
      metadata: {},
      created_at: new Date().toISOString(),
      is_read: false,
      sender: { id: user.id, username: user.email?.split('@')[0] || '', display_name: null, avatar_url: null },
    };
    setMessages(prev => [...prev, tempMsg]);
    setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 50);

    const { error } = await supabase.from('messages').insert([{
      order_id:  selectedOrder.id,
      sender_id: user.id,
      content:   text,
    }]);

    if (error) {
      setMessages(prev => prev.filter(m => m.id !== tempMsg.id));
      setMessageText(text);
      setSendError(error.message);
    } else {
      // แจ้งอีกฝั่ง
      const receiverId = isBuyer ? selectedOrder.seller_id : selectedOrder.buyer_id;
      if (receiverId) {
        notify(receiverId, {
          title: '💬 มีข้อความใหม่',
          body: `${user.email?.split('@')[0]}: ${text.slice(0, 60)}${text.length > 60 ? '...' : ''}`,
          type: 'info',
          link: `/messages?orderId=${selectedOrder.id}`,
        });
      }
    }
    setSending(false);
  };

  // ── Refresh single order ─────────────────────────────────────────
  const refreshOrder = async (orderId: string) => {
    const { data } = await supabase
      .from('orders')
      .select('id, buyer_id, seller_id, amount, currency, status, escrow_status, created_at, product:products(id, title, image_url, images, game_name, description)')
      .eq('id', orderId)
      .single();
    if (data) {
      const profiles = await fetchProfiles([data.buyer_id, data.seller_id].filter(Boolean));
      const updated: Order = {
        ...data,
        buyer:  profiles[data.buyer_id]  || fallbackParty(data.buyer_id),
        seller: data.seller_id ? (profiles[data.seller_id] || fallbackParty(data.seller_id)) : fallbackParty(''),
        product: (data.product as unknown as OrderProduct) || { id: '', title: '', images: [], image_url: null, game_name: '', description: null },
      };
      setSelectedOrder(updated);
      setOrders(prev => prev.map(o => o.id === orderId ? updated : o));
    }
  };

  // ── Trade actions ────────────────────────────────────────────────
  const doAction = async (action: 'confirm' | 'refund' | 'report' | 'delivered') => {
    if (!selectedOrder || !user) return;
    setActionLoading(action);

    const statusMap: Record<string, { status: string; escrow_status: string } | null> = {
      confirm:   { status: 'completed',  escrow_status: 'released' },
      refund:    { status: 'refunded',   escrow_status: 'refunded' },
      delivered: { status: 'delivering', escrow_status: 'holding'  },
      report:    null,
    };

    const update = statusMap[action];

    if (update) {
      await supabase.from('orders').update(update).eq('id', selectedOrder.id);
      const systemMsg: Record<string, string> = {
        confirm:   '✅ ผู้ซื้อยืนยันรับสินค้าแล้ว — กำลังโอนเงินให้ผู้ขาย',
        refund:    '↩️ คำขอคืนเงินถูกส่งแล้ว — ทีมงานกำลังตรวจสอบ',
        delivered: '📦 ผู้ขายยืนยันส่งสินค้าแล้ว — รอผู้ซื้อยืนยันรับ',
      };
      await supabase.from('messages').insert([{
        order_id:  selectedOrder.id,
        sender_id: user.id,
        content:   systemMsg[action] || '',
        type:      'system',
        metadata:  { event: action },
      }]);
      if (action === 'confirm') {
        discord.orderCompleted({
          orderId: selectedOrder.id,
          product: selectedOrder.product.title,
          amount:  selectedOrder.amount,
          seller:  selectedOrder.seller.display_name || selectedOrder.seller.username,
        });
        notify(user.id, {
          title: t('order.confirmed'),
          body: `"${selectedOrder.product.title}" — ${t('order.confirmedBody')}`,
          type: 'success',
          link: `/messages?orderId=${selectedOrder.id}`,
        });
        if (selectedOrder.seller_id) {
          notify(selectedOrder.seller_id, {
            title: t('order.sellerPaid'),
            body: `"${selectedOrder.product.title}" — ${t('order.sellerPaidBody')}`,
            type: 'success',
            link: `/messages?orderId=${selectedOrder.id}`,
          });
        }
      } else if (action === 'refund') {
        discord.orderRefund({
          orderId: selectedOrder.id,
          product: selectedOrder.product.title,
          amount:  selectedOrder.amount,
        });
        notify(user.id, {
          title: t('order.refundSent'),
          body: t('order.refundBody'),
          type: 'warning',
          link: `/messages?orderId=${selectedOrder.id}`,
        });
        // แจ้งอีกฝ่ายด้วย
        const otherUserId = isBuyer ? selectedOrder.seller_id : selectedOrder.buyer_id;
        if (otherUserId) {
          notify(otherUserId, {
            title: isBuyer ? '↩️ ผู้ซื้อขอคืนเงิน' : '↩️ ผู้ขายยกเลิกออเดอร์',
            body: `"${selectedOrder.product.title}" — ${isBuyer ? 'ทีมงานกำลังตรวจสอบ จะตอบกลับภายใน 24 ชั่วโมง' : 'ผู้ขายยกเลิกออเดอร์ เงินจะคืนเข้ากระเป๋าของคุณ'}`,
            type: 'warning',
            link: `/messages?orderId=${selectedOrder.id}`,
          });
        }
      } else if (action === 'delivered') {
        notify(selectedOrder.buyer_id, {
          title: t('order.delivered'),
          body: `"${selectedOrder.product.title}" — ${t('order.deliveredBody')}`,
          type: 'info',
          link: `/messages?orderId=${selectedOrder.id}`,
        });
      }
      await refreshOrder(selectedOrder.id);
    } else {
      await supabase.from('support_tickets').insert([{
        user_id: user.id,
        order_id: selectedOrder.id,
        email:   user.email || '',
        subject: t('sys.report'),
        message: `#${selectedOrder.id.slice(0, 8)}`,
        status:  'open',
      }]);
      await supabase.from('messages').insert([{
        order_id:  selectedOrder.id,
        sender_id: user.id,
        content:   t('sys.report'),
        type:      'system',
        metadata:  { event: 'report' },
      }]);
      await refreshOrder(selectedOrder.id);
    }
    setActionLoading(null);
  };

  // ── Derived ──────────────────────────────────────────────────────
  const otherParty = isBuyer ? selectedOrder?.seller : selectedOrder?.buyer;
  const orderStatusCfg = selectedOrder
    ? (STATUS_CONFIG[selectedOrder.status] || { labelKey: selectedOrder.status, color: 'text-gray-400' })
    : null;
  const orderStatusLabel = orderStatusCfg
    ? (STATUS_CONFIG[selectedOrder?.status ?? ''] ? t(orderStatusCfg.labelKey) : orderStatusCfg.labelKey)
    : null;

  const filteredOrders = orders
    .filter(o => activeTab === 'buyer' ? o.buyer_id === user?.id : o.seller_id === user?.id)
    .filter(o => {
      if (!searchQuery) return true;
      return o.product?.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
             o.buyer?.username?.toLowerCase().includes(searchQuery.toLowerCase()) ||
             o.seller?.username?.toLowerCase().includes(searchQuery.toLowerCase());
    });

  // ── Render ───────────────────────────────────────────────────────
  if (!user) {
    return (
      <div className="flex h-screen items-center justify-center bg-brand-dark">
        <div className="text-center space-y-4">
          <MessageSquare className="w-12 h-12 mx-auto text-gray-600" />
          <p className="text-gray-400">{t('msg.loginRequired')}</p>
          <button onClick={() => navigate('/login')} className="px-6 py-3 bg-brand-primary text-brand-dark font-bold rounded-xl">
            เข้าสู่ระบบ
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen pt-16 bg-brand-dark overflow-hidden">

      {/* ── Sidebar: Order list ──────────────────────────────── */}
      <div className={cn(
        'border-r flex flex-col transition-colors duration-300',
        'w-full md:w-80',
        selectedOrder ? 'hidden md:flex' : 'flex',
        activeTab === 'buyer'
          ? 'border-blue-500/10 bg-blue-950/20'
          : 'border-green-500/10 bg-green-950/20'
      )}>
        <div className={cn(
          'p-4 border-b space-y-3',
          activeTab === 'buyer' ? 'border-blue-500/10' : 'border-green-500/10'
        )}>
          <div className="flex bg-white/5 p-1 rounded-xl gap-1">
            <button
              onClick={() => setActiveTab('buyer')}
              className={cn(
                'flex-1 py-2 text-xs font-bold uppercase tracking-widest rounded-lg transition-all',
                activeTab === 'buyer'
                  ? 'bg-blue-600 text-white shadow-lg'
                  : 'text-gray-500 hover:text-blue-400'
              )}
            >
              🛒 {t('msg.buy')}
            </button>
            <button
              onClick={() => setActiveTab('seller')}
              className={cn(
                'flex-1 py-2 text-xs font-bold uppercase tracking-widest rounded-lg transition-all',
                activeTab === 'seller'
                  ? 'bg-green-600 text-white shadow-lg'
                  : 'text-gray-500 hover:text-green-400'
              )}
            >
              🏪 {t('msg.sell')}
            </button>
          </div>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
            <input
              type="text"
              placeholder={t('msg.search')}
              className="w-full bg-white/5 border border-white/10 rounded-xl py-2 pl-10 pr-4 text-sm focus:outline-none focus:ring-1 focus:ring-brand-primary/50"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          {loadingOrders ? (
            <div className="flex justify-center p-8"><Loader2 className="w-6 h-6 animate-spin text-gray-500" /></div>
          ) : filteredOrders.length === 0 ? (
            <div className="p-8 text-center space-y-2 opacity-30">
              <Package className="w-8 h-8 mx-auto" />
              <p className="text-xs">{t('msg.empty')}</p>
              <p className="text-[10px] text-gray-500">{t('msg.emptySub')}</p>
            </div>
          ) : (
            filteredOrders.map(order => {
              const other = activeTab === 'buyer' ? order.seller : order.buyer;
              const cfg = STATUS_CONFIG[order.status] || { labelKey: order.status, color: 'text-gray-400' };
              const cfgLabel = STATUS_CONFIG[order.status] ? t(cfg.labelKey) : cfg.labelKey;
              return (
                <button
                  key={order.id}
                  onClick={() => setSelectedOrder(order)}
                  className={cn(
                    'w-full p-4 flex items-start gap-3 transition-colors border-l-2',
                    selectedOrder?.id === order.id
                      ? activeTab === 'buyer'
                        ? 'bg-blue-500/5 border-blue-500'
                        : 'bg-green-500/5 border-green-500'
                      : 'hover:bg-white/5 border-transparent'
                  )}
                >
                  <button
                    onClick={e => {
                      e.stopPropagation();
                      if (order.product?.id) navigate(`/product/${order.product.id}`);
                    }}
                    className="w-11 h-11 rounded-xl bg-white/5 shrink-0 overflow-hidden border border-white/10 hover:ring-2 hover:ring-brand-primary/40 transition-all"
                    title="ดูหน้าสินค้า"
                  >
                    {(order.product?.images?.[0] || order.product?.image_url) ? (
                      <img src={order.product.images?.[0] || order.product.image_url!} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <Package className="w-5 h-5 text-gray-600" />
                      </div>
                    )}
                  </button>
                  <div className="flex-1 text-left min-w-0">
                    <div className="flex justify-between items-center mb-0.5">
                      <span className="font-bold text-sm truncate">{other?.display_name || other?.username}</span>
                      <span className="text-[10px] text-gray-500">{fmtDate(order.created_at)}</span>
                    </div>
                    <p className="text-xs text-gray-400 truncate">{order.product?.title}</p>
                    <div className="flex items-center justify-between mt-1">
                      <span className={cn(
                        'text-[10px] font-bold',
                        activeTab === 'buyer' ? 'text-blue-400' : 'text-green-400'
                      )}>฿{Number(order.amount).toLocaleString()}</span>
                      <span className={cn('text-[10px] font-bold', cfg.color)}>{cfgLabel}</span>
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* ── Main chat area ───────────────────────────────────── */}
      <div className={cn('flex-1 flex flex-col bg-brand-dark min-w-0', !selectedOrder && 'hidden md:flex')}>
        {selectedOrder ? (
          <>
            <div className={cn(
              'h-16 border-b flex items-center justify-between px-4 md:px-6 bg-brand-surface/30 shrink-0',
              isBuyer ? 'border-blue-500/20' : 'border-green-500/20'
            )}>
              <div className="flex items-center gap-3">
                {/* Back button on mobile */}
                <button onClick={() => setSelectedOrder(null)} className="md:hidden p-1.5 hover:bg-white/10 rounded-lg transition-colors text-gray-400">
                  <ChevronRight className="w-5 h-5 rotate-180" />
                </button>
                <button onClick={() => otherParty?.id && navigate(`/user/${otherParty.id}`)} className="shrink-0 hover:ring-2 hover:ring-white/30 rounded-lg transition-all">
                  <img src={avatar(otherParty || null)} alt="" className="w-10 h-10 rounded-lg bg-white/5" />
                </button>
                <button onClick={() => otherParty?.id && navigate(`/user/${otherParty.id}`)} className="text-left hover:opacity-80 transition-opacity">
                  <h3 className="font-bold text-sm hover:underline">{otherParty?.display_name || otherParty?.username}</h3>
                  <span className={cn('text-[10px] font-bold uppercase tracking-wider', orderStatusCfg?.color)}>
                    {orderStatusLabel}
                  </span>
                </button>
                <span className={cn(
                  'px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-widest border',
                  isBuyer
                    ? 'bg-blue-500/10 border-blue-500/30 text-blue-400'
                    : 'bg-green-500/10 border-green-500/30 text-green-400'
                )}>
                  {isBuyer ? '🛒 ผู้ซื้อ' : '🏪 ผู้ขาย'}
                </span>
              </div>
              <button
                onClick={() => setShowDetails(d => !d)}
                className="p-2 hover:bg-white/5 rounded-lg transition-colors text-gray-400 xl:hidden"
                title="ดูรายละเอียด"
              >
                <Eye className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              <div className="flex justify-center">
                <span className="px-3 py-1 bg-white/5 rounded-full text-[10px] font-bold text-gray-500 uppercase tracking-widest">
                  {t('msg.order')} #{selectedOrder.id.slice(0, 8).toUpperCase()}
                </span>
              </div>

              {loadingMsgs ? (
                <div className="flex justify-center py-8"><Loader2 className="w-6 h-6 animate-spin text-gray-500" /></div>
              ) : (
                messages.map(msg => {
                  const isMe = msg.sender_id === user.id;
                  const isSystem = msg.type === 'system';

                  if (isSystem) {
                    return (
                      <div key={msg.id} className="flex justify-center">
                        <div className="px-4 py-2 bg-brand-primary/10 border border-brand-primary/20 rounded-full text-xs text-brand-primary max-w-sm text-center">
                          {msg.content}
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div key={msg.id} className={cn('flex items-end gap-3', isMe ? 'flex-row-reverse' : 'flex-row')}>
                      {!isMe && (
                        <img src={avatar(msg.sender)} alt="" className="w-8 h-8 rounded-lg bg-white/5 mb-1 shrink-0" />
                      )}
                      <div className="max-w-[70%] space-y-1">
                        <div className={cn(
                          'p-3.5 rounded-2xl text-sm leading-relaxed',
                          isMe
                            ? isBuyer
                              ? 'bg-blue-600/80 text-white rounded-br-none'
                              : 'bg-green-600/80 text-white rounded-br-none'
                            : 'bg-brand-surface border border-white/5 text-gray-200 rounded-bl-none'
                        )}>
                          {msg.content}
                        </div>
                        <div className={cn('flex items-center gap-1 text-[10px] text-gray-500', isMe ? 'justify-end' : 'justify-start')}>
                          <span>{fmtTime(msg.created_at)}</span>
                          {isMe && (
                            msg.is_read
                              ? <CheckCheck className="w-3 h-3 text-brand-primary" />
                              : <Check className="w-3 h-3 text-gray-500" />
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={bottomRef} />
            </div>

            {isBuyer && selectedOrder.status === 'delivering' && (
              <div className="px-4 pt-3 bg-brand-surface/30 shrink-0">
                <button
                  onClick={() => doAction('confirm')}
                  disabled={!!actionLoading}
                  className="w-full py-3 bg-brand-primary text-brand-dark font-display font-black rounded-2xl hover:scale-[1.01] active:scale-[0.99] transition-all shadow-[0_0_20px_rgba(0,212,255,0.15)] flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {actionLoading === 'confirm' ? <Loader2 size={16} className="animate-spin" /> : <ShieldCheck size={16} />}
                  ✅ ยืนยันรับสินค้าแล้ว
                </button>
              </div>
            )}

            <div className="p-4 border-t border-white/5 bg-brand-surface/30 shrink-0 space-y-2">
              {sendError && (
                <div className="px-3 py-2 bg-red-500/10 border border-red-500/20 rounded-xl text-xs text-red-400 flex items-center gap-2">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{sendError}</span>
                  <button onClick={() => setSendError(null)} className="ml-auto text-red-400/60 hover:text-red-400">✕</button>
                </div>
              )}
              <div className={cn(
                'flex items-center gap-3 bg-white/5 rounded-2xl p-2 border',
                isBuyer ? 'border-blue-500/20' : 'border-green-500/20'
              )}>
                <input
                  type="text"
                  placeholder={t('msg.typePlaceholder')}
                  className="flex-1 bg-transparent border-none focus:ring-0 outline-none text-sm py-2 px-2"
                  value={messageText}
                  onChange={e => setMessageText(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); } }}
                />
                <button
                  onClick={sendMessage}
                  disabled={!messageText.trim() || sending}
                  className={cn(
                    'p-2 text-white rounded-xl hover:scale-105 transition-transform disabled:opacity-40',
                    isBuyer ? 'bg-blue-600' : 'bg-green-600'
                  )}
                >
                  {sending ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
                </button>
              </div>
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-center space-y-4 opacity-30 p-8">
            <MessageSquare className="w-16 h-16" />
            <p className="text-gray-400">{t('msg.selectChat')}</p>
          </div>
        )}
      </div>

      {/* ── Right sidebar: Order detail + Actions (xl+) ──────── */}
      {selectedOrder && (
        <div className="w-72 border-l border-white/5 bg-brand-surface/50 flex-col hidden xl:flex">
          <div className="p-5 border-b border-white/5">
            <h2 className="text-xs font-bold text-gray-400 uppercase tracking-wider">{t('msg.orderDetail')}</h2>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-6">
            {selectedOrder.product && (
              <div className="space-y-3">
                <div className="aspect-video rounded-xl overflow-hidden bg-white/5 border border-white/10">
                  {(selectedOrder.product.images?.[0] || selectedOrder.product.image_url) ? (
                    <img src={selectedOrder.product.images?.[0] || selectedOrder.product.image_url!} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <Package className="w-8 h-8 text-gray-600" />
                    </div>
                  )}
                </div>
                <div>
                  <h3 className="font-bold text-sm leading-tight">{selectedOrder.product.title}</h3>
                  <p className="text-[10px] text-gray-500 mt-0.5">{selectedOrder.product.game_name}</p>
                  <button
                    onClick={() => setShowProductDesc(v => !v)}
                    className="mt-2 w-full flex items-center justify-between px-3 py-2 bg-white/5 border border-white/10 rounded-xl text-xs font-bold hover:bg-white/10 transition-colors"
                  >
                    <span className="flex items-center gap-1.5"><Info size={12} /> {t('msg.viewProduct')}</span>
                    <ChevronDown size={12} className={cn('transition-transform', showProductDesc && 'rotate-180')} />
                  </button>
                  {showProductDesc && selectedOrder.product.description && (
                    <p className="mt-2 text-xs text-gray-400 leading-relaxed bg-white/3 rounded-xl p-3 border border-white/5">
                      {selectedOrder.product.description}
                    </p>
                  )}
                  {showProductDesc && !selectedOrder.product.description && (
                    <p className="mt-2 text-xs text-gray-500 italic p-3">ไม่มีรายละเอียดเพิ่มเติม</p>
                  )}
                </div>
                <div className="flex justify-between items-center">
                  <div>
                    <p className="text-[10px] text-gray-500 font-bold uppercase">{t('msg.price')}</p>
                    <p className="text-xl font-display font-black text-brand-primary">
                      ฿{Number(selectedOrder.amount).toLocaleString()}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] text-gray-500 font-bold uppercase">{t('msg.status')}</p>
                    <span className={cn('text-xs font-bold', orderStatusCfg?.color)}>{orderStatusLabel}</span>
                  </div>
                </div>
              </div>
            )}

            <div className="space-y-3">
              <h4 className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">{t('msg.escrow')}</h4>
              <div className="space-y-4 relative before:absolute before:left-[9px] before:top-2 before:bottom-2 before:w-px before:bg-white/10">
                {[
                  { label: t('escrow.step1'), done: true },
                  { label: t('escrow.step2'), done: ['delivering', 'completed'].includes(selectedOrder.status) },
                  { label: t('escrow.step3'), done: selectedOrder.status === 'completed' },
                  { label: t('escrow.step4'), done: selectedOrder.escrow_status === 'released' },
                ].map((step, i) => (
                  <div key={i} className={cn('flex gap-4 relative', !step.done && 'opacity-40')}>
                    <div className={cn('w-5 h-5 rounded-full flex items-center justify-center z-10 shrink-0',
                      step.done ? 'bg-brand-primary' : 'bg-brand-dark border-2 border-white/20')}>
                      {step.done
                        ? <CheckCheck className="w-3 h-3 text-brand-dark" />
                        : <div className="w-1.5 h-1.5 rounded-full bg-white/40" />}
                    </div>
                    <p className="text-xs font-medium pt-0.5">{step.label}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-2 pt-2">
              {isBuyer && selectedOrder.status === 'delivering' && (
                <button
                  onClick={() => doAction('confirm')}
                  disabled={!!actionLoading}
                  className="w-full py-3.5 bg-brand-primary text-brand-dark font-display font-black rounded-2xl hover:scale-[1.02] active:scale-[0.98] transition-all shadow-[0_0_20px_rgba(0,212,255,0.2)] flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {actionLoading === 'confirm' ? <Loader2 size={16} className="animate-spin" /> : <ShieldCheck size={16} />}
                  {t('msg.confirmReceive')}
                </button>
              )}

              {!isBuyer && selectedOrder.status === 'paid' && (
                <button
                  onClick={() => doAction('delivered')}
                  disabled={!!actionLoading}
                  className="w-full py-3.5 bg-brand-primary text-brand-dark font-display font-black rounded-2xl hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {actionLoading === 'delivered' ? <Loader2 size={16} className="animate-spin" /> : <Zap size={16} />}
                  {t('msg.confirmSent')}
                </button>
              )}

              {isBuyer && ['paid', 'delivering'].includes(selectedOrder.status) && (
                <button
                  onClick={() => doAction('refund')}
                  disabled={!!actionLoading}
                  className="w-full py-3 bg-white/5 border border-white/10 rounded-xl text-sm font-bold hover:bg-white/10 transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {actionLoading === 'refund' ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}
                  {t('msg.refund')}
                </button>
              )}

              {!isBuyer && ['paid', 'delivering'].includes(selectedOrder.status) && (
                <button
                  onClick={() => {
                    if (confirm('ยืนยันยกเลิกออเดอร์และคืนเงินผู้ซื้อ?')) doAction('refund');
                  }}
                  disabled={!!actionLoading}
                  className="w-full py-3 bg-yellow-500/10 border border-yellow-500/20 text-yellow-400 rounded-xl text-sm font-bold hover:bg-yellow-500/20 transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {actionLoading === 'refund' ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}
                  ↩️ ยกเลิกออเดอร์ / คืนเงินผู้ซื้อ
                </button>
              )}

              {!['completed', 'cancelled', 'refunded'].includes(selectedOrder.status) && (
                <button
                  onClick={() => navigate(`/support?orderId=${selectedOrder.id}&category=dispute`)}
                  className="w-full py-3 bg-red-500/10 border border-red-500/20 text-red-400 rounded-xl text-sm font-bold hover:bg-red-500/20 transition-colors flex items-center justify-center gap-2"
                >
                  <AlertCircle size={14} />
                  {t('msg.report')}
                </button>
              )}

              {selectedOrder.status === 'completed' && (
                <div className="py-3 bg-green-500/10 border border-green-500/20 text-green-400 rounded-xl text-sm font-bold flex items-center justify-center gap-2">
                  <CheckCircle2 size={16} /> {t('msg.completed')}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Detail modal (mobile) */}
      <AnimatePresence>
        {showDetails && selectedOrder && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-brand-dark/80 backdrop-blur-sm xl:hidden flex items-end"
            onClick={() => setShowDetails(false)}
          >
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              onClick={e => e.stopPropagation()}
              className="w-full bg-brand-surface border-t border-white/10 rounded-t-3xl p-6 space-y-4"
            >
              <div className="w-12 h-1 bg-white/20 rounded-full mx-auto" />
              <h3 className="font-bold text-lg">{t('msg.order')} #{selectedOrder.id.slice(0, 8).toUpperCase()}</h3>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div><p className="text-gray-500 text-xs">สินค้า</p><p className="font-bold">{selectedOrder.product?.title}</p></div>
                <div><p className="text-gray-500 text-xs">{t('msg.price')}</p><p className="font-bold text-brand-primary">฿{Number(selectedOrder.amount).toLocaleString()}</p></div>
                <div><p className="text-gray-500 text-xs">{t('msg.status')}</p><p className={cn('font-bold', orderStatusCfg?.color)}>{orderStatusLabel}</p></div>
                <div><p className="text-gray-500 text-xs">วันที่</p><p className="font-bold">{fmtDate(selectedOrder.created_at)}</p></div>
              </div>
              <div className="space-y-2 pt-2">
                {isBuyer && selectedOrder.status === 'delivering' && (
                  <button onClick={() => { doAction('confirm'); setShowDetails(false); }} disabled={!!actionLoading}
                    className="w-full py-3 bg-brand-primary text-brand-dark font-display font-black rounded-2xl flex items-center justify-center gap-2 disabled:opacity-50">
                    {actionLoading === 'confirm' ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
                    ✅ ยืนยันรับสินค้า
                  </button>
                )}
                {!isBuyer && selectedOrder.status === 'paid' && (
                  <button onClick={() => { doAction('delivered'); setShowDetails(false); }} disabled={!!actionLoading}
                    className="w-full py-3 bg-green-500 text-white font-display font-black rounded-2xl flex items-center justify-center gap-2 disabled:opacity-50">
                    {actionLoading === 'delivered' ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
                    📦 ส่งสินค้าแล้ว
                  </button>
                )}
                {isBuyer && ['paid', 'delivering'].includes(selectedOrder.status) && (
                  <button onClick={() => { doAction('refund'); setShowDetails(false); }} disabled={!!actionLoading}
                    className="w-full py-3 bg-white/5 border border-white/10 rounded-xl text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-50">
                    <RefreshCw size={14} /> ↩️ ขอคืนเงิน
                  </button>
                )}
                {!isBuyer && ['paid', 'delivering'].includes(selectedOrder.status) && (
                  <button onClick={() => { if (confirm('ยืนยันยกเลิกออเดอร์และคืนเงินผู้ซื้อ?')) { doAction('refund'); setShowDetails(false); } }} disabled={!!actionLoading}
                    className="w-full py-3 bg-yellow-500/10 border border-yellow-500/20 text-yellow-400 rounded-xl text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-50">
                    <RefreshCw size={14} /> ↩️ ยกเลิกออเดอร์ / คืนเงินผู้ซื้อ
                  </button>
                )}
                {!['completed', 'cancelled', 'refunded'].includes(selectedOrder.status) && (
                  <button onClick={() => { navigate(`/support?orderId=${selectedOrder.id}&category=dispute`); setShowDetails(false); }}
                    className="w-full py-3 bg-red-500/10 border border-red-500/20 text-red-400 rounded-xl text-sm font-bold flex items-center justify-center gap-2">
                    <AlertCircle size={14} /> {t('msg.report')}
                  </button>
                )}
                {selectedOrder.status === 'completed' && (
                  <div className="py-3 bg-green-500/10 border border-green-500/20 text-green-400 rounded-xl text-sm font-bold flex items-center justify-center gap-2">
                    <CheckCircle2 size={16} /> {t('msg.completed')}
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
