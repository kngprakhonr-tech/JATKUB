import React from 'react';
import { cn } from '../lib/utils';
import { useLanguage } from '../context/LanguageContext';

export const SELLER_RANKS = [
  { name: 'Bronze',   min: 0,      max: 10000,   emoji: '🥉', color: '#cd7f32' },
  { name: 'Silver',   min: 10000,  max: 50000,   emoji: '🥈', color: '#c0c0c0' },
  { name: 'Gold',     min: 50000,  max: 200000,  emoji: '🥇', color: '#ffd700' },
  { name: 'Platinum', min: 200000, max: 500000,  emoji: '💎', color: '#67e8f9' },
  { name: 'Diamond',  min: 500000, max: Infinity, emoji: '👑', color: '#c084fc' },
];

export function getCurrentRank(earnings: number) {
  return [...SELLER_RANKS].reverse().find(r => earnings >= r.min) ?? SELLER_RANKS[0];
}

export function getNextRank(earnings: number) {
  return SELLER_RANKS.find(r => r.min > earnings) ?? null;
}

interface SellerRankProps {
  earnings: number;
  compact?: boolean;
  showProgress?: boolean;
}

export default function SellerRank({ earnings, compact = false, showProgress = true }: SellerRankProps) {
  const { lang, t } = useLanguage();
  const rank = getCurrentRank(earnings);
  const next = getNextRank(earnings);
  const progress = next
    ? Math.min(100, ((earnings - rank.min) / (next.min - rank.min)) * 100)
    : 100;

  if (compact) {
    return (
      <span
        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-widest border border-white/10 bg-white/5"
        style={{ color: rank.color }}
      >
        {rank.emoji} {rank.name}
      </span>
    );
  }

  return (
    <div className="relative p-6 rounded-2xl bg-brand-surface border border-white/5 overflow-hidden">
      {/* Ambient glow */}
      <div
        className="absolute -top-10 -left-10 w-48 h-48 rounded-full blur-[80px] opacity-15 pointer-events-none"
        style={{ backgroundColor: rank.color }}
      />

      <div className="relative flex flex-col sm:flex-row sm:items-center gap-5">
        {/* Rank badge */}
        <div className="flex items-center gap-4 sm:gap-5">
          <div
            className="w-16 h-16 rounded-2xl flex items-center justify-center text-3xl shrink-0 border border-white/10"
            style={{ backgroundColor: `${rank.color}18` }}
          >
            {rank.emoji}
          </div>
          <div>
            <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">Seller Rank</p>
            <p className="text-2xl font-display font-black" style={{ color: rank.color }}>{rank.name}</p>
          </div>
        </div>

        {/* Divider */}
        <div className="hidden sm:block w-px h-10 bg-white/5 mx-2" />

        {/* Progress */}
        <div className="flex-1 space-y-2 min-w-0">
          {next ? (
            <>
              <div className="flex justify-between items-center text-[11px] text-gray-500">
                <span>{rank.name}</span>
                <span style={{ color: rank.color }}>
                  {lang === 'th'
                    ? `${t('rank.toNext')} ฿${(next.min - earnings).toLocaleString()} → ${next.name}`
                    : `฿${(next.min - earnings).toLocaleString()} ${t('rank.toNext')} ${next.name}`}
                </span>
              </div>
              <div className="h-1.5 bg-white/8 rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-700"
                  style={{ width: `${progress}%`, backgroundColor: rank.color }}
                />
              </div>
            </>
          ) : (
            <p className="text-xs font-bold" style={{ color: rank.color }}>
              🏆 {t('rank.maxRank')}
            </p>
          )}
        </div>

        {/* Earnings */}
        <div className="text-right shrink-0">
          <p className="text-[10px] text-gray-500 uppercase tracking-widest">
            {t('rank.totalEarned')}
          </p>
          <p className="text-lg font-display font-black text-white">
            ฿{earnings.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </p>
        </div>
      </div>

      {/* Tier strip */}
      {showProgress && (
        <div className="mt-5 pt-4 border-t border-white/5 grid grid-cols-5 gap-2">
          {SELLER_RANKS.map(r => {
            const reached = earnings >= r.min;
            return (
              <div key={r.name} className={cn('text-center transition-all', reached ? 'opacity-100' : 'opacity-20')}>
                <div className="text-xl">{r.emoji}</div>
                <div
                  className="text-[10px] font-bold mt-0.5"
                  style={reached ? { color: r.color } : { color: '#6b7280' }}
                >
                  {r.name}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
