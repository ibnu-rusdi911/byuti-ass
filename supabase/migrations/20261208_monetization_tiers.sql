-- ============================================================================
-- Migrasi Monetisasi 2 Tier (Free vs Pro Selamanya Rp29.000)
-- Kuota Harian (WIB), Voucher Redeem, & Transaksi SociaBuzz Webhook
-- Jalankan script ini di Supabase Dashboard -> SQL Editor (aman dijalankan ulang / idempoten)
-- ============================================================================

-- 1. Update kolom plan_tier & metadata upgrade di public.profiles
alter table public.profiles
  alter column plan_tier set default 'free';

alter table public.profiles
  add column if not exists plan_upgraded_at timestamptz,
  add column if not exists plan_source text;

-- Migrasi user default lama ('byok') ke 'free' (user 'pro' tidak disentuh)
update public.profiles
set plan_tier = 'free'
where plan_tier = 'byok';

-- 2. Tabel pemakaian harian AI per user (kunci tanggal YYYY-MM-DD WIB)
create table if not exists public.ai_usage_daily (
  user_id uuid not null references auth.users(id) on delete cascade,
  usage_date text not null,
  chat_count integer not null default 0 check (chat_count >= 0),
  morning_briefing_count integer not null default 0 check (morning_briefing_count >= 0),
  evening_briefing_count integer not null default 0 check (evening_briefing_count >= 0),
  weekly_recap_count integer not null default 0 check (weekly_recap_count >= 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, usage_date)
);

create index if not exists idx_ai_usage_daily_user_date
  on public.ai_usage_daily (user_id, usage_date desc);

alter table public.ai_usage_daily enable row level security;

-- User hanya boleh membaca statistik kuotanya sendiri; tulis hanya via backend (service_role)
revoke insert, update, delete on public.ai_usage_daily from authenticated, anon;
grant select on public.ai_usage_daily to authenticated;

drop policy if exists "ai_usage_daily_select_own" on public.ai_usage_daily;
create policy "ai_usage_daily_select_own"
  on public.ai_usage_daily for select
  using (auth.uid() = user_id);

-- 3. Tabel kode voucher Pro (hanya diakses backend service_role)
create table if not exists public.vouchers (
  code text primary key,
  plan_tier text not null default 'pro' check (plan_tier in ('pro')),
  max_uses integer not null default 1 check (max_uses >= 1),
  used_count integer not null default 0 check (used_count >= 0),
  is_active boolean not null default true,
  note text,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.vouchers enable row level security;
revoke all on public.vouchers from authenticated, anon;

-- 4. Riwayat penukaran voucher per user
create table if not exists public.voucher_redemptions (
  id uuid primary key default gen_random_uuid(),
  voucher_code text not null references public.vouchers(code) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  redeemed_at timestamptz not null default now(),
  unique (voucher_code, user_id)
);

alter table public.voucher_redemptions enable row level security;
revoke insert, update, delete on public.voucher_redemptions from authenticated, anon;
grant select on public.voucher_redemptions to authenticated;

drop policy if exists "voucher_redemptions_select_own" on public.voucher_redemptions;
create policy "voucher_redemptions_select_own"
  on public.voucher_redemptions for select
  using (auth.uid() = user_id);

-- 5. Log transaksi pembayaran (SociaBuzz Webhook / Voucher / Manual)
create table if not exists public.billing_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  provider text not null check (provider in ('sociabuzz', 'voucher', 'manual')),
  external_id text unique,
  email text,
  amount integer not null default 0,
  currency text not null default 'IDR',
  status text not null default 'completed' check (status in ('completed', 'unmatched_email', 'ignored')),
  raw_payload jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_billing_transactions_user_created
  on public.billing_transactions (user_id, created_at desc);

alter table public.billing_transactions enable row level security;
revoke insert, update, delete on public.billing_transactions from authenticated, anon;
grant select on public.billing_transactions to authenticated;

drop policy if exists "billing_transactions_select_own" on public.billing_transactions;
create policy "billing_transactions_select_own"
  on public.billing_transactions for select
  using (auth.uid() = user_id);
