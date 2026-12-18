-- 0010_community: groups (user story 12): groups, group_members, blocks, posts, comments,
-- post_likes and reports, the public groups of board 67, joining a private group through its
-- invite link (join_group), the views the screens read (group_list, group_feed, post_comments,
-- blocked_users, public_profiles), and reports and blocks in the export. Conventions as in
-- 0001_core.
--
-- Who sees what. A public group is seen by every signed-in user, a private group by its members
-- and its owner. Inside a group a member sees the posts, comments and likes of the group's
-- current members: what someone wrote is out of view while they are not a member (it is not
-- deleted, and it is back when they rejoin). A block hides both ways (board 97): the blocker no
-- longer sees the blocked person's posts and comments, nor the blocked person the blocker's;
-- likes are counts, not content, and stay. A session inserts only the columns it chooses (never
-- id or created_at, so a post cannot be dated ahead to stay on top of a feed) and edits nothing
-- afterwards: no board draws an edit.
--
-- Where row-level security cannot answer, small security-definer functions read across users,
-- each only about what the caller may see: in_group and blocked_between for the policies (a
-- policy on group_members reading group_members would recurse, and a blocked person may not read
-- the blocker's row), member_count for board 67's counts of groups the caller has not joined,
-- group_profile for the three fields of another user's profile (data-model.md, public_profiles),
-- and join_group.

-- groups ---------------------------------------------------------------------------------------
-- A topic group or a private group of friends (boards 67 and 69). The public groups have no
-- owner and no invite token; they are this migration's rows (spec: a small fixed set run by the
-- owner's team). A user creates private groups only, at most 10, as their owner; the invite token
-- comes from the default, 122 random bits of gen_random_uuid (the strong random source) as 32 hex
-- characters, and is read by the group's members, so any of them can share the link. The owner
-- renames and deletes the group; nobody else changes it. When the owner's account is deleted the
-- group stays for its members without an owner, and nobody can rename or delete it any more.
-- ponytail: no way to renew a token (no board draws one); add a function that sets it back to its
-- default for the owner when a board does.

create table public.groups (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text not null check (char_length(name) between 1 and 40),
  description text check (char_length(description) between 1 and 100), -- null: none (board 69)
  is_private boolean not null default true,
  owner_id uuid references auth.users on delete set null,
  invite_token text unique default replace(gen_random_uuid()::text, '-', '')
    check (invite_token ~ '^[0-9a-f]{32}$'),
  constraint groups_public_no_owner check (is_private or owner_id is null),
  constraint groups_private_invite check (is_private = (invite_token is not null))
);

create index groups_owner on public.groups (owner_id);

-- group_members --------------------------------------------------------------------------------
-- One row per member. A user joins a public group by inserting their own row ("Katıl"), a
-- private group through join_group, and leaves by deleting their own row; nobody adds or removes
-- someone else. The owner of a private group is its first member (trigger below).

create table public.group_members (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  group_id uuid not null references public.groups on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  unique (group_id, user_id)
);

create index group_members_user on public.group_members (user_id);

-- Whether the caller and p_user (by default the caller) are both members of p_group: about
-- others it answers only inside the caller's own groups.
create function public.in_group(p_group uuid, p_user uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.group_members mine
    join public.group_members theirs on theirs.group_id = mine.group_id
    where mine.group_id = p_group and mine.user_id = (select auth.uid())
      and theirs.user_id = p_user
  )
$$;

revoke execute on function public.in_group from public, anon;
grant execute on function public.in_group to authenticated, service_role;

alter table public.groups enable row level security;
create policy "groups: read public, own and joined" on public.groups
  for select to authenticated
  using (not is_private or owner_id = (select auth.uid()) or public.in_group(id));
create policy "groups: create private" on public.groups
  for insert to authenticated
  with check (is_private and owner_id = (select auth.uid()));
create policy "groups: owner renames" on public.groups
  for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "groups: owner deletes" on public.groups
  for delete to authenticated using (owner_id = (select auth.uid()));
revoke insert, update on public.groups from anon, authenticated;
grant insert (name, description, owner_id) on public.groups to authenticated;
grant update (name, description) on public.groups to authenticated;

alter table public.group_members enable row level security;
create policy "group_members: read within own groups" on public.group_members
  for select to authenticated using (public.in_group(group_id));
create policy "group_members: join a public group, or own" on public.group_members
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.groups g
      where g.id = group_members.group_id
        and (not g.is_private or g.owner_id = (select auth.uid()))
    )
  );
