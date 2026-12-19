// Board 68 GrupDetay (T153, story 12): one group's feed. The header is the group's name over its
// member line and the options button (board 125's GroupMenu: share the invite link, leave the
// group, or delete it as its owner; boards 126 and 127); the posts come from loadFeed on open and
// on every focus. "Beğen" likes or takes the like back at once (put back on a failure); "Yorum"
// opens the comments (board 82) and the report row the report screen (board 96), both another
// package's routes. The three dots open the shared ContentMenu (board 95's options sheet with
// board 97's block popup): report, block or, on one's own post, delete. The composer at the bottom
// sends with sendPost. The group is read with loadGroups; when it is gone or the user is not a
// member the screen replaces itself with the list.
import { router, useIsFocused, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar } from '@/components/Avatar';
import { ContentMenu, DotsIcon } from '@/components/ContentMenu';
import { GroupMenu } from '@/components/GroupMenu';
import { Icon } from '@/components/Icon';
import { Toast } from '@/components/Toast';
import {
  likePost,
  loadFeed,
  loadGroups,
  sendPost,
  unlikePost,
  type GroupRow,
  type PostRow,
} from '@/lib/groups';
import { ago, memberLine, validPost } from '@/lib/groupsView';
import { useLang } from '@/lib/onboardingStore';
import { useReturnToast } from '@/lib/profile';
import { useSession } from '@/lib/session';
import { colors, fontFamily, radius, size, space, typography } from '@/theme/tokens';

// Board 68's sizes that the tokens do not have.
const INPUT = 48;
const INPUT_PADDING = 18;
const SCREEN_BOTTOM = 16;
/** posts.body's limit (validPost). The field cuts at 500 UTF-16 units, so an emoji text is cut earlier than the rule; the rule is the bound. */
const POST_MAX = 500;

/** The boards' spans without a line height keep the browser's normal one (about 1.21 for Inter). */
const normal = (fontSize: number) => Math.round(fontSize * 1.21 * 10) / 10;

