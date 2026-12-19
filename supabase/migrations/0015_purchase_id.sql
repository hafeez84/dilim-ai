-- 0015_purchase_id: the id the store knows a user by is a secret of the user (D107, r2 finding 9).
-- User ids are visible to other users (posts, group members); with them as RevenueCat's app user
-- id, anyone could log in the purchases SDK as another user and write that user's subscription.
-- RevenueCat itself says an App User ID should be non-guessable, a v4 UUID. The webhook maps this id
-- back to the user; the user reads their own only.

create table public.purchase_ids (
  user_id uuid primary key references auth.users on delete cascade,
  purchase_id uuid not null unique default gen_random_uuid()
);

alter table public.purchase_ids enable row level security;

create policy "purchase_ids: read own" on public.purchase_ids
  for select to authenticated using (user_id = (select auth.uid()));
-- no insert, update or delete policy: server only

insert into public.purchase_ids (user_id) select id from auth.users;

create function public.give_purchase_id() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.purchase_ids (user_id) values (new.id);
  return new;
end $$;
revoke all on function public.give_purchase_id() from public, anon, authenticated;

create trigger give_purchase_id after insert on auth.users
  for each row execute function public.give_purchase_id();
