-- ============================================================================
-- byuti-ass (AI Personal Task Assistant) — Supabase Schema Migration
-- Target: Fresh Supabase PostgreSQL + Google OAuth + Row Level Security (RLS)
-- Jalankan seluruh script ini di Supabase Dashboard -> SQL Editor.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Helper Functions
-- ----------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- 2. Profiles (1:1 dengan auth.users)
-- Menyimpan preferensi asisten, jadwal briefing, custom personality, & AI tier
-- ----------------------------------------------------------------------------

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  display_name text not null default 'Bos',
  avatar_url text,
  assistant_name text not null default 'Asisten',
  timezone text not null default 'Asia/Jakarta',
  morning_briefing_time time not null default '07:00',
  evening_briefing_time time not null default '17:00',
  weekly_recap_day smallint not null default 5 check (weekly_recap_day between 0 and 6),
  custom_personality_prompt text not null default '',
  ai_provider text not null default 'gemini' check (ai_provider in ('gemini', 'openai', 'claude')),
  preferred_model text not null default 'gemini-3.5-flash-lite',
  plan_tier text not null default 'free' check (plan_tier in ('byok', 'free', 'pro')),
  plan_upgraded_at timestamptz,
  plan_source text,
  ui_theme text not null default 'light' check (ui_theme in ('light', 'dark', 'system')),
  telegram_chat_id text,
  telegram_enabled boolean not null default false,
  web_push_enabled boolean not null default false,
  last_morning_briefing_date text,
  last_evening_briefing_date text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Trigger otomatis membuat profile saat user pertama kali login (Google OAuth)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text;
  v_avatar text;
begin
  v_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'Bos'
  );
  v_avatar := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'avatar_url'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'picture'), '')
  );

  insert into public.profiles (id, email, display_name, avatar_url)
  values (new.id, new.email, v_name, v_avatar)
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ----------------------------------------------------------------------------
-- 3. Tasks
-- Menyimpan tugas pribadi, konteks sumber (WA/email/voice), klien & pengirim
-- ----------------------------------------------------------------------------

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(trim(title)) > 0),
  status text not null default 'todo' check (status in ('todo', 'doing', 'pending', 'done', 'archived')),
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high', 'urgent')),
  tags text[] not null default '{}',
  project_or_client text,
  requester text,
  source_type text not null default 'manual' check (source_type in ('manual', 'chat', 'voice', 'wa_paste', 'email_paste')),
  raw_source_text text,
  notes text,
  external_links jsonb not null default '[]'::jsonb,
  start_date timestamptz,
  due_date timestamptz,
  completed_at timestamptz,
  last_reminded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_tasks_user_status_due
  on public.tasks (user_id, status, due_date asc nulls last);

create index if not exists idx_tasks_user_created
  on public.tasks (user_id, created_at desc);

create index if not exists idx_tasks_tags_gin
  on public.tasks using gin (tags);

drop trigger if exists trg_tasks_updated_at on public.tasks;
create trigger trg_tasks_updated_at
  before update on public.tasks
  for each row execute function public.set_updated_at();

-- Otomatis isi start_date / completed_at saat transisi status
create or replace function public.handle_task_lifecycle()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'INSERT' then
    if new.status = 'doing' and new.start_date is null then
      new.start_date := now();
    end if;
    if new.status = 'done' and new.completed_at is null then
      new.completed_at := now();
    end if;
  elsif tg_op = 'UPDATE' then
    if new.status = 'doing' and old.status <> 'doing' and new.start_date is null then
      new.start_date := now();
    end if;
    if new.status = 'done' and old.status <> 'done' then
      new.completed_at := coalesce(new.completed_at, now());
    elsif new.status <> 'done' and old.status = 'done' then
      new.completed_at := null;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_tasks_lifecycle on public.tasks;
create trigger trg_tasks_lifecycle
  before insert or update on public.tasks
  for each row execute function public.handle_task_lifecycle();

-- ----------------------------------------------------------------------------
-- 4. Task Logs
-- Jejak perpindahan status otomatis & manual
-- ----------------------------------------------------------------------------

create table if not exists public.task_logs (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  old_status text,
  new_status text not null,
  changed_by text not null default 'user' check (changed_by in ('user', 'ai_assistant', 'system')),
  note text,
  changed_at timestamptz not null default now()
);

create index if not exists idx_task_logs_task_changed
  on public.task_logs (task_id, changed_at desc);

create index if not exists idx_task_logs_user_changed
  on public.task_logs (user_id, changed_at desc);

create or replace function public.handle_task_status_log()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.task_logs (task_id, user_id, old_status, new_status, changed_by)
    values (
      new.id,
      new.user_id,
      null,
      new.status,
      case when new.source_type = 'manual' then 'user' else 'ai_assistant' end
    );
  elsif tg_op = 'UPDATE' and new.status is distinct from old.status then
    insert into public.task_logs (task_id, user_id, old_status, new_status, changed_by)
    values (new.id, new.user_id, old.status, new.status, 'user');
  end if;
  return new;
end;
$$;

drop trigger if exists trg_tasks_status_log on public.tasks;
create trigger trg_tasks_status_log
  after insert or update of status on public.tasks
  for each row execute function public.handle_task_status_log();

-- ----------------------------------------------------------------------------
-- 5. Chat Messages
-- Menyimpan memori percakapan asisten per user
-- ----------------------------------------------------------------------------

create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  role text not null check (role in ('user', 'assistant', 'system')),
  input_mode text not null default 'text' check (input_mode in ('text', 'voice', 'paste')),
  content text not null,
  action_taken text,
  ai_provider text,
  affected_task_ids uuid[] not null default '{}',
  created_at timestamptz not null default now()
);

