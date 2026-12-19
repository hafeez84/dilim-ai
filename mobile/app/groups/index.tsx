// Board 67 Gruplar (T152, story 12): the groups loadGroups returns, in its order, public and
// private alike. "Katıl" joins the group and opens its feed (board 68); "Üyesin" and a tap on a
// member's row open the feed too. Under the list: create a private group (board 69) and the
// blocked list (board 98). Reloaded on every focus; the error line is the profile screen's.
import { router, useIsFocused } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Card } from '@/components/Card';
import { Icon } from '@/components/Icon';
import { Screen } from '@/components/Screen';
import { joinGroup, loadGroups, type GroupRow } from '@/lib/groups';
import { memberLine } from '@/lib/groupsView';
import { useLang } from '@/lib/onboardingStore';
import { colors, fontFamily, radius, size, space, typography } from '@/theme/tokens';

// Board 67's sizes that the tokens do not have.
const GAP = 14;
const ROW_HEIGHT = 36;
const THUMB = 56;

/** The boards' spans without a line height keep the browser's normal one (about 1.21 for Inter). */
const normal = (fontSize: number) => Math.round(fontSize * 1.21 * 10) / 10;

export default function GroupsScreen() {
  const { t } = useTranslation('groups');
  const lang = useLang();
  const focused = useIsFocused();
  const [groups, setGroups] = useState<GroupRow[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [joining, setJoining] = useState<string | null>(null);
  const back = { label: t('common:actions.back'), onPress: () => (router.canGoBack() ? router.back() : router.replace('/profile')) };

  useEffect(() => {
    if (!focused) return;
    let current = true;
    void loadGroups()
      .then((rows) => {
        if (!current) return;
        setGroups(rows);
        setFailed(false);
      })
      .catch(() => {
        if (current) setFailed(true);
      });
    return () => {
      current = false;
    };
  }, [focused]);

  const open = (id: string) => router.push(`/groups/${id}`);

  const join = async (id: string) => {
    if (joining !== null) return;
    setJoining(id);
    setFailed(false);
    try {
      await joinGroup(id);
      open(id);
    } catch {
      setFailed(true);
    } finally {
      setJoining(null);
    }
  };

  if (groups === null && !failed) return <Screen back={back} title={t('title')} headerGap={GAP}>{null}</Screen>;

  const footer = (
    <View style={styles.footer}>
      <Pressable onPress={() => router.push('/groups/new')} accessibilityRole="button" style={({ pressed }) => [styles.create, pressed && styles.pressed]}>
        <Icon name="plus" color={colors.accent} size={size.iconSmall} strokeWidth={2.5} />
        <Text style={styles.createText}>{t('create')}</Text>
      </Pressable>
      <Pressable onPress={() => router.push('/groups/blocked')} accessibilityRole="link" style={({ pressed }) => [styles.blockedLink, pressed && styles.pressed]}>
        <Text style={styles.blockedLinkText}>{t('blockedLink')}</Text>
      </Pressable>
    </View>
  );

  return (
    <Screen back={back} title={t('title')} headerGap={GAP} footer={footer}>
      <View style={styles.blocks}>
        <Text style={styles.intro}>{t('subtitle')}</Text>
        {failed && (
          <Text style={styles.error} accessibilityLiveRegion="polite">
            {t('profile:error')}
          </Text>
        )}
        {groups !== null && groups.length > 0 && (
          <View style={styles.list}>
            {groups.map((group) => {
              const card = (
                <>
                  {/* The boards draw a dish per group; the app has no drawing per group, so a bowl. */}
                  <View style={styles.thumb}>
                    <Icon name="bowl" color={colors.textMuted} size={size.icon} />
                  </View>
                  <View style={styles.groupText}>
                    <Text style={styles.groupName}>{group.name}</Text>
                    <Text style={styles.groupLine}>{memberLine(group.member_count, group.description, lang)}</Text>
                  </View>
                  {group.is_member ? (
                    <View style={styles.memberTag}>
                      <Text style={styles.memberText}>{t('member')}</Text>
                    </View>
                  ) : (
                    <Pressable
                      onPress={() => void join(group.id)}
                      disabled={joining !== null}
                      accessibilityRole="button"
                      style={({ pressed }) => [styles.join, pressed && styles.pressed]}
                    >
                      <Text style={styles.joinText}>{t('join')}</Text>
                    </Pressable>
                  )}
                </>
              );
              return (
                <Card
                  key={group.id}
                  onPress={group.is_member ? () => open(group.id) : undefined}
                  style={group.is_member ? [styles.card, styles.cardMember] : styles.card}
                >
                  {card}
                </Card>
              );
            })}
          </View>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  blocks: { gap: GAP },
  intro: { ...typography.bodySmall, color: colors.textMuted },
  error: { ...typography.note, textAlign: 'center', color: colors.carbs },
  list: { gap: GAP },
  card: { flexDirection: 'row', alignItems: 'center', gap: space.lg, padding: space.lg, borderRadius: radius.panel },
  cardMember: { borderWidth: size.borderSelected, borderColor: colors.accent, backgroundColor: colors.selected },
  thumb: {
    width: THUMB,
    height: THUMB,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
    backgroundColor: colors.dialog,
  },
  groupText: { flex: 1, minWidth: 0, gap: space.xxs },
  groupName: { fontFamily: fontFamily[600], fontSize: 15, lineHeight: normal(15), color: colors.text },
  groupLine: { ...typography.note, lineHeight: normal(13), color: colors.textMuted },
  join: {
    height: ROW_HEIGHT,
    paddingHorizontal: space.xl,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.thumb,
    backgroundColor: colors.accent,
  },
  joinText: { ...typography.itemTitle, lineHeight: normal(14), color: colors.onAccent },
  memberTag: { height: ROW_HEIGHT, paddingHorizontal: space.lg, flexShrink: 0, alignItems: 'center', justifyContent: 'center' },
  memberText: { ...typography.itemTitle, lineHeight: normal(14), color: colors.accent },
  footer: { gap: space.xs },
  create: {
    height: size.button,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.md,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.control,
    backgroundColor: colors.card,
  },
  createText: { fontFamily: fontFamily[600], fontSize: 15, lineHeight: normal(15), color: colors.text },
  blockedLink: { height: size.touch, alignItems: 'center', justifyContent: 'center' },
  blockedLinkText: { ...typography.bodySmallStrong, lineHeight: normal(14), color: colors.textMuted },
  pressed: { opacity: 0.8 },
});
