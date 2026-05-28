-- =================================================================
-- JATKUB — Digital Asset Marketplace
-- Schema v2 — fields match actual app code
-- Run this in: Supabase Dashboard → SQL Editor → Run
-- =================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- =================================================================
-- 1. PROFILES
-- =================================================================
CREATE TABLE IF NOT EXISTS public.profiles (
  id            UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username      TEXT UNIQUE NOT NULL,
  display_name  TEXT,
  avatar_url    TEXT,
  role          TEXT NOT NULL DEFAULT 'buyer'
                  CHECK (role IN ('buyer', 'seller', 'admin')),
  is_banned     BOOLEAN NOT NULL DEFAULT FALSE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Auto-create profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  INSERT INTO public.profiles (id, username, display_name, avatar_url)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'username', split_part(NEW.email, '@', 1)),
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    NEW.raw_user_meta_data->>'avatar_url'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- =================================================================
-- 2. PRODUCTS  (fields match Sell.tsx insert exactly)
-- =================================================================
CREATE TABLE IF NOT EXISTS public.products (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  seller_id     UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,

  name          TEXT,                          -- app inserts both name & title
  title         TEXT NOT NULL DEFAULT '',
  game          TEXT,                          -- app inserts both game & game_name
  game_name     TEXT NOT NULL DEFAULT '',
  price         NUMERIC(18,2) NOT NULL DEFAULT 0 CHECK (price >= 0),
  category      TEXT NOT NULL DEFAULT 'item',
  description   TEXT NOT NULL DEFAULT '',
  image_url     TEXT,
  images        TEXT[] NOT NULL DEFAULT '{}',
  seller_bank   JSONB DEFAULT '{}',            -- bank info for payout (AML)

  status        TEXT NOT NULL DEFAULT 'active',
  views         INT NOT NULL DEFAULT 0,
  sales_count   INT NOT NULL DEFAULT 0,
  avg_rating    NUMERIC(3,2),

  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_products_seller   ON public.products(seller_id);
CREATE INDEX IF NOT EXISTS idx_products_category ON public.products(category);
CREATE INDEX IF NOT EXISTS idx_products_status   ON public.products(status);

-- =================================================================
-- 3. WALLETS
-- =================================================================
CREATE TABLE IF NOT EXISTS public.wallets (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id     UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  currency    TEXT NOT NULL DEFAULT 'THB',
  balance     NUMERIC(18,2) NOT NULL DEFAULT 0.00,
  locked      NUMERIC(18,2) NOT NULL DEFAULT 0.00,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Auto-create wallet when profile is created
CREATE OR REPLACE FUNCTION public.handle_new_wallet()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  INSERT INTO public.wallets (user_id) VALUES (NEW.id)
  ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_profile_created_make_wallet ON public.profiles;
CREATE TRIGGER on_profile_created_make_wallet
  AFTER INSERT ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_wallet();

-- =================================================================
-- 4. ORDERS & ESCROW
-- =================================================================
CREATE TABLE IF NOT EXISTS public.orders (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  product_id      UUID REFERENCES public.products(id),
  buyer_id        UUID NOT NULL REFERENCES auth.users(id),
  seller_id       UUID REFERENCES auth.users(id),

  amount          NUMERIC(18,2) NOT NULL,
  currency        TEXT NOT NULL DEFAULT 'THB',
  platform_fee    NUMERIC(18,2) NOT NULL DEFAULT 0,
  seller_payout   NUMERIC(18,2) NOT NULL DEFAULT 0,

  escrow_status   TEXT NOT NULL DEFAULT 'holding',
  status          TEXT NOT NULL DEFAULT 'pending',
  payment_method  TEXT,

  buyer_confirmed_at  TIMESTAMPTZ,
  auto_release_at     TIMESTAMPTZ,
  completed_at        TIMESTAMPTZ,

  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_orders_buyer  ON public.orders(buyer_id);
CREATE INDEX IF NOT EXISTS idx_orders_seller ON public.orders(seller_id);

-- =================================================================
-- 5. MESSAGES  (Realtime chat per trade)
-- =================================================================
CREATE TABLE IF NOT EXISTS public.messages (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  order_id    UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  sender_id   UUID NOT NULL REFERENCES auth.users(id),
  content     TEXT,
  type        TEXT NOT NULL DEFAULT 'text',
  metadata    JSONB DEFAULT '{}',
  is_read     BOOLEAN NOT NULL DEFAULT FALSE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_messages_order ON public.messages(order_id);

-- =================================================================
-- 6. TRANSACTIONS
-- =================================================================
CREATE TABLE IF NOT EXISTS public.transactions (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id     UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  type        TEXT NOT NULL,
  amount      NUMERIC(18,2) NOT NULL,
  method      TEXT,
  status      TEXT NOT NULL DEFAULT 'Completed',
  description TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =================================================================
-- 7. WITHDRAWAL REQUESTS  (AML compliance)
-- =================================================================
CREATE TABLE IF NOT EXISTS public.withdrawal_requests (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  seller_id     UUID NOT NULL REFERENCES auth.users(id),
  amount        NUMERIC(18,2) NOT NULL,
  currency      TEXT NOT NULL DEFAULT 'THB',
  bank_snapshot JSONB NOT NULL DEFAULT '{}',
  status        TEXT NOT NULL DEFAULT 'pending',
  failure_reason TEXT,
  payout_ref    TEXT,
  requested_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  processed_at  TIMESTAMPTZ,
  processed_by  UUID REFERENCES auth.users(id)
);

-- =================================================================
-- 8. SUPPORT TICKETS
-- =================================================================
CREATE TABLE IF NOT EXISTS public.support_tickets (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id     UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  order_id    UUID REFERENCES public.orders(id) ON DELETE SET NULL,
  email       TEXT NOT NULL,
  subject     TEXT NOT NULL,
  message     TEXT NOT NULL,
  status      TEXT NOT NULL DEFAULT 'open',
  metadata    JSONB DEFAULT '{}',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =================================================================
-- 9. SELLERS ONBOARDING / KYC
-- =================================================================
CREATE TABLE IF NOT EXISTS public.sellers_onboarding (
  id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id             UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,

  full_name           TEXT NOT NULL,
  date_of_birth       DATE NOT NULL,
  nationality         TEXT NOT NULL,

  address_line1       TEXT NOT NULL,
  address_line2       TEXT,
  city                TEXT NOT NULL,
  state_province      TEXT,
  postal_code         TEXT NOT NULL,
  country_code        TEXT NOT NULL DEFAULT 'TH',

  bank_account_type   TEXT NOT NULL DEFAULT 'local',
  bank_name           TEXT NOT NULL,
  bank_account_name   TEXT NOT NULL,
  bank_account_number TEXT NOT NULL,
  bank_routing_code   TEXT,
  bank_country        TEXT NOT NULL DEFAULT 'TH',
  bank_currency       TEXT NOT NULL DEFAULT 'THB',

  id_doc_type         TEXT NOT NULL DEFAULT 'national_id',
  id_doc_front_url    TEXT NOT NULL,
  id_doc_back_url     TEXT,
  selfie_url          TEXT NOT NULL,

  status              TEXT NOT NULL DEFAULT 'pending'
                        CHECK (status IN ('pending', 'approved', 'rejected')),
  reviewed_by         UUID REFERENCES auth.users(id),
  reviewed_at         TIMESTAMPTZ,
  rejection_reason    TEXT,

  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sellers_onboarding_user   ON public.sellers_onboarding(user_id);
CREATE INDEX IF NOT EXISTS idx_sellers_onboarding_status ON public.sellers_onboarding(status);

-- =================================================================
-- 10. ROW LEVEL SECURITY
-- =================================================================
ALTER TABLE public.profiles            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wallets             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders              ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.withdrawal_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_tickets     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sellers_onboarding  ENABLE ROW LEVEL SECURITY;

-- profiles
DROP POLICY IF EXISTS "Public profiles are viewable" ON public.profiles;
CREATE POLICY "Public profiles are viewable"
  ON public.profiles FOR SELECT USING (true);
DROP POLICY IF EXISTS "Users update own profile" ON public.profiles;
CREATE POLICY "Users update own profile"
  ON public.profiles FOR UPDATE USING (auth.uid() = id);
DROP POLICY IF EXISTS "Users insert own profile" ON public.profiles;
CREATE POLICY "Users insert own profile"
  ON public.profiles FOR INSERT WITH CHECK (auth.uid() = id);

-- products
DROP POLICY IF EXISTS "Products viewable by all" ON public.products;
CREATE POLICY "Products viewable by all"
  ON public.products FOR SELECT USING (true);
DROP POLICY IF EXISTS "Sellers manage own products" ON public.products;
CREATE POLICY "Sellers manage own products"
  ON public.products FOR ALL USING (auth.uid() = seller_id);

-- wallets
DROP POLICY IF EXISTS "Users view own wallet" ON public.wallets;
CREATE POLICY "Users view own wallet"
  ON public.wallets FOR SELECT USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users update own wallet" ON public.wallets;
CREATE POLICY "Users update own wallet"
  ON public.wallets FOR UPDATE USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users insert own wallet" ON public.wallets;
CREATE POLICY "Users insert own wallet"
  ON public.wallets FOR INSERT WITH CHECK (auth.uid() = user_id);

-- orders
DROP POLICY IF EXISTS "Participants see own orders" ON public.orders;
CREATE POLICY "Participants see own orders"
  ON public.orders FOR SELECT
  USING (auth.uid() = buyer_id OR auth.uid() = seller_id);
DROP POLICY IF EXISTS "Buyers create orders" ON public.orders;
CREATE POLICY "Buyers create orders"
  ON public.orders FOR INSERT WITH CHECK (auth.uid() = buyer_id);
DROP POLICY IF EXISTS "Participants update orders" ON public.orders;
CREATE POLICY "Participants update orders"
  ON public.orders FOR UPDATE
  USING (auth.uid() = buyer_id OR auth.uid() = seller_id);

-- messages
DROP POLICY IF EXISTS "Trade participants see messages" ON public.messages;
CREATE POLICY "Trade participants see messages"
  ON public.messages FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id
        AND (o.buyer_id = auth.uid() OR o.seller_id = auth.uid())
    )
  );
DROP POLICY IF EXISTS "Trade participants send messages" ON public.messages;
CREATE POLICY "Trade participants send messages"
  ON public.messages FOR INSERT
  WITH CHECK (
    auth.uid() = sender_id AND
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id
        AND (o.buyer_id = auth.uid() OR o.seller_id = auth.uid())
    )
  );

-- transactions
DROP POLICY IF EXISTS "Users view own transactions" ON public.transactions;
CREATE POLICY "Users view own transactions"
  ON public.transactions FOR SELECT USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users insert own transactions" ON public.transactions;
CREATE POLICY "Users insert own transactions"
  ON public.transactions FOR INSERT WITH CHECK (auth.uid() = user_id);

-- withdrawal_requests
DROP POLICY IF EXISTS "Sellers view own withdrawals" ON public.withdrawal_requests;
CREATE POLICY "Sellers view own withdrawals"
  ON public.withdrawal_requests FOR SELECT USING (auth.uid() = seller_id);
DROP POLICY IF EXISTS "Sellers create withdrawals" ON public.withdrawal_requests;
CREATE POLICY "Sellers create withdrawals"
  ON public.withdrawal_requests FOR INSERT WITH CHECK (auth.uid() = seller_id);

-- support_tickets
DROP POLICY IF EXISTS "Anyone can submit ticket" ON public.support_tickets;
CREATE POLICY "Anyone can submit ticket"
  ON public.support_tickets FOR INSERT WITH CHECK (true);
DROP POLICY IF EXISTS "Users view own tickets" ON public.support_tickets;
CREATE POLICY "Users view own tickets"
  ON public.support_tickets FOR SELECT USING (auth.uid() = user_id);

-- sellers_onboarding
DROP POLICY IF EXISTS "Users view own kyc" ON public.sellers_onboarding;
CREATE POLICY "Users view own kyc"
  ON public.sellers_onboarding FOR SELECT USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users submit own kyc" ON public.sellers_onboarding;
CREATE POLICY "Users submit own kyc"
  ON public.sellers_onboarding FOR INSERT WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users update own kyc" ON public.sellers_onboarding;
CREATE POLICY "Users update own kyc"
  ON public.sellers_onboarding FOR UPDATE USING (auth.uid() = user_id);

-- =================================================================
-- 11. SELLER RANKS VIEW
-- =================================================================
CREATE OR REPLACE VIEW public.seller_ranks AS
SELECT
  p.id AS user_id,
  p.username,
  COALESCE(SUM(o.seller_payout), 0) AS total_earnings,
  COUNT(o.id)                        AS total_sales,
  CASE
    WHEN COALESCE(SUM(o.seller_payout), 0) >= 500000 THEN 'diamond'
    WHEN COALESCE(SUM(o.seller_payout), 0) >= 200000 THEN 'platinum'
    WHEN COALESCE(SUM(o.seller_payout), 0) >= 50000  THEN 'gold'
    WHEN COALESCE(SUM(o.seller_payout), 0) >= 10000  THEN 'silver'
    ELSE 'bronze'
  END AS rank
FROM public.profiles p
LEFT JOIN public.orders o
  ON o.seller_id = p.id AND o.status IN ('completed', 'released')
GROUP BY p.id, p.username;

-- =================================================================
-- 12. REALTIME
-- =================================================================
ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;
ALTER PUBLICATION supabase_realtime ADD TABLE public.orders;
