-- ============================================================================
-- Migration: Proactive Notifications (Telegram Bot + Web Push + Cron Dedup)
-- Jalankan di Supabase Dashboard -> SQL Editor (idempotent / aman dijalankan ulang).
-- ============================================================================

-- 1. Tambah kolom preferensi notifikasi, linking Telegram & tracking harian di profiles
alter table public.profiles
  add column if not exists telegram_chat_id text,
  add column if not exists telegram_link_token text unique,
  add column if not exists telegram_enabled boolean not null default false,
  add column if not exists web_push_enabled boolean not null default false,
  add column if not exists last_morning_briefing_date text,
  add column if not exists last_evening_briefing_date text;

-- 2. Tabel langganan Web Push per perangkat user
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  endpoint text not null,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now(),
  unique (user_id, endpoint)
);

create index if not exists idx_push_subscriptions_user
  on public.push_subscriptions (user_id);

-- 3. RLS & Grants untuk push_subscriptions
alter table public.push_subscriptions enable row level security;

grant select, insert, update, delete on public.push_subscriptions to authenticated;

drop policy if exists "push_subscriptions_select_own" on public.push_subscriptions;
create policy "push_subscriptions_select_own"
  on public.push_subscriptions for select
  using (auth.uid() = user_id);

drop policy if exists "push_subscriptions_insert_own" on public.push_subscriptions;
create policy "push_subscriptions_insert_own"
  on public.push_subscriptions for insert
  with check (auth.uid() = user_id);

drop policy if exists "push_subscriptions_update_own" on public.push_subscriptions;
create policy "push_subscriptions_update_own"
  on public.push_subscriptions for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "push_subscriptions_delete_own" on public.push_subscriptions;
create policy "push_subscriptions_delete_own"
  on public.push_subscriptions for delete
  using (auth.uid() = user_id);
