-- ═══════════════════════════════════════════════════════════════════
-- Stima - Attivazione funzioni online (esegui UNA VOLTA su Supabase)
-- Include: accettazione preventivi via link + promo di lancio (primi 100)
-- ═══════════════════════════════════════════════════════════════════

-- ---------------------------------------------------------------
-- 1) ACCETTAZIONE PREVENTIVI VIA LINK
-- ---------------------------------------------------------------
drop function if exists public.create_shared_quote(jsonb);
drop function if exists public.get_shared_quote(text);
drop function if exists public.accept_shared_quote(text, text, text);

create table if not exists public.shared_quotes (
  token text primary key,
  quote jsonb not null,
  created_at timestamptz default now(),
  accepted_at timestamptz,
  signature text,
  accepted_name text
);

alter table public.shared_quotes enable row level security;

create or replace function public.create_shared_quote(p_quote jsonb)
returns text
language plpgsql
security definer
set search_path = public
as $fn$
declare
  t text;
begin
  t := replace(gen_random_uuid()::text, '-', '');
  insert into public.shared_quotes (token, quote) values (t, p_quote);
  return t;
end;
$fn$;

create or replace function public.get_shared_quote(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  r jsonb;
begin
  select to_jsonb(sq) into r from public.shared_quotes sq where token = p_token;
  return r;
end;
$fn$;

create or replace function public.accept_shared_quote(p_token text, p_signature text, p_name text)
returns boolean
language plpgsql
security definer
set search_path = public
as $fn$
begin
  update public.shared_quotes
     set accepted_at = now(),
         signature = p_signature,
         accepted_name = p_name
   where token = p_token
     and accepted_at is null;
  return found;
end;
$fn$;

grant execute on function public.create_shared_quote(jsonb) to anon, authenticated;
grant execute on function public.get_shared_quote(text) to anon, authenticated;
grant execute on function public.accept_shared_quote(text, text, text) to anon, authenticated;

-- ---------------------------------------------------------------
-- 2) PROMO DI LANCIO (primi 100 utenti: 4 mesi Pro gratis)
-- ---------------------------------------------------------------
create table if not exists public.launch_promo (
  id int primary key default 1,
  claimed int not null default 0
);

alter table public.launch_promo enable row level security;

insert into public.launch_promo (id, claimed) values (1, 0)
on conflict (id) do nothing;

create or replace function public.claim_launch_promo()
returns int
language plpgsql
security definer
set search_path = public
as $fn$
declare
  pos int;
begin
  update public.launch_promo set claimed = claimed + 1 where id = 1 returning claimed into pos;
  if pos is null then
    insert into public.launch_promo (id, claimed) values (1, 1) returning claimed into pos;
  end if;
  return pos;
end;
$fn$;

-- Funzione di sola lettura per verificare lo stato della promo (non consuma posti)
create or replace function public.promo_status()
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  r jsonb;
begin
  select jsonb_build_object('claimed', claimed) into r from public.launch_promo where id = 1;
  return coalesce(r, jsonb_build_object('claimed', 0));
end;
$fn$;

grant execute on function public.claim_launch_promo() to anon, authenticated;
grant execute on function public.promo_status() to anon, authenticated;

-- ---------------------------------------------------------------
-- 3) PRENOTAZIONE ONLINE (link pubblico agenda)
-- ---------------------------------------------------------------
create table if not exists public.booking_pages (
  token text primary key,
  admin_token text not null,
  config jsonb not null,
  busy jsonb not null default '[]'::jsonb,
  updated_at timestamptz default now()
);

alter table public.booking_pages enable row level security;

create table if not exists public.booking_requests (
  id uuid primary key default gen_random_uuid(),
  token text not null,
  date text not null,
  time text not null,
  name text,
  phone text,
  email text,
  notes text,
  status text not null default 'pending',
  created_at timestamptz default now()
);

alter table public.booking_requests enable row level security;

create index if not exists booking_requests_token_idx on public.booking_requests (token);
create unique index if not exists booking_requests_slot_idx
  on public.booking_requests (token, date, time)
  where status in ('pending', 'accepted');

