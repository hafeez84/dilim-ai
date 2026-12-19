// Board 82 Yorumlar (story 12): the comments on one post as a sheet over the feed, oldest first,
// with the composer at the bottom. Opened as /groups/comments?post=<id>; a missing post closes it.
// Each comment's three dots (as the board draws them) open the shared ContentMenu (board 95) for
// report (board 96), block (board 97) or, on one's own comment, delete. Sending needs a non-empty
// and valid comment (validComment); it clears the input and reloads.
import { router, useIsFocused, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar } from '@/components/Avatar';
import { ContentMenu, DotsIcon } from '@/components/ContentMenu';
import { Icon } from '@/components/Icon';
import { backdropColor } from '@/components/Sheet';
import { Toast } from '@/components/Toast';
import { loadComments, sendComment, type CommentRow } from '@/lib/groups';
import { ago, validComment } from '@/lib/groupsView';
import { useLang } from '@/lib/onboardingStore';
import { useReturnToast } from '@/lib/profile';
import { useSession } from '@/lib/session';
import { colors, fontFamily, radius, size, space, typography } from '@/theme/tokens';

// Board 82's sizes that the tokens do not have.
const INPUT = 48;
const INPUT_PADDING = 18;
const GRABBER_WIDTH = 40;
const GRABBER_HEIGHT = 4;
/** comments.body's limit (validComment). */
const COMMENT_MAX = 300;

/** The boards' spans without a line height keep the browser's normal one (about 1.21 for Inter). */
const normal = (fontSize: number) => Math.round(fontSize * 1.21 * 10) / 10;