export default function GroupFeedScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation('groups');
  const lang = useLang();
  const { timeZone } = useSession();
  const insets = useSafeAreaInsets();
  const focused = useIsFocused();
  const [group, setGroup] = useState<GroupRow | null>(null);
  const [posts, setPosts] = useState<PostRow[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [draft, setDraft] = useState('');
  /** A post is on its way; a ref so that two submits in one frame cannot both pass. */
  const sending = useRef(false);
  /** The post the sheet is about; kept after closing so its content does not vanish mid-animation. */
  const [menu, setMenu] = useState<PostRow | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  /** The group's own menu (board 125): share the link, leave, or delete. */
  const [groupMenuOpen, setGroupMenuOpen] = useState(false);
  /** Posts whose like is on its way; a second tap is ignored until it answers. */
  const liking = useRef(new Set<string>());
  const [toast, hideToast] = useReturnToast();

  /** The latest refresh's number: an older answer arriving later is dropped. */
  const latest = useRef(0);

  const refresh = useCallback(() => {
    const mine = ++latest.current;
    Promise.all([loadGroups(), loadFeed(id)])
      .then(([groups, rows]) => {
        if (mine !== latest.current) return;
        const found = groups.find((g) => g.id === id);
        if (!found || !found.is_member) {
          router.replace('/groups');
          return;
        }
        setGroup(found);
        setPosts(rows);
        setFailed(false);
      })
      .catch(() => mine === latest.current && setFailed(true));
  }, [id]);

  useEffect(() => {
    if (focused) refresh();
  }, [focused, refresh]);

  const now = new Date();
  const zone = timeZone ?? 'Europe/Istanbul';
  const nameOf = (post: PostRow) => post.author_name ?? t('blocked.noName');
  const canSend = validPost(draft);

  const toggleLike = async (post: PostRow) => {
    if (liking.current.has(post.id)) return;
    liking.current.add(post.id);
    const liked = !post.liked;
    const show = (state: boolean, count: number) =>
      setPosts((rows) => rows?.map((p) => (p.id === post.id ? { ...p, liked: state, like_count: count } : p)) ?? null);
    show(liked, post.like_count + (liked ? 1 : -1));
    try {
      await (liked ? likePost(post.id) : unlikePost(post.id));
    } catch {
      show(post.liked, post.like_count); // not saved: the old state goes back
      setFailed(true);
    } finally {
      liking.current.delete(post.id);
    }
  };

  const send = async () => {
    if (!canSend || sending.current) return;
    sending.current = true;
    setFailed(false);
    try {
      await sendPost(id, draft.trim());
      setDraft('');
      refresh();
    } catch {
      setFailed(true);
    } finally {
      sending.current = false;
    }
  };

  return (
    <View
      style={[styles.screen, { paddingTop: insets.top + size.screenTop, paddingBottom: Math.max(insets.bottom, SCREEN_BOTTOM) }]}
    >
      <KeyboardAvoidingView
        style={styles.keyboard}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : insets.bottom}
      >
        <View style={styles.header}>
          <Pressable
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/groups'))}
            accessibilityRole="button"
            accessibilityLabel={t('common:actions.back')}
            style={({ pressed }) => [styles.back, pressed && styles.pressed]}
          >
            <Icon name="back" color={colors.text} size={size.icon} />
          </Pressable>
          <View style={styles.titles}>
            <Text style={styles.title} numberOfLines={1}>
              {group?.name ?? ''}
            </Text>
            {group !== null && <Text style={styles.members}>{memberLine(group.member_count, null, lang)}</Text>}
          </View>
          <Pressable
            onPress={() => setGroupMenuOpen(true)}
            accessibilityRole="button"
            accessibilityLabel={t('groupMenu.options')}
            style={({ pressed }) => [styles.back, styles.options, pressed && styles.pressed]}
          >
            <DotsIcon />
          </Pressable>
        </View>

        <ScrollView
          style={styles.feed}
          contentContainerStyle={styles.feedContent}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          showsVerticalScrollIndicator={false}
          alwaysBounceVertical={false}
        >
          {failed && (
            <Text style={styles.error} accessibilityLiveRegion="polite">
              {t('profile:error')}
            </Text>
          )}
          {posts !== null && posts.length === 0 && <Text style={styles.empty}>{t('feed.empty')}</Text>}
          {posts?.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              name={nameOf(post)}
              age={ago(post.created_at, now, lang, zone)}
              onLike={() => void toggleLike(post)}
              onComment={() => router.push(`/groups/comments?post=${post.id}`)}
              onMenu={() => {
                setMenu(post);
                setMenuOpen(true);
              }}
            />
          ))}
        </ScrollView>

        <View style={styles.composer}>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            maxLength={POST_MAX}
            placeholder={t('feed.placeholder')}
            accessibilityLabel={t('feed.placeholder')}
            placeholderTextColor={colors.textMuted}
            selectionColor={colors.accent}
            cursorColor={colors.accent}
            keyboardAppearance="dark"
            returnKeyType="send"
            submitBehavior="submit"
            onSubmitEditing={() => void send()}
            style={styles.input}
          />
          <Pressable
            onPress={() => void send()}
            disabled={!canSend}
            accessibilityRole="button"
            accessibilityLabel={t('feed.send')}
            style={({ pressed }) => [styles.send, pressed && styles.pressed]}
          >
            <Icon name="send" color={colors.onAccent} size={size.icon} strokeWidth={2.5} />
          </Pressable>
        </View>

        <ContentMenu
          target={menu === null ? null : { kind: 'post', id: menu.id, userId: menu.user_id, authorName: menu.author_name }}
          visible={menuOpen}
          onClose={() => setMenuOpen(false)}
          onChanged={refresh}
          onError={() => setFailed(true)}
        />

        {group !== null && (
          <GroupMenu group={group} visible={groupMenuOpen} onClose={() => setGroupMenuOpen(false)} onError={() => setFailed(true)} />
        )}
      </KeyboardAvoidingView>
      <Toast message={toast} onHide={hideToast} />
    </View>
  );
}

