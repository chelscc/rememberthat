-- Remember That: private storage for each person's saves.
-- Paste all of this into Supabase > SQL Editor > New query, then tap Run.

create table if not exists public.user_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  state jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.user_state enable row level security;

-- Access: only signed-in users can use this table (RLS above still limits them to their own row).
-- Needed because "Grant API access to new tables automatically" is turned off.
revoke all on table public.user_state from anon, public;
grant usage on schema public to authenticated;
grant select, insert, update on table public.user_state to authenticated;

drop policy if exists "Read own saves" on public.user_state;
drop policy if exists "Add own saves" on public.user_state;
drop policy if exists "Update own saves" on public.user_state;
create policy "Read own saves" on public.user_state for select to authenticated using (auth.uid() = user_id);
create policy "Add own saves" on public.user_state for insert to authenticated with check (auth.uid() = user_id);
create policy "Update own saves" on public.user_state for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Private photo storage: each person can only reach their own folder.
-- (Supabase already grants storage access to signed-in users; the policies below limit each person to their own folder.)
insert into storage.buckets (id, name, public) values ('images', 'images', false)
on conflict (id) do nothing;

drop policy if exists "Read own photos" on storage.objects;
drop policy if exists "Add own photos" on storage.objects;
drop policy if exists "Update own photos" on storage.objects;
drop policy if exists "Delete own photos" on storage.objects;
create policy "Read own photos" on storage.objects for select to authenticated using (bucket_id = 'images' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Add own photos" on storage.objects for insert to authenticated with check (bucket_id = 'images' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Update own photos" on storage.objects for update to authenticated using (bucket_id = 'images' and (storage.foldername(name))[1] = auth.uid()::text) with check (bucket_id = 'images' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Delete own photos" on storage.objects for delete to authenticated using (bucket_id = 'images' and (storage.foldername(name))[1] = auth.uid()::text);
