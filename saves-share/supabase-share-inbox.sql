-- Remember That: Share inbox (iPhone Shortcut -> app) and sync between your devices.
-- Run once in Supabase > SQL Editor > New query > paste all of this > Run.
-- Safe to run again. Adds three new tables. Does not touch your current app's saves, photos or sign-in.
--
-- How it works:
--   * The app makes a private key on your device. Only a scrambled copy (a hash) is stored here.
--   * share_open(key) gives the app a separate SAVE CODE for the Shortcut.
--   * share_save(code, link, note, category): the ONLY thing the Shortcut can do. It adds one link.
--     It can never read anything back.
--   * share_take(key): the app collects waiting links and clears them.
--   * Nobody can read or change the tables directly.

create table if not exists public.share_box (
  id uuid primary key default gen_random_uuid(),
  read_hash text not null unique,
  save_code text not null unique check (length(save_code) >= 24),
  created_at timestamptz not null default now()
);

create table if not exists public.share_items (
  id bigint generated always as identity primary key,
  box uuid not null references public.share_box(id) on delete cascade,
  url text not null check (length(url) <= 2000 and url ~* '^https?://'),
  note text check (note is null or length(note) <= 500),
  cat text check (cat is null or length(cat) <= 40),
  created_at timestamptz not null default now()
);
create index if not exists share_items_box_idx on public.share_items (box, created_at);

alter table public.share_box enable row level security;
alter table public.share_items enable row level security;
revoke all on table public.share_box from anon, authenticated, public;
revoke all on table public.share_items from anon, authenticated, public;
-- (No policies: the tables are only reached through the functions below.)

