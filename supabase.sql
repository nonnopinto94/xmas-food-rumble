-- Da incollare in Supabase > SQL Editor > Run. Si può rieseguire senza perdere dati.

create table if not exists public.config (
  id int primary key default 1 check (id = 1),
  utenti jsonb not null check (jsonb_typeof(utenti) = 'object'),
  password_tv text not null
);

create table if not exists public.pacchetti (
  id int generated always as identity primary key,
  proprietario text not null,
  numero int not null check (numero in (1, 2)),
  nome text not null check (length(nome) between 1 and 60),
  unique (proprietario, numero)
);

create table if not exists public.voti (
  utente text not null,
  pacchetto int not null references public.pacchetti on delete cascade,
  categoria text not null check (length(categoria) between 1 and 100),
  voto int not null check (voto between 1 and 10),
  primary key (utente, pacchetto, categoria)
);

-- Valori di esempio: cambiali da Table Editor > config, non qui (questo file è pubblico).
insert into public.config (utenti, password_tv)
values ('{"Nonna": "cambiami1", "Zio Piero": "cambiami2"}', 'cambiami3')
on conflict do nothing;

-- Le tabelle non sono accessibili dal sito: si passa solo dalle funzioni qui sotto.
alter table public.config enable row level security;
alter table public.pacchetti enable row level security;
alter table public.voti enable row level security;
revoke all on public.config, public.pacchetti, public.voti from anon, authenticated;

-- shortcut: nessun limite ai tentativi di password, aggiungerlo se l'app esce dalla famiglia
create or replace function public.verifica(p_utente text, p_password text) returns text
language plpgsql security definer set search_path = '' as $$
declare v_nome text;
begin
  select u.key into v_nome
  from public.config c, jsonb_each_text(c.utenti) u
  where lower(u.key) = lower(trim(p_utente)) and u.value = p_password;
  if v_nome is null then raise exception 'Nome o password sbagliati'; end if;
  return v_nome;
end $$;

create or replace function public.stato(p_utente text, p_password text) returns json
language plpgsql security definer set search_path = '' as $$
declare v_nome text := public.verifica(p_utente, p_password);
begin
  return json_build_object(
    'utente', v_nome,
    'pacchetti', (select coalesce(json_agg(p order by p.proprietario, p.numero), '[]') from public.pacchetti p),
    'voti', (select coalesce(json_agg(v), '[]') from public.voti v where v.utente = v_nome)
  );
end $$;

create or replace function public.salva_pacchetto(p_utente text, p_password text, p_numero int, p_nome text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_nome text := public.verifica(p_utente, p_password);
begin
  insert into public.pacchetti (proprietario, numero, nome) values (v_nome, p_numero, trim(p_nome))
  on conflict (proprietario, numero) do update set nome = excluded.nome;
end $$;

create or replace function public.vota(p_utente text, p_password text, p_pacchetto int, p_categoria text, p_voto int) returns void
language plpgsql security definer set search_path = '' as $$
declare v_nome text := public.verifica(p_utente, p_password);
begin
  if exists (select 1 from public.pacchetti where id = p_pacchetto and proprietario = v_nome) then
    raise exception 'Non puoi votare le tue patatine';
  end if;
  insert into public.voti (utente, pacchetto, categoria, voto) values (v_nome, p_pacchetto, p_categoria, p_voto)
  on conflict (utente, pacchetto, categoria) do update set voto = excluded.voto;
end $$;

create or replace function public.risultati(p_password text) returns json
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.config where password_tv = p_password) then
    raise exception 'Password della TV sbagliata';
  end if;
  return json_build_object(
    'utenti', (select coalesce(json_agg(u.key order by u.key), '[]') from public.config c, jsonb_each_text(c.utenti) u),
    'pacchetti', (select coalesce(json_agg(p order by p.id), '[]') from public.pacchetti p),
    'voti', (select coalesce(json_agg(v), '[]') from public.voti v)
  );
end $$;

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.stato, public.salva_pacchetto, public.vota, public.risultati to anon;
