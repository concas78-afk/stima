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
