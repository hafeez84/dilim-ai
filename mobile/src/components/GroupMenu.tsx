// Board 125 GrupMenu (story 12): the menu of the group feed's options button. The rows come from
// groupMenuRows: share the invite link again (private groups), then leave the group or, for its
// owner, delete it (the popups of boards 126 and 127). A failed call closes its popup and the feed
// shows the error line, as the post menu does.
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Platform, Share, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { ConfirmDialog } from '@/components/ConfirmDialog';
import { Sheet } from '@/components/Sheet';
import { deleteGroup, leaveGroup, type GroupRow } from '@/lib/groups';
import { groupMenuRows, inviteLink, type GroupMenuRow } from '@/lib/groupsView';
import { useSession } from '@/lib/session';
import { colors, fontFamily, radius, size, space, typography } from '@/theme/tokens';

/** Board 95's row icons are 22 points. */
const ICON = 22;

type GroupMenuProps = {
  group: GroupRow;
  visible: boolean;
  /** Closes the sheet; the screen keeps the group so it does not vanish mid-animation. */
  onClose: () => void;
  /** An action failed: the screen shows its error line. */
  onError: () => void;
};

export function GroupMenu({ group, visible, onClose, onError }: GroupMenuProps) {
  const { t } = useTranslation('groups');
  const userId = useSession().session?.user.id;
  /** The popup being confirmed; kept after the sheet closes. */
  const [confirming, setConfirming] = useState<'leave' | 'delete' | null>(null);
  /** A share was asked for and waits for the sheet to be gone (D95: iOS cannot present it over a dismissing modal). */
  const [sharing, setSharing] = useState(false);
  const rows = groupMenuRows(group, userId);
  const link = group.invite_token === null ? null : inviteLink(group.invite_token);

  const openShare = () => {
    if (link === null) return;
    Share.share({ message: link }).catch((error: unknown) => console.warn('invite link not shared', error));
  };

  const share = () => {
    onClose();
    if (link === null) return;
    // onDismiss is iOS only (React Native's Modal): on Android there is nothing to wait for, and
    // the share sheet is an intent, so it opens at once.
    if (Platform.OS === 'ios') setSharing(true);
    else openShare();
  };

  /** The sheet is gone: open the share sheet that was asked for while it closed. */
  const dismissed = () => {
    if (!sharing) return;
    setSharing(false);
    openShare();
  };

  const ask = (kind: 'leave' | 'delete') => {
    onClose();
    setConfirming(kind);
  };

  const onRow = (row: GroupMenuRow) => {
    if (row === 'share') share();
    else ask(row);
  };

  const confirm = async () => {
    const kind = confirming;
    if (kind === null) return;
    setConfirming(null);
    try {
      await (kind === 'leave' ? leaveGroup(group.id) : deleteGroup(group.id));
      router.dismissTo('/groups');
    } catch {
      onError();
    }
  };

  return (
    <>
      <Sheet visible={visible} onClose={onClose} onDismissed={dismissed} gap={space.xl}>
        <Text style={styles.title}>{group.name}</Text>
        <View style={styles.card}>
          {rows.map((row, i) => (
            <Pressable
              key={row}
              onPress={() => onRow(row)}
              accessibilityRole="button"
              style={({ pressed }) => [styles.row, i < rows.length - 1 && styles.line, pressed && styles.pressed]}
            >
              {row === 'share' ? <ShareIcon /> : row === 'delete' ? <TrashIcon /> : <LeaveIcon />}
              <Text style={[styles.rowText, row !== 'share' && styles.destructive]}>{t(`groupMenu.${row}`)}</Text>
            </Pressable>
          ))}
        </View>
        <Pressable onPress={onClose} accessibilityRole="button" style={({ pressed }) => [styles.cancel, pressed && styles.pressed]}>
          <Text style={styles.cancelText}>{t('feed.cancel')}</Text>
        </Pressable>
      </Sheet>

      <ConfirmDialog
        visible={confirming !== null}
        title={t(confirming === 'delete' ? 'groupMenu.deleteTitle' : 'groupMenu.leaveTitle')}
        message={confirming === 'delete' ? t('groupMenu.deleteMessage') : group.is_private ? t('groupMenu.leavePrivate') : t('groupMenu.leavePublic')}
        actions={[
          { label: t('feed.cancel'), onPress: () => setConfirming(null), preferred: true },
          { label: t(confirming === 'delete' ? 'groupMenu.deleteConfirm' : 'groupMenu.leaveConfirm'), onPress: () => void confirm(), tone: 'destructive' },
        ]}
        onDismiss={() => setConfirming(null)}
      />
    </>
  );
}

// The boards' row glyphs, drawn like ContentMenu's: 22 points, stroke 2, round caps and joins.

function ShareIcon() {
  return (
    <Svg width={ICON} height={ICON} viewBox="0 0 24 24" fill="none" accessible={false}>
      <Path d="M12 15V3M8 7l4-4 4 4M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" stroke={colors.text} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function LeaveIcon() {
  return (
    <Svg width={ICON} height={ICON} viewBox="0 0 24 24" fill="none" accessible={false}>
      <Path d="M9 5H6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h3M16 17l5-5-5-5M21 12H9" stroke={colors.fat} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function TrashIcon() {
  return (
    <Svg width={ICON} height={ICON} viewBox="0 0 24 24" fill="none" accessible={false}>
      <Path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" stroke={colors.fat} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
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
