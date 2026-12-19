// The options sheet of board 95 and the block popup of board 97, shared by the feed (board 68)
// and the comments (board 82): report (the report screen, board 96), block after a confirmation,
// or delete one's own row after a confirmation (boards 129 and 130). The title names the row by
// its author in the genitive on Turkish ("Elif'in gönderisi", "Murat'ın yorumu") and "Gönderin" /
// "Yorumun" for one's own.
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { ConfirmDialog } from '@/components/ConfirmDialog';
import { Sheet } from '@/components/Sheet';
import { blockUser, deleteComment, deletePost } from '@/lib/groups';
import { accusative, genitive } from '@/lib/groupsView';
import { useLang } from '@/lib/onboardingStore';
import { useSession } from '@/lib/session';
import { colors, fontFamily, radius, size, space, typography } from '@/theme/tokens';

/** What the menu is about: one post of the feed (board 95) or one comment (board 82). */
export type ContentTarget = {
  kind: 'post' | 'comment';
  id: string;
  /** The author's id: their rows read differently, and a block is on them. */
  userId: string;
  authorName: string | null;
};

type ContentMenuProps = {
  target: ContentTarget | null;
  visible: boolean;
  /** Closes the sheet; the screen keeps the target so it does not vanish mid-animation. */
  onClose: () => void;
  /** The target was deleted or its author blocked: the screen reloads. */
  onChanged: () => void;
  /** An action failed: the screen shows its error line. */
  onError: () => void;
};

export function ContentMenu({ target, visible, onClose, onChanged, onError }: ContentMenuProps) {
  const { t } = useTranslation('groups');
  const lang = useLang();
  const userId = useSession().session?.user.id;
  /** The target whose block is being confirmed; kept after the menu closes. */
  const [blocking, setBlocking] = useState<ContentTarget | null>(null);
  /** The target whose delete is being confirmed; kept after the menu closes. */
  const [deleting, setDeleting] = useState<ContentTarget | null>(null);

  const nameOf = (row: ContentTarget) => row.authorName ?? t('blocked.noName');
  const suffixed = (name: string, suffix: (n: string) => string) => (lang === 'tr' ? suffix(name) : name);
  const own = target !== null && target.userId === userId;
  const isComment = target?.kind === 'comment';
  const deletingComment = deleting?.kind === 'comment';

  const askDelete = () => {
    if (target === null) return;
    setDeleting(target);
    onClose();
  };

  const confirmDelete = async () => {
    if (deleting === null) return;
    const { kind, id } = deleting;
    setDeleting(null);
    try {
      await (kind === 'post' ? deletePost(id) : deleteComment(id));
      onChanged();
    } catch {
      onError();
    }
  };

  const openReport = () => {
    if (target === null) return;
    const { kind, id } = target;
    onClose();
    router.push(`/groups/report?${kind === 'post' ? 'post' : 'comment'}=${id}`);
  };

  const askBlock = () => {
    if (target === null) return;
    setBlocking(target);
    onClose();
  };

  const confirmBlock = async () => {
    if (blocking === null) return;
    const author = blocking.userId;
    setBlocking(null);
    try {
      await blockUser(author);
      onChanged();
    } catch {
      onError();
    }
  };

  return (
    <>
      <Sheet visible={visible} onClose={onClose} gap={space.xl}>
        <Text style={styles.title}>
          {target === null
            ? ''
            : own
              ? t(isComment ? 'comments.menu.mine' : 'feed.menu.mine')
              : t(isComment ? 'comments.menu.title' : 'feed.menu.title', { name: suffixed(nameOf(target), genitive) })}
        </Text>
        <View style={styles.card}>
          {target !== null &&
            (own ? (
              <Pressable onPress={askDelete} accessibilityRole="button" style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
                <Text style={[styles.rowText, styles.destructive]}>{t(isComment ? 'comments.menu.delete' : 'feed.menu.delete')}</Text>
              </Pressable>
            ) : (
              <>
                <Pressable onPress={openReport} accessibilityRole="button" style={({ pressed }) => [styles.row, styles.line, pressed && styles.pressed]}>
                  <FlagIcon />
                  <Text style={styles.rowText}>{t(isComment ? 'comments.menu.report' : 'feed.menu.report')}</Text>
                </Pressable>
                <Pressable onPress={askBlock} accessibilityRole="button" style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
                  <BlockIcon />
                  <Text style={[styles.rowText, styles.destructive]}>{t('feed.menu.block', { name: suffixed(nameOf(target), accusative) })}</Text>
                </Pressable>
              </>
            ))}
        </View>
        <Pressable onPress={onClose} accessibilityRole="button" style={({ pressed }) => [styles.cancel, pressed && styles.pressed]}>
          <Text style={styles.cancelText}>{t('feed.cancel')}</Text>
        </Pressable>
      </Sheet>

      <ConfirmDialog
        visible={blocking !== null}
        title={blocking === null ? '' : t('feed.block.title', { name: nameOf(blocking) })}
        message={t('feed.block.message')}
        actions={[
          { label: t('feed.cancel'), onPress: () => setBlocking(null), preferred: true },
          { label: t('feed.block.confirm'), onPress: () => void confirmBlock(), tone: 'destructive' },
        ]}
        onDismiss={() => setBlocking(null)}
      />

      <ConfirmDialog
        visible={deleting !== null}
        title={deleting === null ? '' : t(deletingComment ? 'comments.menu.deleteTitle' : 'feed.menu.deleteTitle')}
        message={t(deletingComment ? 'comments.menu.deleteMessage' : 'feed.menu.deleteMessage')}
        actions={[
          { label: t('feed.cancel'), onPress: () => setDeleting(null), preferred: true },
          {
            label: t(deletingComment ? 'comments.menu.deleteConfirm' : 'feed.menu.deleteConfirm'),
            onPress: () => void confirmDelete(),
            tone: 'destructive',
          },
        ]}
        onDismiss={() => setDeleting(null)}
      />
    </>
  );
}