create policy "group_members: leave" on public.group_members
  for delete to authenticated using (user_id = (select auth.uid()));
revoke insert, update on public.group_members from anon, authenticated;
grant insert (group_id, user_id) on public.group_members to authenticated;

-- At most 10 groups per owner. A trigger, not the insert policy: a policy on groups that reads
-- groups would recurse.
create function public.groups_owner_limit() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select count(*) from public.groups where owner_id = new.owner_id) >= 10 then
    raise exception 'groups: at most 10 per owner' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger groups_owner_limit before insert on public.groups
  for each row when (new.owner_id is not null) execute function public.groups_owner_limit();

create function public.groups_owner_member() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  insert into public.group_members (group_id, user_id) values (new.id, new.owner_id);
  return null;
end;
$$;

create trigger groups_owner_member after insert on public.groups
  for each row when (new.owner_id is not null) execute function public.groups_owner_member();

-- blocks ---------------------------------------------------------------------------------------
-- A user blocks someone they share a group with (from a post or comment, boards 95 and 97) and
-- removes the block from board 98. The blocked person never reads the row.

create table public.blocks (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  blocker_id uuid not null references auth.users on delete cascade,
  blocked_id uuid not null references auth.users on delete cascade,
  unique (blocker_id, blocked_id),
  constraint blocks_someone_else check (blocker_id <> blocked_id)
);

create index blocks_blocked on public.blocks (blocked_id);

alter table public.blocks enable row level security;
create policy "blocks: own rows" on public.blocks
  for all to authenticated
  using (blocker_id = (select auth.uid()))
  with check (
    blocker_id = (select auth.uid())
    -- members of the caller's groups, through group_members' own policy
    and blocked_id in (select user_id from public.group_members)
  );
revoke insert, update on public.blocks from anon, authenticated;
grant insert (blocker_id, blocked_id) on public.blocks to authenticated;

-- Whether the caller blocked p_user or p_user blocked the caller.
create function public.blocked_between(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.blocks
    where (blocker_id = (select auth.uid()) and blocked_id = p_user)
      or (blocker_id = p_user and blocked_id = (select auth.uid()))
  )
$$;

revoke execute on function public.blocked_between from public, anon;
grant execute on function public.blocked_between to authenticated, service_role;

-- posts ----------------------------------------------------------------------------------------
-- A member's post in a group's feed (board 68).

create table public.posts (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  group_id uuid not null references public.groups on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  body text not null check (char_length(body) between 1 and 500)
);

create index posts_feed on public.posts (group_id, created_at desc);

alter table public.posts enable row level security;
create policy "posts: read members' in own groups, unless blocked" on public.posts
  for select to authenticated
  using (public.in_group(group_id, user_id) and not public.blocked_between(user_id));
create policy "posts: write own in own groups" on public.posts
  for insert to authenticated
  with check (user_id = (select auth.uid()) and public.in_group(group_id));
create policy "posts: delete own" on public.posts
  for delete to authenticated using (user_id = (select auth.uid()));
revoke insert, update on public.posts from anon, authenticated;
grant insert (group_id, user_id, body) on public.posts to authenticated;

-- comments -------------------------------------------------------------------------------------
-- A member's comment on a post (board 82): read like posts, on a post the caller reads.

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  post_id uuid not null references public.posts on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  body text not null check (char_length(body) between 1 and 300)
);

create index comments_post on public.comments (post_id, created_at);

alter table public.comments enable row level security;
create policy "comments: read members' on readable posts, unless blocked" on public.comments
  for select to authenticated
  using (
    exists (
      select 1 from public.posts p
      where p.id = comments.post_id and public.in_group(p.group_id, comments.user_id)
    )
    and not public.blocked_between(user_id)
  );