export default function CommentsScreen() {
  const { post } = useLocalSearchParams<{ post?: string }>();
  const { t } = useTranslation('groups');
  const lang = useLang();
  const { timeZone } = useSession();
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const focused = useIsFocused();
  const [comments, setComments] = useState<CommentRow[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [draft, setDraft] = useState('');
  /** A comment is on its way; a ref so that two submits in one frame cannot both pass. */
  const sending = useRef(false);
  /** The comment the menu is about; kept after closing so its content does not vanish mid-animation. */
  const [menu, setMenu] = useState<CommentRow | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [toast, hideToast] = useReturnToast();

  const close = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/groups');
  }, []);

  /** The latest refresh's number: an older answer arriving later is dropped. */
  const latest = useRef(0);

  const refresh = useCallback(() => {
    if (!post) return;
    const mine = ++latest.current;
    loadComments(post)
      .then((rows) => {
        if (mine !== latest.current) return;
        setComments(rows);
        setFailed(false);
      })
      .catch(() => mine === latest.current && setFailed(true));
  }, [post]);

  useEffect(() => {
    if (!post) close();
  }, [post, close]);

  useEffect(() => {
    if (focused) refresh();
  }, [focused, refresh]);

  const now = new Date();
  const zone = timeZone ?? 'Europe/Istanbul';
  const canSend = validComment(draft);

  const send = async () => {
    if (!post || !canSend || sending.current) return;
    sending.current = true;
    setFailed(false);
    try {
      await sendComment(post, draft.trim());
      setDraft('');
      refresh();
    } catch {
      setFailed(true);
    } finally {
      sending.current = false;
    }
  };

  if (!post) return null;
  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Pressable style={[StyleSheet.absoluteFill, styles.backdrop]} onPress={close} accessible={false} />
      <View
        accessibilityViewIsModal
        onAccessibilityEscape={close}
        style={[
          styles.sheet,
          { maxHeight: windowHeight - insets.top - space.xxl, paddingBottom: Math.max(insets.bottom, size.screenBottom) },
        ]}
      >
        <View style={styles.grabber} />
        <View style={styles.titleRow}>
          <Text style={styles.title} accessibilityRole="header">
            {comments === null ? t('comments.titlePlain') : t('comments.title', { count: comments.length })}
          </Text>
          <Pressable
            onPress={close}
            accessibilityRole="button"
            accessibilityLabel={t('comments.close')}
            style={({ pressed }) => [styles.close, pressed && styles.pressed]}
          >
            <Icon name="close" color={colors.textMuted} size={size.icon} />
          </Pressable>
        </View>

        <ScrollView
          style={styles.list}
          contentContainerStyle={styles.listContent}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          showsVerticalScrollIndicator={false}
        >
          {failed && (
            <Text style={styles.error} accessibilityLiveRegion="polite">
              {t('profile:error')}
            </Text>
          )}
          {comments !== null && comments.length === 0 && <Text style={styles.empty}>{t('comments.empty')}</Text>}
          {comments?.map((comment) => (
            <View key={comment.id} style={styles.comment}>
              <Avatar name={comment.author_name} />
              <View style={styles.commentText}>
                <Text style={styles.commentName}>
                  {comment.author_name ?? t('blocked.noName')}{' '}
                  <Text style={styles.commentAge}>· {ago(comment.created_at, now, lang, zone)}</Text>
                </Text>
                <Text style={styles.commentBody}>{comment.body}</Text>
              </View>
              <Pressable
                onPress={() => {
                  setMenu(comment);
                  setMenuOpen(true);
                }}
                accessibilityRole="button"
                accessibilityLabel={t('feed.options')}
                style={({ pressed }) => [styles.dots, pressed && styles.pressed]}
              >
                <DotsIcon />
              </Pressable>
            </View>
          ))}
        </ScrollView>

        <View style={styles.composer}>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            maxLength={COMMENT_MAX}
            placeholder={t('comments.placeholder')}
            accessibilityLabel={t('comments.placeholder')}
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
            accessibilityLabel={t('comments.send')}
            style={({ pressed }) => [styles.send, pressed && styles.pressed]}
          >
            <Icon name="send" color={colors.onAccent} size={size.icon} strokeWidth={2.5} />
          </Pressable>
        </View>

        {/* Inside the sheet, so the KeyboardAvoidingView lifts it above the keyboard with the composer. */}
        <Toast message={toast} onHide={hideToast} />
      </View>

      <ContentMenu
        target={menu === null ? null : { kind: 'comment', id: menu.id, userId: menu.user_id, authorName: menu.author_name }}
        visible={menuOpen}
        onClose={() => setMenuOpen(false)}
        onChanged={refresh}
        onError={() => setFailed(true)}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  // The sheet itself, as board 82 draws it: 12 above the grabber, 20 at the sides, the home
  // indicator or 24 below, 16 between the blocks, the top corners at 28 and a 1-point top line.
  root: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { backgroundColor: backdropColor },
  sheet: {
    flexShrink: 1,
    gap: space.xxl,
    paddingTop: space.lg,
    paddingHorizontal: size.screenSide,
    borderTopWidth: 1,
    borderColor: colors.line,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    backgroundColor: colors.card,
  },
  grabber: { alignSelf: 'center', width: GRABBER_WIDTH, height: GRABBER_HEIGHT, borderRadius: radius.pill, backgroundColor: colors.lineStrong },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.lg },
  title: { ...typography.header, flexShrink: 1, color: colors.text },
  close: { width: size.touch, height: size.touch, marginRight: -10, alignItems: 'center', justifyContent: 'center' },
  list: { flexGrow: 0, flexShrink: 1 },
  listContent: { gap: space.xxl },
  error: { ...typography.note, textAlign: 'center', color: colors.carbs },
  empty: { ...typography.bodySmall, color: colors.textMuted },
  comment: { flexDirection: 'row', alignItems: 'flex-start', gap: space.ml },
  commentText: { flexShrink: 1, gap: space.xxs },
  commentName: { fontFamily: fontFamily[600], fontSize: 13, lineHeight: normal(13), color: colors.text },
  commentAge: { fontFamily: fontFamily[400], color: colors.textMuted },
  commentBody: { ...typography.bodySmall, color: colors.textReading },
  dots: { width: size.touch, height: size.touch, marginTop: -4, marginLeft: 'auto', marginRight: -10, alignItems: 'center', justifyContent: 'center' },
  // Board 82 pulls the composer 4 points further from the comment above it and draws its field on
  // the canvas, not on the sheet's card.
  composer: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginTop: space.xs },
  input: {
    flex: 1,
    minWidth: 0,
    height: INPUT,
    paddingHorizontal: INPUT_PADDING,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.pill,
    backgroundColor: colors.canvas,
    color: colors.text,
    fontFamily: fontFamily[400],
    fontSize: 16,
  },
  send: { width: INPUT, height: INPUT, flexShrink: 0, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: colors.accent },
  pressed: { opacity: 0.8 },
});
