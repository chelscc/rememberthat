-- Remember That: Quick save from iPhone.
-- Run once in Supabase > SQL Editor > New query > paste all of this > Run.
-- Safe to run again. Does not touch your saves (user_state) or photos.
--
-- How it works:
--   * save_codes: one private save code per signed-in person. Only you can see yours.
--   * incoming:   links waiting to be moved into your Inbox. Only you can see or clear them.
--   * quick_save(code, url, note): the ONLY thing the iPhone Shortcut can do.
--     It can add one link for whoever owns the code. It can never read anything back.

-- 1) Tables --------------------------------------------------------------
create table if not exists public.save_codes (
  user_id uuid primary key references auth.users(id) on delete cascade,
  code text not null unique check (length(code) >= 24),
  created_at timestamptz not null default now()
);

create table if not exists public.incoming (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  url text not null check (length(url) <= 2000 and url ~* '^https?://'),
  note text check (note is null or length(note) <= 500),
  created_at timestamptz not null default now()
);
create index if not exists incoming_user_idx on public.incoming (user_id, created_at);

alter table public.save_codes enable row level security;
alter table public.incoming enable row level security;

-- 2) Who can touch the tables directly -----------------------------------
-- Nobody who isn't signed in. Signed-in people only reach their own rows (policies below).
revoke all on table public.save_codes from anon, public;
revoke all on table public.incoming from anon, public;
grant select on table public.save_codes to authenticated;         -- see your own code
grant select, delete on table public.incoming to authenticated;   -- move your links into the app

drop policy if exists "Read own save code" on public.save_codes;
create policy "Read own save code" on public.save_codes
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists "Read own incoming" on public.incoming;
drop policy if exists "Clear own incoming" on public.incoming;
create policy "Read own incoming" on public.incoming
  for select to authenticated using (auth.uid() = user_id);
create policy "Clear own incoming" on public.incoming
  for delete to authenticated using (auth.uid() = user_id);
-- (No insert or update policies: new links only arrive through quick_save below.)

-- 3) The Shortcut's one job: add a link ----------------------------------
create or replace function public.quick_save(p_code text, p_url text, p_note text default null)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid;
  -- Accepts a bare link, or shared text with a link inside it.
  v_url  text := coalesce(substring(coalesce(p_url, '') from '(?i)https?://[^\s<>"]+'), '');
begin
  if p_code is null or length(p_code) < 24 then
    raise exception 'Save code not recognised' using errcode = '28000';
  end if;
  select user_id into v_user from public.save_codes where code = p_code;
  if v_user is null then
    raise exception 'Save code not recognised' using errcode = '28000';
  end if;
  if v_url !~* '^https?://' or length(v_url) > 2000 then
    raise exception 'That is not a web link' using errcode = '22023';
  end if;
  -- Gentle limits so a leaked code can't flood your Inbox.
  if (select count(*) from public.incoming where user_id = v_user and created_at > now() - interval '1 minute') >= 20
     or (select count(*) from public.incoming where user_id = v_user) >= 500 then
    raise exception 'Too many links waiting. Open Remember That first.' using errcode = '54000';
  end if;
  insert into public.incoming (user_id, url, note)
  values (v_user, v_url, nullif(left(btrim(coalesce(p_note, '')), 500), ''));
  return 'Saved to Inbox ✓';
end;
$$;

revoke all on function public.quick_save(text, text, text) from public;
grant execute on function public.quick_save(text, text, text) to anon, authenticated;

-- 4) Make or reset your save code (signed-in only) -----------------------
create or replace function public.reset_save_code()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_code text := 'rt_' || replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
begin
  if v_user is null then
    raise exception 'Sign in first' using errcode = '28000';
  end if;
  insert into public.save_codes (user_id, code) values (v_user, v_code)
  on conflict (user_id) do update set code = excluded.code, created_at = now();
  return v_code;
end;
$$;

revoke all on function public.reset_save_code() from public, anon;
grant execute on function public.reset_save_code() to authenticated;
