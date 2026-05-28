/**
 * Withdrawal API — Express route handler
 * POST /api/withdrawal/request
 * POST /api/withdrawal/process  (Admin only)
 *
 * Flow:
 *   1. Seller submits request → funds locked in wallet → row inserted
 *   2. Admin approves → Stripe payout triggered → wallet deducted → row updated
 */

import express, { Request, Response } from 'express';
import { createClient } from '@supabase/supabase-js';
import { discord } from '../lib/discord.js';
// import Stripe from 'stripe';  // npm install stripe

const router = express.Router();

// Server-side Supabase client (uses SERVICE_ROLE key — never expose to browser)
const supabaseAdmin = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

// const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, { apiVersion: '2024-12-18.acacia' });

const MIN_WITHDRAWAL = 100;     // minimum amount in platform currency
const PLATFORM_FEE_PCT = 0.02; // 2% withdrawal fee

// ─────────────────────────────────────────────────────────────────
// POST /api/withdrawal/request
// Body: { amount: number, currency: string }
// Auth: Bearer <supabase_jwt>
// ─────────────────────────────────────────────────────────────────
router.post('/request', async (req: Request, res: Response) => {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Missing authorization token' });
  }

  const token = authHeader.split(' ')[1];

  // 1. Verify JWT and get user identity
  const { data: { user }, error: authError } = await supabaseAdmin.auth.getUser(token);
  if (authError || !user) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }

  const { amount, currency = 'THB' } = req.body;

  // 2. Input validation
  if (!amount || typeof amount !== 'number' || amount < MIN_WITHDRAWAL) {
    return res.status(400).json({
      error: `Minimum withdrawal is ${MIN_WITHDRAWAL} ${currency}`
    });
  }

  // 3. Verify seller has approved KYC
  const { data: kyc } = await supabaseAdmin
    .from('sellers_onboarding')
    .select('status, bank_account_type, bank_name, bank_account_name, bank_account_number, bank_routing_code, bank_currency')
    .eq('user_id', user.id)
    .single();

  if (!kyc || kyc.status !== 'approved') {
    return res.status(403).json({
      error: 'Seller verification required before withdrawal'
    });
  }

  // 4. Check available wallet balance
  const { data: wallet } = await supabaseAdmin
    .from('wallets')
    .select('balance, locked')
    .eq('user_id', user.id)
    .single();

  if (!wallet || wallet.balance - wallet.locked < amount) {
    return res.status(400).json({
      error: 'Insufficient available balance',
      available: wallet ? wallet.balance - wallet.locked : 0
    });
  }

  const fee    = parseFloat((amount * PLATFORM_FEE_PCT).toFixed(2));
  const payout = parseFloat((amount - fee).toFixed(2));

  // 5. Lock funds in wallet + create withdrawal request (atomic transaction)
  const { data: withdrawal, error: txError } = await supabaseAdmin.rpc(
    'create_withdrawal_request',
    {
      p_user_id:      user.id,
      p_amount:       amount,
      p_fee:          fee,
      p_payout:       payout,
      p_currency:     currency,
      p_bank_snapshot: {
        bank_account_type:   kyc.bank_account_type,
        bank_name:           kyc.bank_name,
        bank_account_name:   kyc.bank_account_name,
        bank_account_number: kyc.bank_account_number,  // encrypted in DB
        bank_routing_code:   kyc.bank_routing_code,
        bank_currency:       kyc.bank_currency,
      }
    }
  );

  if (txError) {
    console.error('[withdrawal/request]', txError);
    return res.status(500).json({ error: 'Failed to create withdrawal request' });
  }

  discord.withdrawalRequest({
    amount,
    bank: kyc.bank_name || 'Unknown',
    name: kyc.bank_account_name || 'Unknown',
  });

  return res.status(201).json({
    message: 'Withdrawal request submitted',
    withdrawalId: withdrawal.id,
    amount,
    fee,
    payout,
    status: 'pending',
    estimatedDays: '1-3 business days'
  });
});

