-- Run this once in your Supabase Dashboard -> SQL Editor

create table if not exists public.chat_logs (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  ip text not null,
  visitor_id text,
  session_id text,
  category text,
  prompt text not null,
  reply text,
  model text,
  status text not null default 'ok',
  turn_count integer not null default 1,
  user_agent text
);

-- Safe migration if you already created public.chat_logs earlier:
alter table public.chat_logs add column if not exists visitor_id text;
alter table public.chat_logs add column if not exists session_id text;
alter table public.chat_logs add column if not exists category text;

create index if not exists chat_logs_ip_created_at_idx
  on public.chat_logs (ip, created_at desc);

create index if not exists chat_logs_visitor_created_at_idx
  on public.chat_logs (visitor_id, created_at desc);

create index if not exists chat_logs_category_created_at_idx
  on public.chat_logs (category, created_at desc);

create index if not exists chat_logs_created_at_idx
  on public.chat_logs (created_at desc);

-- Separate Views shown in Supabase Table Editor:
create or replace view public.chat_logs_prospects as
  select created_at, category, visitor_id, ip, prompt, reply, session_id
  from public.chat_logs
  where category in ('prospect_projet', 'devis_prix', 'consultation_rdv')
  order by created_at desc;

create or replace view public.chat_logs_business as
  select created_at, category, visitor_id, ip, prompt, reply, session_id
  from public.chat_logs
  where category is distinct from 'salutation'
    and category is distinct from 'hors_sujet'
  order by created_at desc;

create or replace view public.chat_logs_noise as
  select created_at, category, visitor_id, ip, prompt, reply
  from public.chat_logs
  where category in ('salutation', 'hors_sujet')
  order by created_at desc;

alter table public.chat_logs enable row level security;

-- Recommended: put SUPABASE_SERVICE_ROLE_KEY (or sb_secret_...) in exora-next/.env
-- so server writes bypass RLS while public visitors cannot read anyone else's chats.
--
-- If you intentionally use a publishable/anon key instead of the secret/service_role key,
-- uncomment the policy below so the API route can insert rows:
--
-- create policy "Allow server chat log inserts with anon key"
--   on public.chat_logs
--   for insert
--   to anon
--   with check (true);

-- Helpful queries for checking what each visitor asked:
-- 1) Latest messages with user/visitor ID & IP:
--    select created_at, visitor_id, ip, prompt, reply, model, status from public.chat_logs order by created_at desc limit 100;
-- 2) Group prompts per unique browser/device (visitor_id):
--    select coalesce(visitor_id, ip) as user_key, max(ip) as last_ip, count(*) as questions, max(created_at) as last_seen, array_agg(prompt order by created_at) as prompts
--    from public.chat_logs
--    group by coalesce(visitor_id, ip)
--    order by last_seen desc;