create policy "comments: write own on readable posts" on public.comments
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.posts p where p.id = comments.post_id)
  );
create policy "comments: delete own" on public.comments
  for delete to authenticated using (user_id = (select auth.uid()));
revoke insert, update on public.comments from anon, authenticated;
grant insert (post_id, user_id, body) on public.comments to authenticated;

-- post_likes -----------------------------------------------------------------------------------

create table public.post_likes (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  post_id uuid not null references public.posts on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  unique (post_id, user_id)
);

alter table public.post_likes enable row level security;
create policy "post_likes: read members' on readable posts" on public.post_likes
  for select to authenticated
  using (
    exists (
      select 1 from public.posts p
      where p.id = post_likes.post_id and public.in_group(p.group_id, post_likes.user_id)
    )
  );
create policy "post_likes: like readable posts" on public.post_likes
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.posts p where p.id = post_likes.post_id)
  );
create policy "post_likes: take back own" on public.post_likes
  for delete to authenticated using (user_id = (select auth.uid()));
revoke insert, update on public.post_likes from anon, authenticated;
grant insert (post_id, user_id) on public.post_likes to authenticated;

-- reports --------------------------------------------------------------------------------------
-- A report of a post or a comment the reporter reads, with one of board 96's reasons:
-- harmful_advice "Yanlış ya da zararlı sağlık önerisi", harassment "Hakaret ya da taciz", spam
-- "Reklam ya da spam", inappropriate "Uygunsuz içerik", other "Başka bir neden". Once per reporter
-- and post or comment while it exists. Inserted only: no session reads a report back, its own
-- included; the owner's team reads them with the service role (research.md, community moderation).
-- A report outlives the content it is about: a before insert trigger, with the caller's rights,
-- requires exactly one target at insert and copies the kind, the author and the text at report
-- time. Afterwards the table check only forbids both targets: deleting the post or comment nulls
-- its id and the report keeps the copy. Deleting the reported author's account deletes the reports
-- about their content, as deleting the reporter's account does today.
-- ponytail: no history of edits to the reported text (no board draws one); the copy is the text
-- at report time.

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  reporter_id uuid not null references auth.users on delete cascade,
  post_id uuid references public.posts on delete set null,
  comment_id uuid references public.comments on delete set null,
  reason text not null
    check (reason in ('harmful_advice', 'harassment', 'spam', 'inappropriate', 'other')),
  kind text not null check (kind in ('post', 'comment')),
  author_id uuid not null references auth.users on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  constraint reports_one_target check (num_nonnulls(post_id, comment_id) <= 1)
);

create index reports_post on public.reports (post_id);
create index reports_comment on public.reports (comment_id);
create index reports_author on public.reports (author_id);
-- Null targets are not targets: two reports whose posts or comments are gone do not collide.
create unique index reports_once_post on public.reports (reporter_id, post_id)
  where post_id is not null;
create unique index reports_once_comment on public.reports (reporter_id, comment_id)
  where comment_id is not null;

-- The three copied columns belong to the database, not to the session (which has no grant for
-- them). The trigger keeps the caller's rights: a post or comment the reporter cannot read looks
-- absent and is refused with insufficient_privilege (42501). It also raises check_violation
-- (23514) for both or neither target before the copied columns could be null.
create function public.reports_copy_target() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if num_nonnulls(new.post_id, new.comment_id) <> 1 then
    raise exception 'reports: a post or a comment, not both or neither'
      using errcode = 'check_violation';
  end if;
  if new.post_id is not null then
    select p.user_id, p.body into new.author_id, new.body
    from public.posts p where p.id = new.post_id;
    if not found then
      raise exception 'reports: post not readable' using errcode = 'insufficient_privilege';
    end if;
    new.kind := 'post';
  else
    select c.user_id, c.body into new.author_id, new.body
    from public.comments c where c.id = new.comment_id;
    if not found then
      raise exception 'reports: comment not readable' using errcode = 'insufficient_privilege';
    end if;
    new.kind := 'comment';
  end if;
  return new;
end;
$$;

create trigger reports_copy_target before insert on public.reports
  for each row execute function public.reports_copy_target();