// ─────────────────────────────────────────────────────────────────
// POST /api/withdrawal/process
// Body: { withdrawalId: string, action: 'approve' | 'reject', reason?: string }
// Auth: Bearer <admin_jwt>
// ─────────────────────────────────────────────────────────────────
router.post('/process', async (req: Request, res: Response) => {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Missing authorization token' });
  }

  const token = authHeader.split(' ')[1];

  // 1. Authenticate admin
  const { data: { user }, error: authError } = await supabaseAdmin.auth.getUser(token);
  if (authError || !user) return res.status(401).json({ error: 'Unauthorized' });

  const { data: profile } = await supabaseAdmin
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single();

  if (profile?.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required' });
  }

  const { withdrawalId, action, reason } = req.body;
  if (!withdrawalId || !['approve', 'reject'].includes(action)) {
    return res.status(400).json({ error: 'Invalid request body' });
  }

  // 2. Fetch withdrawal request
  const { data: withdrawal } = await supabaseAdmin
    .from('withdrawal_requests')
    .select('*')
    .eq('id', withdrawalId)
    .eq('status', 'pending')
    .single();

  if (!withdrawal) {
    return res.status(404).json({ error: 'Withdrawal not found or already processed' });
  }

  // ── REJECT path ──────────────────────────────────────────────
  if (action === 'reject') {
    await supabaseAdmin.rpc('reject_withdrawal', {
      p_withdrawal_id:  withdrawalId,
      p_admin_id:       user.id,
      p_reason:         reason ?? 'Rejected by admin',
    });
    discord.withdrawalRejected({
      amount: withdrawal.gross_amount,
      reason: reason ?? 'Rejected by admin',
    });
    return res.json({ message: 'Withdrawal rejected, funds returned to seller' });
  }

  // ── APPROVE path ─────────────────────────────────────────────
  // 3. Trigger actual bank payout via Stripe
  let payoutRef = '';
  try {
    /**
     * Real Stripe Connect payout would go here:
     *
     * const transfer = await stripe.transfers.create({
     *   amount: Math.round(withdrawal.payout_amount * 100),  // in smallest currency unit
     *   currency: withdrawal.currency.toLowerCase(),
     *   destination: withdrawal.bank_snapshot.stripe_account_id,
     *   transfer_group: withdrawalId,
     * });
     * payoutRef = transfer.id;
     *
     * For local Thai banks (PromptPay), use SCB Open API / KBank API instead.
     */
    payoutRef = `MOCK_PAYOUT_${Date.now()}`;
  } catch (stripeError) {
    console.error('[stripe payout error]', stripeError);
    return res.status(502).json({ error: 'Payment gateway error, please retry' });
  }

  // 4. Finalize: deduct wallet + update withdrawal row
  const { error: finalizeError } = await supabaseAdmin.rpc('finalize_withdrawal', {
    p_withdrawal_id: withdrawalId,
    p_admin_id:      user.id,
    p_payout_ref:    payoutRef,
  });

  if (finalizeError) {
    console.error('[finalize_withdrawal]', finalizeError);
    return res.status(500).json({ error: 'Failed to finalize withdrawal' });
  }

  discord.withdrawalApproved({
    amount: withdrawal.gross_amount,
    payout: withdrawal.payout_amount,
    bank:   withdrawal.bank_snapshot?.bank_name || 'Unknown',
    name:   withdrawal.bank_snapshot?.bank_account_name || 'Unknown',
  });

  return res.json({
    message: 'Withdrawal processed successfully',
    payoutRef,
    status: 'completed'
  });
});

export default router;

/*
─────────────────────────────────────────────────────────────────
Companion Supabase RPC functions (add to schema.sql)
─────────────────────────────────────────────────────────────────

-- Atomically lock funds and create withdrawal row
CREATE OR REPLACE FUNCTION create_withdrawal_request(
  p_user_id UUID, p_amount NUMERIC, p_fee NUMERIC,
  p_payout NUMERIC, p_currency TEXT, p_bank_snapshot JSONB
) RETURNS withdrawal_requests LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE v_row withdrawal_requests;
BEGIN
  UPDATE wallets SET locked = locked + p_amount
  WHERE user_id = p_user_id AND (balance - locked) >= p_amount;
  IF NOT FOUND THEN RAISE EXCEPTION 'insufficient_balance'; END IF;

  INSERT INTO withdrawal_requests
    (seller_id, amount, currency, bank_snapshot, status)
  VALUES (p_user_id, p_payout, p_currency, p_bank_snapshot, 'pending')
  RETURNING * INTO v_row;

  RETURN v_row;
END;
$$;

-- Release locked funds back on rejection
CREATE OR REPLACE FUNCTION reject_withdrawal(
  p_withdrawal_id UUID, p_admin_id UUID, p_reason TEXT
) RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE v_row withdrawal_requests;
BEGIN
  SELECT * INTO v_row FROM withdrawal_requests WHERE id = p_withdrawal_id FOR UPDATE;

  UPDATE wallets SET locked = locked - v_row.amount WHERE user_id = v_row.seller_id;

  UPDATE withdrawal_requests
  SET status = 'failed', failure_reason = p_reason,
      processed_by = p_admin_id, processed_at = NOW()
  WHERE id = p_withdrawal_id;
END;
$$;

-- Deduct balance + mark completed
CREATE OR REPLACE FUNCTION finalize_withdrawal(
  p_withdrawal_id UUID, p_admin_id UUID, p_payout_ref TEXT
) RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE v_row withdrawal_requests;
BEGIN
  SELECT * INTO v_row FROM withdrawal_requests WHERE id = p_withdrawal_id FOR UPDATE;

  UPDATE wallets
  SET balance = balance - v_row.amount,
      locked  = locked  - v_row.amount
  WHERE user_id = v_row.seller_id;

  UPDATE withdrawal_requests
  SET status = 'completed', payout_ref = p_payout_ref,
      processed_by = p_admin_id, processed_at = NOW()
  WHERE id = p_withdrawal_id;
END;
$$;
*/
