-- Da incollare in Supabase > SQL Editor > Run. Si può rieseguire senza perdere dati.

create table if not exists public.config (
  id int primary key default 1 check (id = 1),
  utenti jsonb not null check (jsonb_typeof(utenti) = 'object'),
  password_tv text not null
);

alter table public.config add column if not exists aperte boolean not null default true;
-- Finché resta vuota, la pagina admin non accetta nessuno. Va impostata da Table Editor > config.
alter table public.config add column if not exists password_admin text;

create table if not exists public.pacchetti (
  id int generated always as identity primary key,
  proprietario text not null,
  numero int not null check (numero in (1, 2)),
  nome text not null check (length(nome) between 1 and 60),
  unique (proprietario, numero)
);

alter table public.pacchetti add column if not exists tipo text check (tipo in ('classica', 'originale'));
update public.pacchetti set tipo = case numero when 1 then 'classica' else 'originale' end where tipo is null;
alter table public.pacchetti alter column tipo set not null;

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
    'aperte', (select aperte from public.config),
    'pacchetti', (select coalesce(json_agg(p order by p.proprietario, p.numero), '[]') from public.pacchetti p),
    'voti', (select coalesce(json_agg(v), '[]') from public.voti v where v.utente = v_nome)
  );
end $$;

drop function if exists public.salva_pacchetto(text, text, int, text);
-- p_tipo può mancare: le pagine ancora aperte dalla versione precedente non lo mandano.
create or replace function public.salva_pacchetto(p_utente text, p_password text, p_numero int, p_nome text, p_tipo text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v_nome text := public.verifica(p_utente, p_password);
begin
  insert into public.pacchetti (proprietario, numero, nome, tipo)
  values (v_nome, p_numero, trim(p_nome), coalesce(p_tipo, case p_numero when 1 then 'classica' else 'originale' end))
  on conflict (proprietario, numero) do update set nome = excluded.nome, tipo = coalesce(p_tipo, public.pacchetti.tipo);
end $$;

create or replace function public.vota(p_utente text, p_password text, p_pacchetto int, p_categoria text, p_voto int) returns void
language plpgsql security definer set search_path = '' as $$
declare v_nome text := public.verifica(p_utente, p_password);
begin
  if not (select aperte from public.config) then raise exception 'Le votazioni sono chiuse'; end if;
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

create or replace function public.verifica_admin(p_admin text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.config where password_admin = p_admin) then
    raise exception 'Password admin sbagliata';
  end if;
end $$;

-- I voti escono senza il valore: l'admin gioca anche lui.
create or replace function public.admin_stato(p_admin text) returns json
language plpgsql security definer set search_path = '' as $$
begin
  perform public.verifica_admin(p_admin);
  return (select json_build_object(
    'utenti', c.utenti, 'password_tv', c.password_tv, 'aperte', c.aperte,
    'pacchetti', (select coalesce(json_agg(p order by p.proprietario, p.numero), '[]') from public.pacchetti p),
    'voti', (select coalesce(json_agg(json_build_object('utente', v.utente, 'pacchetto', v.pacchetto, 'categoria', v.categoria)), '[]') from public.voti v)
  ) from public.config c);
end $$;

-- Voti completi di valore, solo per l'esportazione.
create or replace function public.admin_voti(p_admin text) returns json
language plpgsql security definer set search_path = '' as $$
begin
  perform public.verifica_admin(p_admin);
  return (select json_build_object(
    'utenti', (select coalesce(json_agg(k order by k), '[]') from jsonb_object_keys(c.utenti) k),
    'pacchetti', (select coalesce(json_agg(p order by p.proprietario, p.numero), '[]') from public.pacchetti p),
    'voti', (select coalesce(json_agg(v), '[]') from public.voti v)
  ) from public.config c);
end $$;

-- p_vecchio null: aggiunge. p_nuovo null: elimina, con i suoi pacchetti e voti. Entrambi: rinomina e/o cambia password.
create or replace function public.admin_utente(p_admin text, p_vecchio text, p_nuovo text, p_password text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_nuovo text := trim(p_nuovo);
begin
  perform public.verifica_admin(p_admin);
  if p_vecchio is not null and not exists (select 1 from public.config where utenti ? p_vecchio) then
    raise exception 'Utente non trovato, ricarica la pagina';
  end if;
  if p_nuovo is null then
    delete from public.voti where utente = p_vecchio;
    delete from public.pacchetti where proprietario = p_vecchio;
    update public.config set utenti = utenti - p_vecchio where id = 1;
    return;
  end if;
  if v_nuovo = '' or coalesce(p_password, '') = '' then raise exception 'Servono nome e password'; end if;
  if exists (select 1 from public.config c, jsonb_object_keys(c.utenti) k
             where lower(k) = lower(v_nuovo) and k is distinct from p_vecchio) then
    raise exception 'Esiste già un utente con questo nome';
  end if;
  update public.config
  set utenti = (case when p_vecchio is null then utenti else utenti - p_vecchio end) || jsonb_build_object(v_nuovo, p_password)
  where id = 1;
  if p_vecchio <> v_nuovo then
    update public.pacchetti set proprietario = v_nuovo where proprietario = p_vecchio;
    update public.voti set utente = v_nuovo where utente = p_vecchio;
  end if;
end $$;

create or replace function public.admin_impostazioni(p_admin text, p_password_tv text, p_aperte boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.verifica_admin(p_admin);
  if p_password_tv = '' then raise exception 'La password della TV non può essere vuota'; end if;
  update public.config set password_tv = coalesce(p_password_tv, password_tv), aperte = coalesce(p_aperte, aperte) where id = 1;
end $$;

create or replace function public.admin_elimina_pacchetto(p_admin text, p_pacchetto int) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.verifica_admin(p_admin);
  delete from public.pacchetti where id = p_pacchetto;
end $$;

create or replace function public.admin_azzera(p_admin text, p_anche_pacchetti boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.verifica_admin(p_admin);
  if p_anche_pacchetti then truncate public.voti, public.pacchetti; else truncate public.voti; end if;
end $$;

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.stato, public.salva_pacchetto, public.vota, public.risultati,
  public.admin_stato, public.admin_voti, public.admin_utente, public.admin_impostazioni, public.admin_elimina_pacchetto, public.admin_azzera to anon;
