import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabaseClient';

const BalanceContext = createContext<{
  balance: number | null;
  refreshBalance: () => Promise<void>;
}>({
  balance: null,
  refreshBalance: async () => {},
});

export const BalanceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [balance, setBalance] = useState<number | null>(null);

  const refreshBalance = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setBalance(null); return; }

    const { data, error } = await supabase
      .from('wallets')
      .select('balance')
      .eq('user_id', user.id)
      .single();

    if (data) {
      setBalance(Number(data.balance));
    } else if (error && error.code === 'PGRST116') {
      // No wallet row yet — create one with 0
      await supabase.from('wallets').insert([{ user_id: user.id, balance: 0 }]);
      setBalance(0);
    }
  }, []);

  useEffect(() => {
    refreshBalance();

    // Refresh balance whenever the user signs in or out
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        refreshBalance();
      } else {
        setBalance(null);
      }
    });

    return () => subscription.unsubscribe();
  }, [refreshBalance]);

  return (
    <BalanceContext.Provider value={{ balance, refreshBalance }}>
      {children}
    </BalanceContext.Provider>
  );
};

export const useBalance = () => useContext(BalanceContext);