type PostCardProps = {
  post: PostRow;
  /** The author's display name, or the fallback when the profile has none. */
  name: string;
  /** The short age from ago(). */
  age: string;
  onLike: () => void;
  onComment: () => void;
  onMenu: () => void;
};

/** One post of board 68: author and age, the text, then the like and comment counts. */
function PostCard({ post, name, age, onLike, onComment, onMenu }: PostCardProps) {
  const { t } = useTranslation('groups');
  return (
    <View style={styles.card}>
      <View style={styles.postHeader}>
        <Avatar name={post.author_name} />
        <View style={styles.author}>
          <Text style={styles.authorName} numberOfLines={1}>
            {name}
          </Text>
          <Text style={styles.age}>{age}</Text>
        </View>
        <Pressable onPress={onMenu} accessibilityRole="button" accessibilityLabel={t('feed.options')} style={({ pressed }) => [styles.dots, pressed && styles.pressed]}>
          <DotsIcon />
        </Pressable>
      </View>
      <Text style={styles.body}>{post.body}</Text>
      <View style={styles.actions}>
        <Pressable onPress={onLike} accessibilityRole="button" style={styles.action}>
          <Text style={[styles.actionText, post.liked ? styles.liked : styles.muted]}>{t('feed.like', { count: post.like_count })}</Text>
        </Pressable>
        <Pressable onPress={onComment} accessibilityRole="link" style={styles.action}>
          <Text style={[styles.actionText, styles.muted]}>{t('feed.comment', { count: post.comment_count })}</Text>
        </Pressable>
      </View>
    </View>
  );
}

// The boards' three dots, flag and block glyphs are drawn in ContentMenu.tsx (Icon.tsx has no
// such names); the send arrow and the back arrow are Icon's `send` and `back`, which match the
// boards.

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: size.screenSide, backgroundColor: colors.canvas },
  keyboard: { flex: 1, gap: space.xl },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.xl },
  back: {
    width: size.touch,
    height: size.touch,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
  },
  /** The same round button as the back one, at the right end of the header (board 68). */
  options: { marginLeft: 'auto' },
  titles: { flexShrink: 1, gap: space.xxs },
  title: { fontFamily: fontFamily[700], fontSize: 18, lineHeight: 21.6, letterSpacing: -0.18, color: colors.text },
  members: { fontFamily: fontFamily[500], fontSize: 12, lineHeight: normal(12), color: colors.textMuted },
  feed: { flex: 1 },
  feedContent: { gap: space.xl },
  error: { ...typography.note, textAlign: 'center', color: colors.carbs },
  empty: { ...typography.bodySmall, color: colors.textMuted },
  card: { gap: space.ml, padding: space.xl, borderWidth: 1, borderColor: colors.line, borderRadius: radius.panel, backgroundColor: colors.card },
  postHeader: { flexDirection: 'row', alignItems: 'center', gap: space.ml },
  author: { flexShrink: 1 },
  authorName: { fontFamily: fontFamily[600], fontSize: 14, lineHeight: normal(14), color: colors.text },
  age: { fontFamily: fontFamily[400], fontSize: 12, lineHeight: normal(12), color: colors.textMuted },
  dots: { width: size.touch, height: size.touch, marginVertical: -4, marginLeft: 'auto', marginRight: -10, alignItems: 'center', justifyContent: 'center' },
  body: { ...typography.bodySmall, lineHeight: 21, color: colors.textSoft },
  actions: { flexDirection: 'row', gap: space.xxl },
  action: { height: size.touch, justifyContent: 'center' },
  actionText: { ...typography.note, fontFamily: fontFamily[500], lineHeight: normal(13) },
  liked: { fontFamily: fontFamily[600], color: colors.accent },
  muted: { color: colors.textMuted },
  composer: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  input: {
    flex: 1,
    minWidth: 0,
    height: INPUT,
    paddingHorizontal: INPUT_PADDING,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    color: colors.text,
    fontFamily: fontFamily[400],
    fontSize: 16,
  },
  send: { width: INPUT, height: INPUT, flexShrink: 0, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: colors.accent },
  pressed: { opacity: 0.8 },
});
