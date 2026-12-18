# Story 12: what the database gives the app (groups)

Written by the architect from the database builder's "migration final" message (18 December
2026). `0010_community.sql`; a session inserts only the columns listed; no update on any table
except `groups`.

## Tables

- `groups` (`id`, `created_at`, `name` 1 to 40, `description` null or 1 to 100, `is_private`
  default true, `owner_id` null for the four public groups, `invite_token` 32 hex characters, null
  on public groups). Insert `(name, description, owner_id = self)`: private only, at most 10 per
  owner. The owner may update `name` and `description` and delete. Members and the owner read the
  token; it is not renewed (no board draws that).
- `group_members` (`group_id`, `user_id`, unique pair). Insert the own row into a public group;
  private groups only through `join_group`. Delete the own row to leave. The owner is the first
  member, by trigger.
- `posts` (`group_id`, `user_id`, `body` 1 to 500): insert when a member; delete own.
- `comments` (`post_id`, `user_id`, `body` 1 to 300): insert on a post the user can read; delete own.
- `post_likes` (`post_id`, `user_id`, unique pair): insert; delete own.
- `reports` (`reporter_id`, `post_id` or `comment_id` (exactly one), `reason` one of
  `harmful_advice`, `harassment`, `spam`, `inappropriate`, `other`: board 96 in that order):
  insert only, never readable; a second report of the same thing by the same user fails with
  23505 (show it as sent). Insert without `.select()`.
- `blocks` (`blocker_id`, `blocked_id`, unique pair): insert for someone who shares a group;
  delete own to unblock.

## Views (they run with the caller's rights)

- `group_list`: `id`, `created_at`, `name`, `description`, `is_private`, `owner_id`,
  `invite_token`, `member_count`, `is_member` (board 67; order by `created_at`).
- `group_feed`: `id`, `group_id`, `user_id`, `author_name`, `body`, `created_at`, `like_count`,
  `liked`, `comment_count` (board 68; filter `group_id`, order `created_at` descending).
- `post_comments`: `id`, `post_id`, `user_id`, `author_name`, `body`, `created_at` (board 82).
- `blocked_users`: `user_id`, `display_name`, `created_at` (board 98).
- `public_profiles`: `user_id`, `display_name` (may be null), `streak`, `lost_kg` (null unless the
  member's `hide_weight_in_groups` is false; the first plan's start weight minus the latest
  weigh-in), for members of a shared group.

## Functions

`join_group(p_token)` → the group's id, or null for a wrong token (joins once; a repeat is
harmless). Also callable: `member_count(p_group)`, `in_group(p_group, p_user?)`,
`blocked_between(p_user)`, `group_profile(p_user)`.

## Rules

A member sees the posts, comments and likes of current members only (someone who leaves takes
their content out of view; it returns if they rejoin). A block hides both ways (board 97); likes
still count. Deleting an account leaves a private group it owned to its members, without an owner.
Posts are text only: board 68 draws a photo inside a post, which the data model does not have.