// The boards' three dots, flag and block glyphs: Icon.tsx has no such names, so they are drawn
// here exactly as the boards draw them (as menu.tsx draws its spinner). The dots are also used by
// the post header and each comment row.

/** The boards' three dots (a post's header, a comment's row, the menu trigger). */
export function DotsIcon() {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24" accessible={false}>
      <Circle cx={5} cy={12} r={1.6} fill={colors.textMuted} />
      <Circle cx={12} cy={12} r={1.6} fill={colors.textMuted} />
      <Circle cx={19} cy={12} r={1.6} fill={colors.textMuted} />
    </Svg>
  );
}

function FlagIcon() {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" accessible={false}>
      <Path d="M5 21V4M5 4h12l-2.5 4L17 12H5" stroke={colors.text} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function BlockIcon() {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" accessible={false}>
      <Circle cx={12} cy={12} r={9} stroke={colors.fat} strokeWidth={2} />
      <Path d="M5.6 5.6l12.8 12.8" stroke={colors.fat} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: fontFamily[600], fontSize: 13, lineHeight: 18.2, color: colors.textMuted },
  card: { borderWidth: 1, borderColor: colors.line, borderRadius: radius.panel, backgroundColor: colors.canvas, overflow: 'hidden' },
  row: { height: 56, flexDirection: 'row', alignItems: 'center', gap: space.xl, paddingHorizontal: space.xxl },
  line: { borderBottomWidth: 1, borderBottomColor: colors.line },
  rowText: { ...typography.option, color: colors.text },
  destructive: { color: colors.fat },
  cancel: { height: size.touch, alignItems: 'center', justifyContent: 'center' },
  cancelText: { ...typography.row, color: colors.text },
  pressed: { opacity: 0.8 },
});