drop function if exists public.save_booking_page(text, jsonb, jsonb);

create or replace function public.save_booking_page(p_token text, p_config jsonb, p_busy jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_token text;
  v_admin text;
begin
  if p_token is null or length(trim(p_token)) = 0 then
    v_token := replace(gen_random_uuid()::text, '-', '');
    v_admin := replace(gen_random_uuid()::text, '-', '');
    insert into public.booking_pages (token, admin_token, config, busy, updated_at)
      values (v_token, v_admin, p_config, coalesce(p_busy, '[]'::jsonb), now());
    return jsonb_build_object('token', v_token, 'admin_token', v_admin);
  end if;

  update public.booking_pages
     set config = p_config,
         busy = coalesce(p_busy, '[]'::jsonb),
         updated_at = now()
   where token = p_token
   returning admin_token into v_admin;

  if v_admin is null then
    v_admin := replace(gen_random_uuid()::text, '-', '');
    insert into public.booking_pages (token, admin_token, config, busy, updated_at)
      values (p_token, v_admin, p_config, coalesce(p_busy, '[]'::jsonb), now());
  end if;

  return jsonb_build_object('token', p_token, 'admin_token', v_admin);
end;
$fn$;

create or replace function public.get_booking_page(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  r jsonb;
begin
  select jsonb_build_object(
    'config', bp.config,
    'busy', bp.busy,
    'taken', coalesce((
      select jsonb_agg(jsonb_build_object('date', br.date, 'time', br.time))
      from public.booking_requests br
      where br.token = bp.token and br.status in ('pending', 'accepted')
    ), '[]'::jsonb)
  ) into r
  from public.booking_pages bp
  where bp.token = p_token;
  return r;
end;
$fn$;

create or replace function public.create_booking_request(
  p_token text, p_date text, p_time text, p_name text, p_phone text, p_email text, p_notes text
)
returns boolean
language plpgsql
security definer
set search_path = public
as $fn$
begin
  if not exists (select 1 from public.booking_pages where token = p_token) then
    return false;
  end if;

  if exists (
    select 1 from public.booking_requests
    where token = p_token and date = p_date and time = p_time
      and status in ('pending', 'accepted')
  ) then
    return false;
  end if;

  insert into public.booking_requests (token, date, time, name, phone, email, notes)
  values (
    p_token, p_date, p_time,
    left(coalesce(p_name, ''), 120),
    left(coalesce(p_phone, ''), 40),
    left(coalesce(p_email, ''), 160),
    left(coalesce(p_notes, ''), 600)
  );
  return true;
exception
  when unique_violation then
    return false;
end;
$fn$;

create or replace function public.get_booking_requests(p_token text, p_admin_token text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  r jsonb;
begin
  if not exists (
    select 1 from public.booking_pages where token = p_token and admin_token = p_admin_token
  ) then
    return '[]'::jsonb;
  end if;

  select coalesce(jsonb_agg(to_jsonb(br) order by br.created_at), '[]'::jsonb) into r
  from public.booking_requests br
  where br.token = p_token;
  return r;
end;
$fn$;

create or replace function public.resolve_booking_request(
  p_token text, p_admin_token text, p_id uuid, p_status text
)
returns boolean
language plpgsql
security definer
set search_path = public
as $fn$
begin
  if not exists (
    select 1 from public.booking_pages where token = p_token and admin_token = p_admin_token
  ) then
    return false;
  end if;

  update public.booking_requests
     set status = p_status
   where id = p_id and token = p_token;
  return found;
end;
$fn$;

grant execute on function public.save_booking_page(text, jsonb, jsonb) to anon, authenticated;
grant execute on function public.get_booking_page(text) to anon, authenticated;
grant execute on function public.create_booking_request(text, text, text, text, text, text, text) to anon, authenticated;
grant execute on function public.get_booking_requests(text, text) to anon, authenticated;
grant execute on function public.resolve_booking_request(text, text, uuid, text) to anon, authenticated;

