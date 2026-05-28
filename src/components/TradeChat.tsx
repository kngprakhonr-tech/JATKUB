import React, { useState, useEffect, useRef } from 'react';
import { Send, CheckCircle2, AlertCircle, Flag, RefreshCw, Loader2, ShieldCheck } from 'lucide-react';
import { motion } from 'motion/react';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { cn } from '../lib/utils';

interface Message {
  id: string;
  sender_id: string;
  content: string;
  type: 'text' | 'system' | 'image' | 'offer';
  created_at: string;
  metadata?: any;
}

interface Order {
  id: string;
  buyer_id: string;
  seller_id: string;
  status: string;
  escrow_status: string;
  amount: number;
}

interface TradeChatProps {
  orderId: string;
  order: Order;
  onOrderUpdate?: (updated: Partial<Order>) => void;
}

const STATUS_MAP: Record<string, { status: string; escrow_status?: string }> = {
  confirm:   { status: 'completed', escrow_status: 'released' },
  delivered: { status: 'delivering' },
  refund:    { status: 'refunded',  escrow_status: 'refunded' },
  report:    { status: 'disputed',  escrow_status: 'disputed' },
};

export default function TradeChat({ orderId, order, onOrderUpdate }: TradeChatProps) {
  const { user } = useAuth();
  const { t, lang } = useLanguage();
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [actioning, setActioning] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const ACTIONS = [
    { key: 'confirm',   label: t('trade.confirmReceive'), cls: 'bg-green-500 text-white hover:bg-green-400',                                              icon: CheckCircle2, roles: ['buyer'],          statuses: ['delivering', 'paid'] },
    { key: 'delivered', label: t('trade.confirmSent'),    cls: 'bg-brand-primary text-brand-dark hover:bg-brand-primary/80',                              icon: RefreshCw,    roles: ['seller'],         statuses: ['paid'] },
    { key: 'refund',    label: t('trade.requestRefund'),  cls: 'bg-yellow-500 text-white hover:bg-yellow-400',                                            icon: AlertCircle,  roles: ['buyer'],          statuses: ['paid', 'delivering'] },
    { key: 'report',    label: t('trade.reportIssue'),    cls: 'bg-red-500/20 text-red-400 border border-red-500/30 hover:bg-red-500/30',                 icon: Flag,         roles: ['buyer', 'seller'], statuses: ['paid', 'delivering', 'completed'] },
  ];

  const SYS_MSG: Record<string, string> = {
    confirm:   t('sys.confirm'),
    delivered: t('sys.delivered'),
    refund:    t('sys.refund'),
    report:    t('sys.report'),
  };

  const role = user?.id === order.buyer_id ? 'buyer' : 'seller';
  const availableActions = ACTIONS.filter(
    a => a.roles.includes(role) && a.statuses.includes(order.status)
  );

  useEffect(() => {
    fetchMessages();
    const channel = supabase
      .channel(`trade-${orderId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `order_id=eq.${orderId}` },
        (payload) => {
          setMessages(prev => [...prev, payload.new as Message]);
          setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 80);
        })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [orderId]);

  async function fetchMessages() {
    const { data } = await supabase
      .from('messages').select('*').eq('order_id', orderId)
      .order('created_at', { ascending: true });
    if (data) setMessages(data);
    setIsLoading(false);
    setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 80);
  }

  async function sendMessage(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim() || !user) return;
    setIsSending(true);
    await supabase.from('messages').insert([{ order_id: orderId, sender_id: user.id, content: text.trim() }]);
    setText('');
    setIsSending(false);
  }

  async function doAction(key: string) {
    if (!user || actioning) return;
    setActioning(key);
    try {
      const updates = STATUS_MAP[key];
      if (updates) {
        const { error } = await supabase.from('orders').update(updates).eq('id', orderId);
        if (error) throw error;
        onOrderUpdate?.(updates);
      }
      await supabase.from('messages').insert([{
        order_id: orderId, sender_id: user.id,
        content: SYS_MSG[key],
        metadata: { event: key, by: user.id, at: new Date().toISOString() },
      }]);
    } catch (err: any) {
      alert(t('common.error') + ': ' + err.message);
    } finally {
      setActioning(null);
    }
  }

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Action buttons */}
      {availableActions.length > 0 && (
        <div className="flex flex-wrap gap-2 p-3 border-b border-white/5 bg-brand-dark/50">
          {availableActions.map(a => {
            const Icon = a.icon;
            return (
              <button key={a.key} onClick={() => doAction(a.key)} disabled={actioning !== null}
                className={cn('flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all hover:scale-[1.02] disabled:opacity-50 disabled:cursor-not-allowed', a.cls)}>
                {actioning === a.key ? <Loader2 className="w-4 h-4 animate-spin" /> : <Icon className="w-4 h-4" />}
                {a.label}
              </button>
            );
          })}
        </div>
      )}

      {/* Messages area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3 min-h-0">
        {isLoading ? (
          <div className="flex justify-center py-10">
            <Loader2 className="w-6 h-6 animate-spin text-brand-primary" />
          </div>
        ) : messages.length === 0 ? (
          <div className="text-center py-10 space-y-2">
            <ShieldCheck className="w-8 h-8 mx-auto text-brand-primary/40" />
            <p className="text-gray-500 text-sm">{t('sys.escrowStart')}</p>
          </div>
        ) : (
          messages.map(msg => {
            const isMe = msg.sender_id === user?.id;
            if (msg.type === 'system') {
              return (
                <div key={msg.id} className="flex justify-center px-4">
                  <div className="px-4 py-2 bg-brand-primary/10 border border-brand-primary/20 rounded-full text-xs text-brand-primary font-medium text-center max-w-sm">
                    {msg.content}
                  </div>
                </div>
              );
            }
            return (
              <motion.div key={msg.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}
                className={cn('flex', isMe ? 'justify-end' : 'justify-start')}>
                <div className={cn('max-w-[72%] px-4 py-3 rounded-2xl text-sm leading-relaxed',
                  isMe ? 'bg-brand-primary text-brand-dark rounded-br-sm' : 'bg-brand-surface border border-white/10 rounded-bl-sm')}>
                  <p>{msg.content}</p>
                  <p className={cn('text-[10px] mt-1', isMe ? 'text-brand-dark/50' : 'text-gray-600')}>
                    {new Date(msg.created_at).toLocaleTimeString(lang === 'th' ? 'th-TH' : 'en-GB', { hour: '2-digit', minute: '2-digit' })}
                  </p>
                </div>
              </motion.div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <form onSubmit={sendMessage} className="p-3 border-t border-white/5 flex gap-2">
        <input type="text" value={text} onChange={e => setText(e.target.value)}
          placeholder={t('msg.typePlaceholder')}
          className="flex-1 bg-brand-dark border border-white/10 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary/50 transition-all" />
        <button type="submit" disabled={isSending || !text.trim()}
          className="p-2.5 bg-brand-primary text-brand-dark rounded-xl hover:scale-[1.05] disabled:opacity-50 transition-all">
          {isSending ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
        </button>
      </form>
    </div>
  );
}
