-- ═══════════════════════════════════════════════════════════════════
-- Stima — Promo di lancio: 4 mesi di Pro gratis ai primi 100 utenti
-- Esegui questo file nell'SQL Editor di Supabase (una sola volta).
-- ═══════════════════════════════════════════════════════════════════

-- Tabella contatore (una sola riga, id = 1)
create table if not exists public.launch_promo (
  id int primary key default 1,
  claimed int not null default 0
);

insert into public.launch_promo (id, claimed) values (1, 0)
on conflict (id) do nothing;

-- Funzione atomica: incrementa il contatore e restituisce la posizione
create or replace function public.claim_launch_promo()
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  pos int;
begin
  update public.launch_promo set claimed = claimed + 1 where id = 1 returning claimed into pos;
  if pos is null then
    insert into public.launch_promo (id, claimed) values (1, 1) returning claimed into pos;
  end if;
  return pos;
end;
$$;

-- Consenti la chiamata anche senza login (la promo è pubblica)
grant execute on function public.claim_launch_promo() to anon, authenticated;