create index if not exists idx_chat_messages_user_created
  on public.chat_messages (user_id, created_at desc);

-- ----------------------------------------------------------------------------
-- 6. Briefings & Notifications
-- Menyimpan briefing pagi/sore, rekap mingguan, alert deadline, & laporan atasan
-- ----------------------------------------------------------------------------

create table if not exists public.briefings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  type text not null check (
    type in ('morning_briefing', 'evening_briefing', 'weekly_recap', 'deadline_alert', 'boss_report')
  ),
  title text not null,
  content text not null,
  is_read boolean not null default false,
  period_start timestamptz,
  period_end timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_briefings_user_unread_created
  on public.briefings (user_id, is_read, created_at desc);

-- ----------------------------------------------------------------------------
-- 6b. Push Subscriptions (Web Push per perangkat user)
-- ----------------------------------------------------------------------------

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

-- ----------------------------------------------------------------------------
-- 6c. Monetisasi: Kuota Harian AI, Voucher, & Log Transaksi Billing
-- ----------------------------------------------------------------------------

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

create table if not exists public.voucher_redemptions (
  id uuid primary key default gen_random_uuid(),
  voucher_code text not null references public.vouchers(code) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  redeemed_at timestamptz not null default now(),
  unique (voucher_code, user_id)
);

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

-- ----------------------------------------------------------------------------
-- 7. Row Level Security (RLS)
-- Setiap user hanya dapat mengakses datanya sendiri
-- ----------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.tasks enable row level security;
alter table public.task_logs enable row level security;
alter table public.chat_messages enable row level security;
alter table public.briefings enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.ai_usage_daily enable row level security;
alter table public.vouchers enable row level security;
alter table public.voucher_redemptions enable row level security;
alter table public.billing_transactions enable row level security;

-- Hak akses eksplisit untuk role authenticated (RLS tetap membatasi per user)
grant usage on schema public to anon, authenticated;
grant select, insert, update on public.profiles to authenticated;
grant select, insert, update, delete on public.tasks to authenticated;
grant select, insert, delete on public.task_logs to authenticated;
grant select, insert, delete on public.chat_messages to authenticated;
grant select, insert, update, delete on public.briefings to authenticated;
grant select, insert, update, delete on public.push_subscriptions to authenticated;
grant select on public.ai_usage_daily to authenticated;
grant select on public.voucher_redemptions to authenticated;
grant select on public.billing_transactions to authenticated;

-- Profiles policies
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles for select
  using (auth.uid() = id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
  on public.profiles for insert
  with check (auth.uid() = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- Tasks policies
drop policy if exists "tasks_select_own" on public.tasks;
create policy "tasks_select_own"
  on public.tasks for select
  using (auth.uid() = user_id);

drop policy if exists "tasks_insert_own" on public.tasks;
create policy "tasks_insert_own"
  on public.tasks for insert
  with check (auth.uid() = user_id);

drop policy if exists "tasks_update_own" on public.tasks;
create policy "tasks_update_own"
  on public.tasks for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "tasks_delete_own" on public.tasks;
create policy "tasks_delete_own"
  on public.tasks for delete
  using (auth.uid() = user_id);

-- Task logs policies
drop policy if exists "task_logs_select_own" on public.task_logs;
create policy "task_logs_select_own"
  on public.task_logs for select
  using (auth.uid() = user_id);

drop policy if exists "task_logs_insert_own" on public.task_logs;
create policy "task_logs_insert_own"
  on public.task_logs for insert
  with check (auth.uid() = user_id);

drop policy if exists "task_logs_delete_own" on public.task_logs;
create policy "task_logs_delete_own"
  on public.task_logs for delete
  using (auth.uid() = user_id);

-- Chat messages policies
drop policy if exists "chat_messages_select_own" on public.chat_messages;
create policy "chat_messages_select_own"
  on public.chat_messages for select
  using (auth.uid() = user_id);

drop policy if exists "chat_messages_insert_own" on public.chat_messages;
create policy "chat_messages_insert_own"
  on public.chat_messages for insert
  with check (auth.uid() = user_id);

drop policy if exists "chat_messages_delete_own" on public.chat_messages;
create policy "chat_messages_delete_own"
  on public.chat_messages for delete
  using (auth.uid() = user_id);

-- Briefings policies
drop policy if exists "briefings_select_own" on public.briefings;
create policy "briefings_select_own"
  on public.briefings for select
  using (auth.uid() = user_id);

drop policy if exists "briefings_insert_own" on public.briefings;
create policy "briefings_insert_own"
  on public.briefings for insert
  with check (auth.uid() = user_id);

drop policy if exists "briefings_update_own" on public.briefings;
create policy "briefings_update_own"
  on public.briefings for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "briefings_delete_own" on public.briefings;
create policy "briefings_delete_own"
  on public.briefings for delete
  using (auth.uid() = user_id);

-- Push subscriptions policies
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

-- Billing & Usage policies (read-only untuk user; tulis hanya via backend service_role)
drop policy if exists "ai_usage_daily_select_own" on public.ai_usage_daily;
create policy "ai_usage_daily_select_own"
  on public.ai_usage_daily for select
  using (auth.uid() = user_id);

drop policy if exists "voucher_redemptions_select_own" on public.voucher_redemptions;
create policy "voucher_redemptions_select_own"
  on public.voucher_redemptions for select
  using (auth.uid() = user_id);

drop policy if exists "billing_transactions_select_own" on public.billing_transactions;
create policy "billing_transactions_select_own"
  on public.billing_transactions for select
  using (auth.uid() = user_id);