alter table public.reports enable row level security;
create policy "reports: report what one reads" on public.reports
  for insert to authenticated
  with check (
    reporter_id = (select auth.uid())
    and (post_id is null or post_id in (select id from public.posts))
    and (comment_id is null or comment_id in (select id from public.comments))
  );
revoke select, insert, update, delete on public.reports from anon, authenticated;
grant insert (reporter_id, post_id, comment_id, reason) on public.reports to authenticated;

-- join_group -----------------------------------------------------------------------------------
-- Joining a private group through its invite link (scenario 3): the caller becomes a member of
-- the group whose token is p_token, once; a second call changes nothing. Returns the group's id,
-- or null for a token that matches no group (nothing is written and nothing is told).

create function public.join_group(p_token text)
returns uuid
language sql
security definer
set search_path = ''
as $$
  with target as (
    select id from public.groups
    where invite_token = p_token and (select auth.uid()) is not null
  ),
  joined as (
    insert into public.group_members (group_id, user_id)
    select id, (select auth.uid()) from target
    on conflict (group_id, user_id) do nothing
  )
  select id from target
$$;

revoke execute on function public.join_group from public, anon;
grant execute on function public.join_group to authenticated;

-- member_count ---------------------------------------------------------------------------------
-- The number of members of a group the caller sees (board 67), also of a public group the caller
-- has not joined, whose member rows the caller does not read; 0 for any other group.

