-- ─────────────────────────────────────────────────────────────────
-- JATKUB Marketplace — Database Schema
-- Run this in: Supabase Dashboard → SQL Editor → New query → Run
-- ─────────────────────────────────────────────────────────────────

-- Extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ──────────────────── Tables ──────────────────────────────────────

-- profiles: extends Supabase auth.users
CREATE TABLE IF NOT EXISTS profiles (
  id          UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username    TEXT UNIQUE,
  avatar_url  TEXT,
  role        TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- wallets: one row per user
CREATE TABLE IF NOT EXISTS wallets (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  balance     NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (balance >= 0),
  locked      NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (locked >= 0),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- sellers_onboarding: KYC data
CREATE TABLE IF NOT EXISTS sellers_onboarding (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id             UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  status              TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  -- Personal info
  full_name           TEXT,
  email               TEXT,
  date_of_birth       DATE,
  nationality         TEXT,
  address             TEXT,
  city                TEXT,
  postal_code         TEXT,
  country             TEXT,
  -- Bank info
  bank_account_type   TEXT,
  bank_name           TEXT,
  bank_account_name   TEXT,
  bank_account_number TEXT,
  bank_routing_code   TEXT,
  bank_currency       TEXT DEFAULT 'THB',
  -- KYC documents
  id_doc_type         TEXT,
  id_front_url        TEXT,
  id_back_url         TEXT,
  selfie_url          TEXT,
  -- Review
  reviewed_by         UUID REFERENCES auth.users(id),
  reviewed_at         TIMESTAMPTZ,
  reject_reason       TEXT,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- listings: game items / accounts for sale
CREATE TABLE IF NOT EXISTS listings (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id   UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title       TEXT NOT NULL,
  game        TEXT NOT NULL,
  price       NUMERIC(12,2) NOT NULL CHECK (price > 0),
  rating      NUMERIC(3,2) DEFAULT 0,
  image       TEXT,
  category    TEXT NOT NULL CHECK (category IN ('Account', 'Item', 'Service', 'Currency', 'Boosting')),
  description TEXT,
  status      TEXT NOT NULL DEFAULT 'Available' CHECK (status IN ('Available', 'In Escrow', 'Sold')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- withdrawal_requests
CREATE TABLE IF NOT EXISTS withdrawal_requests (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id      UUID NOT NULL REFERENCES auth.users(id),
  gross_amount   NUMERIC(12,2) NOT NULL,
  fee            NUMERIC(12,2) NOT NULL,
  payout_amount  NUMERIC(12,2) NOT NULL,
  currency       TEXT NOT NULL DEFAULT 'THB',
  bank_snapshot  JSONB NOT NULL,
  status         TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'failed')),
  payout_ref     TEXT,
  failure_reason TEXT,
  processed_by   UUID REFERENCES auth.users(id),
  processed_at   TIMESTAMPTZ,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- notifications
CREATE TABLE IF NOT EXISTS notifications (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title      TEXT NOT NULL,
  body       TEXT,
  type       TEXT NOT NULL DEFAULT 'info' CHECK (type IN ('success', 'info', 'warning', 'error')),
  link       TEXT,
  read       BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
-- Add missing columns to existing notifications table (safe to re-run)
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS read       BOOLEAN     NOT NULL DEFAULT FALSE;
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS body       TEXT;
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS type       TEXT        NOT NULL DEFAULT 'info';
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS link       TEXT;

-- ──────────────────── Indexes ─────────────────────────────────────

CREATE INDEX IF NOT EXISTS wallets_user_id_idx            ON wallets(user_id);
CREATE INDEX IF NOT EXISTS listings_seller_id_idx         ON listings(seller_id);
CREATE INDEX IF NOT EXISTS listings_game_status_idx       ON listings(game, status);
CREATE INDEX IF NOT EXISTS withdrawals_seller_id_idx      ON withdrawal_requests(seller_id);
CREATE INDEX IF NOT EXISTS withdrawals_status_idx         ON withdrawal_requests(status);
CREATE INDEX IF NOT EXISTS notifications_user_unread_idx  ON notifications(user_id, read);

-- ──────────────────── Row Level Security ──────────────────────────

ALTER TABLE profiles             ENABLE ROW LEVEL SECURITY;
ALTER TABLE wallets              ENABLE ROW LEVEL SECURITY;
ALTER TABLE sellers_onboarding   ENABLE ROW LEVEL SECURITY;
ALTER TABLE listings             ENABLE ROW LEVEL SECURITY;
ALTER TABLE withdrawal_requests  ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications        ENABLE ROW LEVEL SECURITY;

-- profiles
CREATE POLICY "profiles_select_own"  ON profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "profiles_insert_own"  ON profiles FOR INSERT WITH CHECK (auth.uid() = id);
CREATE POLICY "profiles_update_own"  ON profiles FOR UPDATE USING (auth.uid() = id);

-- wallets: read-only for owner (mutations via SECURITY DEFINER RPCs only)
CREATE POLICY "wallets_select_own"   ON wallets  FOR SELECT USING (auth.uid() = user_id);

-- sellers_onboarding
CREATE POLICY "kyc_select_own"       ON sellers_onboarding FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "kyc_insert_own"       ON sellers_onboarding FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "kyc_update_own"       ON sellers_onboarding FOR UPDATE USING (auth.uid() = user_id);

-- listings: public read, sellers manage their own
CREATE POLICY "listings_select_all"  ON listings FOR SELECT USING (TRUE);
CREATE POLICY "listings_insert_own"  ON listings FOR INSERT WITH CHECK (auth.uid() = seller_id);
CREATE POLICY "listings_update_own"  ON listings FOR UPDATE USING (auth.uid() = seller_id);
CREATE POLICY "listings_delete_own"  ON listings FOR DELETE USING (auth.uid() = seller_id);

-- withdrawal_requests: owner reads only
CREATE POLICY "withdrawals_select_own" ON withdrawal_requests FOR SELECT USING (auth.uid() = seller_id);

-- notifications: owner reads and marks read
CREATE POLICY "notifications_select_own" ON notifications FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "notifications_update_own" ON notifications FOR UPDATE USING (auth.uid() = user_id);

-- ──────────────────── Trigger: auto-create wallet + profile ───────

CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  INSERT INTO profiles (id, username, avatar_url)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'username', split_part(NEW.email, '@', 1)),
    NEW.raw_user_meta_data->>'avatar_url'
  )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO wallets (user_id) VALUES (NEW.id)
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- ──────────────────── RPC Functions ───────────────────────────────

-- Lock funds + create withdrawal row (atomic)
CREATE OR REPLACE FUNCTION create_withdrawal_request(
  p_user_id       TEXT,
  p_amount        NUMERIC,
  p_fee           NUMERIC,
  p_payout        NUMERIC,
  p_currency      TEXT,
  p_bank_snapshot JSONB
) RETURNS withdrawal_requests LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_row withdrawal_requests;
BEGIN
  UPDATE wallets
  SET locked = locked + p_amount
  WHERE user_id::text = p_user_id AND (balance - locked) >= p_amount;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'insufficient_balance';
  END IF;

  INSERT INTO withdrawal_requests
    (seller_id, gross_amount, fee, payout_amount, currency, bank_snapshot, status)
  VALUES
    (p_user_id, p_amount, p_fee, p_payout, p_currency, p_bank_snapshot, 'pending')
  RETURNING * INTO v_row;

  RETURN v_row;
END;
$$;

-- Release locked funds back on rejection
CREATE OR REPLACE FUNCTION reject_withdrawal(
  p_withdrawal_id TEXT,
  p_admin_id      TEXT,
  p_reason        TEXT
) RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_row withdrawal_requests;
BEGIN
  SELECT * INTO v_row
  FROM withdrawal_requests
  WHERE id::text = p_withdrawal_id AND status = 'pending'
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'withdrawal_not_found';
  END IF;

  UPDATE wallets
  SET locked = locked - v_row.gross_amount
  WHERE user_id::text = v_row.seller_id::text;

  UPDATE withdrawal_requests
  SET status         = 'failed',
      failure_reason = p_reason,
      processed_by   = p_admin_id,
      processed_at   = NOW()
  WHERE id::text = p_withdrawal_id;
END;
$$;

-- Deduct balance + mark completed
CREATE OR REPLACE FUNCTION finalize_withdrawal(
  p_withdrawal_id TEXT,
  p_admin_id      TEXT,
  p_payout_ref    TEXT
) RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_row withdrawal_requests;
BEGIN
  SELECT * INTO v_row
  FROM withdrawal_requests
  WHERE id::text = p_withdrawal_id AND status = 'pending'
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'withdrawal_not_found';
  END IF;

  UPDATE wallets
  SET balance = balance - v_row.gross_amount,
      locked  = locked  - v_row.gross_amount
  WHERE user_id::text = v_row.seller_id::text;

  UPDATE withdrawal_requests
  SET status       = 'completed',
      payout_ref   = p_payout_ref,
      processed_by = p_admin_id,
      processed_at = NOW()
  WHERE id::text = p_withdrawal_id;
END;
$$;
