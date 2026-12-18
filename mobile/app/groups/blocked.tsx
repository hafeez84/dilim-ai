// Board 98 Engellenenler (T154, story 12): the people the user blocked, newest first, from
// loadBlocked(); "Engeli kaldır" calls unblockUser and reloads the list. Reloaded on every focus;
// with nobody blocked one muted line stands in for the card.
import { router, useIsFocused } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Screen } from '@/components/Screen';
import { loadBlocked, unblockUser, type BlockedUserRow } from '@/lib/groups';
import { initial } from '@/lib/groupsView';
import { colors, fontFamily, radius, space, typography } from '@/theme/tokens';

// Board 98's sizes that the tokens do not have.
const GAP = 16;
const AVATAR = 36;
const ROW = 64;
const BUTTON = 36;
/** Avatar tones from the boards (blue, amber, pink); a name always gets the same one. */
const TONES = [colors.protein, colors.carbs, colors.fat] as const;

/** The boards' spans without a line height keep the browser's normal one (about 1.21 for Inter). */
const normal = (fontSize: number) => Math.round(fontSize * 1.21 * 10) / 10;

/** A person's avatar tone from their name, so the same person keeps the same colour. */
function toneOf(name: string): string {
  let sum = 0;
  for (const char of name) sum += char.codePointAt(0) ?? 0;
  return TONES[sum % TONES.length] ?? colors.protein;
}

export default function BlockedScreen() {
  const { t } = useTranslation('groups');
  const focused = useIsFocused();
  const [blocked, setBlocked] = useState<BlockedUserRow[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  const back = { label: t('common:actions.back'), onPress: () => (router.canGoBack() ? router.back() : router.replace('/groups')) };

  useEffect(() => {
    if (!focused) return;
    let current = true;
    void loadBlocked()
      .then((rows) => {
        if (!current) return;
        setBlocked(rows);
        setFailed(false);
      })
      .catch(() => {
        if (current) setFailed(true);
      });
    return () => {
      current = false;
    };
  }, [focused]);

  const unblock = async (userId: string) => {
    if (removing !== null) return;
    setRemoving(userId);
    setFailed(false);
    try {
      await unblockUser(userId);
      setBlocked(await loadBlocked());
    } catch {
      setFailed(true);
    } finally {
      setRemoving(null);
    }
  };

  if (blocked === null && !failed) return <Screen back={back} title={t('blocked.title')} headerGap={GAP}>{null}</Screen>;

  return (
    <Screen back={back} title={t('blocked.title')} headerGap={GAP}>
      <View style={styles.blocks}>
        <Text style={styles.intro}>{t('blocked.subtitle')}</Text>
        {failed && (
          <Text style={styles.error} accessibilityLiveRegion="polite">
            {t('profile:error')}
          </Text>
        )}
        {blocked !== null &&
          (blocked.length === 0 ? (
            <Text style={styles.empty}>{t('blocked.empty')}</Text>
          ) : (
            <View style={styles.card}>
              {blocked.map((person, index) => {
                const name = person.display_name ?? t('blocked.noName');
                return (
                  <View key={person.user_id} style={[styles.row, index < blocked.length - 1 && styles.line]}>
                    <View style={[styles.avatar, { backgroundColor: toneOf(person.display_name ?? '') }]}>
                      <Text style={styles.avatarText}>{initial(person.display_name)}</Text>
                    </View>
                    <Text style={styles.name} numberOfLines={1}>
                      {name}
                    </Text>
                    <Pressable
                      onPress={() => void unblock(person.user_id)}
                      disabled={removing !== null}
                      accessibilityRole="button"
                      style={({ pressed }) => [styles.unblock, pressed && styles.pressed]}
                    >
                      <Text style={styles.unblockText} numberOfLines={1}>
                        {t('blocked.unblock')}
                      </Text>
                    </Pressable>
                  </View>
                );
              })}
            </View>
          ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  blocks: { gap: GAP },
  intro: { ...typography.bodySmall, lineHeight: 21, color: colors.textMuted },
  error: { ...typography.note, textAlign: 'center', color: colors.carbs },
  empty: { ...typography.bodySmall, color: colors.textMuted },
  card: {
    paddingHorizontal: space.xxl,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.card,
    backgroundColor: colors.card,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.lg, height: ROW },
  line: { borderBottomWidth: 1, borderBottomColor: colors.line },
  avatar: { width: AVATAR, height: AVATAR, flexShrink: 0, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill },
  avatarText: { fontFamily: fontFamily[700], fontSize: 14, lineHeight: normal(14), color: colors.onAccent },
  name: { flex: 1, fontFamily: fontFamily[600], fontSize: 15, lineHeight: normal(15), color: colors.text },
  unblock: {
    height: BUTTON,
    paddingHorizontal: space.xl,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.thumb,
    backgroundColor: colors.canvas,
  },
  unblockText: { ...typography.noteStrong, lineHeight: normal(13), color: colors.text },
  pressed: { opacity: 0.8 },
});