-- The app: get (or make) this device's save code ----------------------------
create or replace function public.share_open(p_key text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_hash text;
  v_code text;
begin
  if p_key is null or length(p_key) < 40 or length(p_key) > 200 then
    raise exception 'Key not recognised' using errcode = '28000';
  end if;
  v_hash := encode(sha256(convert_to(p_key, 'UTF8')), 'hex');
  select save_code into v_code from public.share_box where read_hash = v_hash;
  if v_code is not null then
    return v_code;
  end if;
  -- Gentle limit while testing, so nobody can fill the database with empty inboxes.
  if (select count(*) from public.share_box where created_at > now() - interval '1 hour') >= 200 then
    raise exception 'Too many new inboxes. Try again later.' using errcode = '54000';
  end if;
  v_code := 'rt_' || replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
  insert into public.share_box (read_hash, save_code) values (v_hash, v_code)
  on conflict (read_hash) do nothing;
  select save_code into v_code from public.share_box where read_hash = v_hash;
  return v_code;
end;
$$;

-- The app: make a new save code (the old one stops working) -----------------
create or replace function public.share_reset(p_key text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_code text := 'rt_' || replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
begin
  if p_key is null or length(p_key) < 40 then
    raise exception 'Key not recognised' using errcode = '28000';
  end if;
  update public.share_box set save_code = v_code
  where read_hash = encode(sha256(convert_to(p_key, 'UTF8')), 'hex');
  if not found then
    raise exception 'Key not recognised' using errcode = '28000';
  end if;
  return v_code;
end;
$$;

-- The Shortcut's one job: add a link -------------------------------------------
create or replace function public.share_save(p_code text, p_url text, p_note text default null, p_cat text default null)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_box uuid;
  -- Accepts a bare link, or shared text with a link inside it.
  v_url text := coalesce(substring(coalesce(p_url, '') from '(?i)https?://[^\s<>"]+'), '');
  v_cat text := nullif(left(btrim(coalesce(p_cat, '')), 40), '');
begin
  if p_code is null or length(p_code) < 24 then
    raise exception 'Save code not recognised' using errcode = '28000';
  end if;
  select id into v_box from public.share_box where save_code = p_code;
  if v_box is null then
    raise exception 'Save code not recognised' using errcode = '28000';
  end if;
  if v_url !~* '^https?://' or length(v_url) > 2000 then
    raise exception 'That is not a web link' using errcode = '22023';
  end if;
  -- Gentle limits so a leaked code can't flood the Inbox.
  if (select count(*) from public.share_items where box = v_box and created_at > now() - interval '1 minute') >= 20
     or (select count(*) from public.share_items where box = v_box) >= 500 then
    raise exception 'Too many links waiting. Open Remember That first.' using errcode = '54000';
  end if;
  insert into public.share_items (box, url, note, cat)
  values (v_box, v_url, nullif(left(btrim(coalesce(p_note, '')), 500), ''), v_cat);
  return case when v_cat is null or lower(v_cat) in ('not sure', 'inbox') then 'Saved to your Inbox'
              else 'Saved to ' || v_cat end;
end;
$$;

-- The app: collect waiting links and clear them -------------------------------
create or replace function public.share_take(p_key text)
returns table (url text, note text, cat text, created_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_box uuid;
begin
  if p_key is null or length(p_key) < 40 then
    raise exception 'Key not recognised' using errcode = '28000';
  end if;
  select b.id into v_box from public.share_box b
  where b.read_hash = encode(sha256(convert_to(p_key, 'UTF8')), 'hex');
  if v_box is null then
    return;
  end if;
  return query
    delete from public.share_items i where i.box = v_box
    returning i.url, i.note, i.cat, i.created_at;
end;
$$;

revoke all on function public.share_open(text) from public;
revoke all on function public.share_reset(text) from public;
revoke all on function public.share_save(text, text, text, text) from public;
revoke all on function public.share_take(text) from public;
grant execute on function public.share_open(text) to anon, authenticated;
grant execute on function public.share_reset(text) to anon, authenticated;
grant execute on function public.share_save(text, text, text, text) to anon, authenticated;
grant execute on function public.share_take(text) to anon, authenticated;


-- ---------------------------------------------------------------------------------------------
-- Sync (added 28 Dec): every device that holds the same private key shares one copy of the saves.
--   * sync_get(key): the saves for that key (or null), with a version number.
--   * sync_put(key, data, version): saves them, only if nobody saved a newer version in between.
--   * The key itself is never stored, only its hash. Nobody can read the table directly.
create table if not exists public.rt_sync (
  read_hash  text primary key,
  data       jsonb not null default '{}'::jsonb,
  rev        bigint not null default 0,
  updated_at timestamptz not null default now()
);
alter table public.rt_sync enable row level security;
revoke all on table public.rt_sync from anon, authenticated, public;

create or replace function public.sync_get(p_key text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare v_hash text; v_row public.rt_sync%rowtype;
begin
  if p_key is null or length(p_key) < 40 or length(p_key) > 200 then
    raise exception 'Key not recognised' using errcode = '28000';
  end if;
  v_hash := encode(sha256(convert_to(p_key, 'UTF8')), 'hex');
  select * into v_row from public.rt_sync where read_hash = v_hash;
  if not found then return null; end if;
  return jsonb_build_object('rev', v_row.rev, 'data', v_row.data);
end;
$$;

create or replace function public.sync_put(p_key text, p_data jsonb, p_rev bigint)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare v_hash text; v_rev bigint;
begin
  if p_key is null or length(p_key) < 40 or length(p_key) > 200 then
    raise exception 'Key not recognised' using errcode = '28000';
  end if;
  if p_data is null or jsonb_typeof(p_data) <> 'object' then
    raise exception 'Nothing to save' using errcode = '22023';
  end if;
  if octet_length(p_data::text) > 25000000 then
    raise exception 'Too big to sync (over 25 MB). Remove some large photos.' using errcode = '54000';
  end if;
  v_hash := encode(sha256(convert_to(p_key, 'UTF8')), 'hex');
  select rev into v_rev from public.rt_sync where read_hash = v_hash for update;
  if not found then
    if (select count(*) from public.rt_sync where updated_at > now() - interval '1 hour') >= 200 then
      raise exception 'Too many new devices. Try again later.' using errcode = '54000';
    end if;
    insert into public.rt_sync (read_hash, data, rev) values (v_hash, p_data, 1)
    on conflict (read_hash) do nothing;
    if not found then return jsonb_build_object('ok', false); end if;
    return jsonb_build_object('ok', true, 'rev', 1);
  end if;
  if v_rev <> coalesce(p_rev, 0) then
    return jsonb_build_object('ok', false, 'rev', v_rev);
  end if;
  update public.rt_sync set data = p_data, rev = v_rev + 1, updated_at = now() where read_hash = v_hash;
  return jsonb_build_object('ok', true, 'rev', v_rev + 1);
end;
$$;

revoke all on function public.sync_get(text) from public;
revoke all on function public.sync_put(text, jsonb, bigint) from public;
grant execute on function public.sync_get(text) to anon, authenticated;
grant execute on function public.sync_put(text, jsonb, bigint) to anon, authenticated;
