// The groups screens (story 12) against the database (build-state/s12-shapes.md,
// 0010_community.sql): thin wrappers over the Supabase client, row-level security and the views.
// No caching, no hooks, no retries. groupsView.ts holds the pure, tested parts.
import * as SecureStore from 'expo-secure-store';

import type { ReportReason } from './groupsView';
import { supabase } from './supabase';

/** A row of the view `group_list` (board 67): a visible group with its count and membership. */
export type GroupRow = {
  id: string;
  created_at: string;
  name: string;
  description: string | null;
  is_private: boolean;
  owner_id: string | null;
  invite_token: string | null;
  member_count: number;
  is_member: boolean;
};

/** A row of the view `group_feed` (board 68). `author_name` is null when the author gave none. */
export type PostRow = {
  id: string;
  group_id: string;
  user_id: string;
  author_name: string | null;
  body: string;
  created_at: string;
  like_count: number;
  liked: boolean;
  comment_count: number;
};

/** A row of the view `post_comments` (board 82). */
export type CommentRow = {
  id: string;
  post_id: string;
  user_id: string;
  author_name: string | null;
  body: string;
  created_at: string;
};

/** A row of the view `blocked_users` (board 98). */
export type BlockedUserRow = {
  user_id: string;
  display_name: string | null;
  created_at: string;
};

/** What a report is about: one post or one comment (reports.reports_one_target). */
export type ReportTarget = { postId: string } | { commentId: string };

const GROUP_COLUMNS = 'id, created_at, name, description, is_private, owner_id, invite_token, member_count, is_member';
const FEED_COLUMNS = 'id, group_id, user_id, author_name, body, created_at, like_count, liked, comment_count';
const COMMENT_COLUMNS = 'id, post_id, user_id, author_name, body, created_at';
const BLOCKED_COLUMNS = 'user_id, display_name, created_at';

/** The signed-in user, as menu.ts and logging.ts read the session outside React. */
async function currentUserId(): Promise<string> {
  const { data } = await supabase.auth.getSession();
  const userId = data.session?.user.id;
  if (!userId) throw new Error('no session');
  return userId;
}

/** A description as groups stores it: null when empty (board 69). */
const descriptionOf = (description: string | null): string | null => {
  const text = description?.trim() ?? '';
  return text === '' ? null : text;
};

/** Board 67: every group the caller sees, in the order they were made. */
export async function loadGroups(): Promise<GroupRow[]> {
  const { data, error } = await supabase.from('group_list').select(GROUP_COLUMNS).order('created_at').overrideTypes<GroupRow[], { merge: false }>();
  if (error) throw error;
  return data;
}

/** Joins a public group by inserting the caller's own membership (board 67, "Katıl"). */
export async function joinGroup(groupId: string): Promise<void> {
  const userId = await currentUserId();
  const { error } = await supabase.from('group_members').insert({ group_id: groupId, user_id: userId });
  if (error && error.code !== '23505') throw error; // already a member: joined
}

/** Leaves a group: deletes the caller's own membership. */
export async function leaveGroup(groupId: string): Promise<void> {
  const userId = await currentUserId();
  const { error } = await supabase.from('group_members').delete().eq('group_id', groupId).eq('user_id', userId);
  if (error) throw error;
}

/** Joins a private group through its invite token (`join_group`); the group's id, or null for a
 * token that matches no group. A repeat is harmless. */
export async function joinByToken(token: string): Promise<string | null> {
  const { data, error } = await supabase.rpc('join_group', { p_token: token });
  if (error) throw error;
  return typeof data === 'string' ? data : null;
}

/** The id of a group inserted whose row could not be read back; a retry reads it again and does
 * not insert a second group. One create runs at a time (the screen's button is busy). */
let insertedId: string | null = null;

const PENDING_TOKEN = 'dilim.pendingGroupToken';

/** Keeps an invite token until the plan is saved (a link opened signed out or mid sign-up). The
 * token is not a secret worth the secure store's care, but the store is already the app's
 * key-value place; it survives the app being closed. */
export const keepToken = (token: string) => SecureStore.setItemAsync(PENDING_TOKEN, token);

/** The kept token, once: null when there is none. */
export async function takeToken(): Promise<string | null> {
  const token = await SecureStore.getItemAsync(PENDING_TOKEN);
  if (token !== null) await SecureStore.deleteItemAsync(PENDING_TOKEN);
  return token;
}

/** Creates a private group owned by the caller and returns its row from `group_list` (with the
 * invite token). The owner is the first member by trigger. If the read after the insert fails,
 * the next call reads the same group instead of inserting again. */
export async function createGroup(name: string, description: string | null): Promise<GroupRow> {
  if (insertedId === null) {
    const userId = await currentUserId();
    const inserted = await supabase
      .from('groups')
      .insert({ name: name.trim(), description: descriptionOf(description), owner_id: userId })
      .select('id')
      .single()
      .overrideTypes<{ id: string }, { merge: false }>();
    if (inserted.error) throw inserted.error;
    insertedId = inserted.data.id;
  }
  const group = await supabase
    .from('group_list')
    .select(GROUP_COLUMNS)
    .eq('id', insertedId)
    .single()
    .overrideTypes<GroupRow, { merge: false }>();
  if (group.error) throw group.error;
  insertedId = null;
  return group.data;
}

