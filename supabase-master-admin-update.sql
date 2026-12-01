drop policy if exists "Master can read all user profiles" on public.user_profiles;
drop policy if exists "Master can insert user profiles" on public.user_profiles;
drop policy if exists "Master can update user profiles" on public.user_profiles;

create policy "Master can read all user profiles"
on public.user_profiles for select
using (public.is_master_account());

create policy "Master can insert user profiles"
on public.user_profiles for insert
with check (public.is_master_account());

create policy "Master can update user profiles"
on public.user_profiles for update
using (public.is_master_account())
with check (public.is_master_account());

drop policy if exists "Master can read all app states" on public.user_app_state;
drop policy if exists "Master can update all app states" on public.user_app_state;
drop policy if exists "Master can delete all app states" on public.user_app_state;

create policy "Master can read all app states"
on public.user_app_state for select
using (public.is_master_account());

create policy "Master can update all app states"
on public.user_app_state for update
using (public.is_master_account())
with check (public.is_master_account());

create policy "Master can delete all app states"
on public.user_app_state for delete
using (public.is_master_account());