create function public.member_count(p_group uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer from public.group_members m
  where m.group_id = p_group and exists (
    select 1 from public.groups g
    where g.id = p_group
      and (not g.is_private or g.owner_id = (select auth.uid()) or public.in_group(g.id))
  )
$$;

revoke execute on function public.member_count from public, anon;
grant execute on function public.member_count to authenticated, service_role;

-- group_profile --------------------------------------------------------------------------------
-- What the caller may see of p_user's profile in groups (data-model.md, public_profiles): for the
-- caller and for someone who shares a group with the caller, the display name (null when the user
-- gave none, D17), the streak (streak() of 0005, run with this function's rights) and the weight
-- lost, which is null while that person's hide_weight_in_groups is on (the default); for someone
-- the caller blocked and no longer shares a group with, the name only, for board 98; nothing for
-- anyone else. Weight lost is the first plan's start weight, where the badges view counts from,
-- minus the latest weigh-in: negative after a gain.
-- ponytail: the views below call it once per row, which also computes the streak where only the
-- name is shown (O(days logged) per row); a name-only function if feeds get long.

create function public.group_profile(p_user uuid)
returns table (display_name text, streak integer, lost_kg numeric)
language sql
stable
security definer
set search_path = ''
as $$
  select p.display_name,
    case when s.shared then public.streak(null, p.id) end,
    case when s.shared and not p.hide_weight_in_groups then
      (
        select f.start_weight_kg from public.plans f
        where f.user_id = p.id
        order by f.start_date, f.created_at
        limit 1
      ) - (
        select w.weight_kg from public.weigh_ins w
        where w.user_id = p.id
        order by w.local_date desc
        limit 1
      )
    end
  from public.profiles p
  cross join lateral (
    select p.id = (select auth.uid()) or exists (
      select 1 from public.group_members mine
      join public.group_members theirs on theirs.group_id = mine.group_id
      where mine.user_id = (select auth.uid()) and theirs.user_id = p.id
    ) as shared
  ) s
  where p.id = p_user
    and (s.shared or exists (
      select 1 from public.blocks b
      where b.blocker_id = (select auth.uid()) and b.blocked_id = p.id
    ))
$$;

revoke execute on function public.group_profile from public, anon;
grant execute on function public.group_profile to authenticated, service_role;

-- Views ----------------------------------------------------------------------------------------
-- What the screens read, with the caller's rights, so every rule above applies to them too.

-- public_profiles: the profiles of the members of the caller's groups (data-model.md).
create view public.public_profiles with (security_invoker = true) as
select m.user_id, p.display_name, p.streak, p.lost_kg
from (select distinct user_id from public.group_members) m
cross join lateral public.group_profile(m.user_id) p;

revoke all on public.public_profiles from anon;

-- group_list: board 67, the groups the caller sees with their member counts and whether the caller
-- is a member; the invite token of a private group for its members.
create view public.group_list with (security_invoker = true) as
select g.id, g.created_at, g.name, g.description, g.is_private, g.owner_id, g.invite_token,
  public.member_count(g.id) as member_count,
  public.in_group(g.id) as is_member
from public.groups g;

revoke all on public.group_list from anon;

-- group_feed: board 68, the posts the caller reads with the author's name, the likes, whether the
-- caller liked the post, and the comments the caller reads.
create view public.group_feed with (security_invoker = true) as
select p.id, p.group_id, p.user_id, a.display_name as author_name, p.body, p.created_at,
  (select count(*)::integer from public.post_likes l where l.post_id = p.id) as like_count,
  exists (
    select 1 from public.post_likes l where l.post_id = p.id and l.user_id = (select auth.uid())
  ) as liked,
  (select count(*)::integer from public.comments c where c.post_id = p.id) as comment_count
from public.posts p
left join lateral public.group_profile(p.user_id) a on true;

revoke all on public.group_feed from anon;

-- post_comments: board 82, the comments the caller reads with the author's name.
create view public.post_comments with (security_invoker = true) as
select c.id, c.post_id, c.user_id, a.display_name as author_name, c.body, c.created_at
from public.comments c
left join lateral public.group_profile(c.user_id) a on true;

revoke all on public.post_comments from anon;

-- blocked_users: board 98, the caller's blocks with the blocked person's name.
create view public.blocked_users with (security_invoker = true) as
select b.blocked_id as user_id, a.display_name, b.created_at
from public.blocks b
left join lateral public.group_profile(b.blocked_id) a on true;

revoke all on public.blocked_users from anon;

-- export_user ----------------------------------------------------------------------------------
-- As in 0008_privacy, with the owner columns of reports (reporter_id) and blocks (blocker_id), so
-- a user's reports and blocks are in their export like every other row of theirs. groups comes in
-- by owner_id (the private groups the user owns) and the other community tables by user_id. Not
-- in it: reports about the user's content and blocks of the user, which are other people's rows.
-- In a report's row the copied author id and text are left out too: they are another person's
-- words, kept for the moderators and not part of the reporter's data.

create or replace function public.export_user(p_user_id uuid)
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
  v_table record;
  v_rows jsonb;
  v_export jsonb := '{}'::jsonb;
begin
  for v_table in
    select 'profiles' as name, 'id' as owner
    union all
    select c.table_name, c.column_name
    from information_schema.columns c
    join information_schema.tables t
      on t.table_schema = c.table_schema and t.table_name = c.table_name
    where c.table_schema = 'public' and t.table_type = 'BASE TABLE'
      and c.column_name in ('user_id', 'owner_id', 'reporter_id', 'blocker_id')
    order by 1
  loop
    execute format(
      'select coalesce(jsonb_agg(%s), ''[]'') from public.%I r where r.%I = $1',
      case when v_table.name = 'reports'
        then 'to_jsonb(r) - ''author_id'' - ''body'''
        else 'to_jsonb(r)' end,
      v_table.name, v_table.owner
    ) into v_rows using p_user_id;
    v_export := v_export || jsonb_build_object(v_table.name, v_rows);
  end loop;
  return v_export;
end;
$$;

-- The public groups of board 67 ----------------------------------------------------------------
-- In the board's order, which created_at keeps.

insert into public.groups (created_at, name, description, is_private, invite_token) values
  ('2026-12-18 00:00:01+00', 'Yeni başlayanlar', 'ilk haftalar, ilk sorular', false, null),
  ('2026-12-18 00:00:02+00', 'Hafif Türk mutfağı', 'ev yemekleri, hafif tarifler', false, null),
  ('2026-12-18 00:00:03+00', 'Ramazan''da dengeli beslenme', 'iftar ve sahur fikirleri', false,
    null),
  ('2026-12-18 00:00:04+00', 'Haftada yarım kilo', 'dengeli plan yapanlar', false, null);