/** Renames a group and changes its description; only its owner may (RLS). */
export async function renameGroup(id: string, name: string, description: string | null): Promise<void> {
  const { error } = await supabase.from('groups').update({ name: name.trim(), description: descriptionOf(description) }).eq('id', id);
  if (error) throw error;
}

/** Deletes a group; only its owner may (RLS), and its posts, comments and memberships go with it. */
export async function deleteGroup(id: string): Promise<void> {
  const { error } = await supabase.from('groups').delete().eq('id', id);
  if (error) throw error;
}

/** Board 68: the posts of a group the caller reads, newest first. */
export async function loadFeed(groupId: string): Promise<PostRow[]> {
  const { data, error } = await supabase
    .from('group_feed')
    .select(FEED_COLUMNS)
    .eq('group_id', groupId)
    .order('created_at', { ascending: false })
    .overrideTypes<PostRow[], { merge: false }>();
  if (error) throw error;
  return data;
}

/** Posts in a group the caller is a member of ("Gruba yaz", board 68). */
export async function sendPost(groupId: string, body: string): Promise<void> {
  const userId = await currentUserId();
  const { error } = await supabase.from('posts').insert({ group_id: groupId, user_id: userId, body });
  if (error) throw error;
}

/** Deletes the caller's own post. */
export async function deletePost(id: string): Promise<void> {
  const userId = await currentUserId();
  const { error } = await supabase.from('posts').delete().eq('id', id).eq('user_id', userId);
  if (error) throw error;
}

/** Likes a post (one like per user). */
export async function likePost(id: string): Promise<void> {
  const userId = await currentUserId();
  const { error } = await supabase.from('post_likes').insert({ post_id: id, user_id: userId });
  if (error) throw error;
}

/** Takes back the caller's like. */
export async function unlikePost(id: string): Promise<void> {
  const userId = await currentUserId();
  const { error } = await supabase.from('post_likes').delete().eq('post_id', id).eq('user_id', userId);
  if (error) throw error;
}

/** Board 82: the comments on a post the caller reads, oldest first. */
export async function loadComments(postId: string): Promise<CommentRow[]> {
  const { data, error } = await supabase
    .from('post_comments')
    .select(COMMENT_COLUMNS)
    .eq('post_id', postId)
    .order('created_at')
    .overrideTypes<CommentRow[], { merge: false }>();
  if (error) throw error;
  return data;
}

/** Comments on a post the caller reads. */
export async function sendComment(postId: string, body: string): Promise<void> {
  const userId = await currentUserId();
  const { error } = await supabase.from('comments').insert({ post_id: postId, user_id: userId, body });
  if (error) throw error;
}

/** Deletes the caller's own comment. */
export async function deleteComment(id: string): Promise<void> {
  const userId = await currentUserId();
  const { error } = await supabase.from('comments').delete().eq('id', id).eq('user_id', userId);
  if (error) throw error;
}

/** Board 96: reports a post or a comment. Inserted without selecting back; a second report of the
 * same thing by the same user (23505) counts as sent. */
export async function report(target: ReportTarget, reason: ReportReason): Promise<void> {
  const userId = await currentUserId();
  const { error } = await supabase.from('reports').insert({
    reporter_id: userId,
    post_id: 'postId' in target ? target.postId : null,
    comment_id: 'commentId' in target ? target.commentId : null,
    reason,
  });
  if (error && error.code !== '23505') throw error;
}

/** Blocks someone the caller shares a group with (boards 95 and 97). */
export async function blockUser(userId: string): Promise<void> {
  const me = await currentUserId();
  const { error } = await supabase.from('blocks').insert({ blocker_id: me, blocked_id: userId });
  if (error) throw error;
}

/** Removes a block (board 98). */
export async function unblockUser(userId: string): Promise<void> {
  const me = await currentUserId();
  const { error } = await supabase.from('blocks').delete().eq('blocker_id', me).eq('blocked_id', userId);
  if (error) throw error;
}

/** Board 98: the people the caller blocked, newest first. */
export async function loadBlocked(): Promise<BlockedUserRow[]> {
  const { data, error } = await supabase
    .from('blocked_users')
    .select(BLOCKED_COLUMNS)
    .order('created_at', { ascending: false })
    .overrideTypes<BlockedUserRow[], { merge: false }>();
  if (error) throw error;
  return data;
}

/** Board 69's "Kilomu grupta gösterme": profiles.hide_weight_in_groups, which the user's own
 * session may update (0001_core.sql grants the column and the own-row policy). */
export async function setHideWeight(hide: boolean): Promise<void> {
  const userId = await currentUserId();
  const { error } = await supabase.from('profiles').update({ hide_weight_in_groups: hide }).eq('id', userId);
  if (error) throw error;
}
