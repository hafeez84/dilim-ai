// Board 69 ÖzelGrup (T153, story 12): a private group's name and description, the user's
// "Kilomu grupta gösterme" setting (profiles.hide_weight_in_groups, saved at once), and the invite
// link. "Grubu kur" calls createGroup; after it the fields stay read-only, the box carries the
// real link (shareable) and the button opens the group's feed (board 68). The error line is the
// other group screens' (groups/index.tsx, blocked.tsx).
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Share, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { TextField } from '@/components/TextField';
import { Toggle } from '@/components/Toggle';
import { createGroup, setHideWeight, type GroupRow } from '@/lib/groups';
import { inviteLink, validDescription, validGroupName } from '@/lib/groupsView';
import { useFocused } from '@/lib/profile';
import { supabase } from '@/lib/supabase';
import { colors, radius, space, typography } from '@/theme/tokens';

// Board 69's sizes that the tokens do not have.
const GAP = 18;
/** The setting row: 14 above and below the text on the board; Toggle itself is 64 high. */
const SETTING_ROW = 67;

/** The signed-in user's own setting. No profile helper returns this column, so the screen reads
 * it with the same query the other settings screens use (profile/ramadan.tsx, reminders.tsx). */
async function loadHideWeight(userId: string): Promise<boolean> {
  const { data, error } = await supabase
    .from('profiles')
    .select('hide_weight_in_groups')
    .eq('id', userId)
    .single()
    .overrideTypes<{ hide_weight_in_groups: boolean }, { merge: false }>();
  if (error) throw error;
  return data.hide_weight_in_groups;
}

export default function NewGroupScreen() {
  const { t } = useTranslation('groups');
  const [hidden, setHidden] = useFocused(loadHideWeight, null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [group, setGroup] = useState<GroupRow | null>(null);
  const [creating, setCreating] = useState(false);
  const [savingHide, setSavingHide] = useState(false);
  const [failed, setFailed] = useState(false);
  const back = { label: t('common:actions.back'), onPress: () => (router.canGoBack() ? router.back() : router.replace('/groups')) };
  const ready = validGroupName(name) && validDescription(description);
  const link = group?.invite_token ? inviteLink(group.invite_token) : null;

  const toggleHide = async (hide: boolean) => {
    if (hidden === null || savingHide) return;
    setHidden(hide);
    setSavingHide(true);
    setFailed(false);
    try {
      await setHideWeight(hide);
    } catch {
      setHidden(!hide); // not saved: the box goes back
      setFailed(true);
    } finally {
      setSavingHide(false);
    }
  };

  const main = async () => {
    if (group !== null) return router.replace(`/groups/${group.id}`);
    if (!ready || creating) return;
    setCreating(true);
    setFailed(false);
    try {
      setGroup(await createGroup(name, description));
    } catch {
      setFailed(true);
    } finally {
      setCreating(false);
    }
  };

  const footer = (
    <View style={styles.footer}>
      {failed && (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {t('profile:error')}
        </Text>
      )}
      <Button label={group === null ? t('new.create') : t('new.goToGroup')} onPress={() => void main()} disabled={group === null && !ready} loading={creating} />
    </View>
  );

  return (
    <Screen back={back} title={t('new.title')} headerGap={GAP} footer={footer}>
      <View style={styles.blocks}>
        <TextField
          small
          label={t('new.name')}
          value={name}
          onChangeText={setName}
          maxLength={40}
          editable={group === null}
          autoCapitalize="sentences"
          autoCorrect={false}
          spellCheck={false}
          returnKeyType="next"
        />
        <TextField
          small
          label={t('new.description')}
          value={description}
          onChangeText={setDescription}
          maxLength={100}
          editable={group === null}
          placeholder={t('new.descriptionPlaceholder')}
          autoCapitalize="sentences"
        />
        {/* Creating a group does not need the setting: its row shows once the value is known. */}
        {hidden !== null && (
          <View style={styles.setting}>
            <Toggle
              variant="setting"
              checked={hidden}
              onChange={(hide) => void toggleHide(hide)}
              label={t('new.hideWeight')}
              description={t('new.hideWeightDetail')}
            />
          </View>
        )}
        {link === null ? (
          <View style={styles.invite}>
            <Text style={styles.inviteTitle}>{t('new.inviteTitle')}</Text>
            <Text style={styles.inviteNote}>{t('new.inviteExplanation')}</Text>
          </View>
        ) : (
          <Pressable
            onPress={() => void Share.share({ message: link })}
            accessibilityRole="button"
            accessibilityLabel={t('new.share')}
            style={({ pressed }) => [styles.invite, pressed && styles.pressed]}
          >
            <Text style={styles.inviteTitle}>{t('new.inviteTitle')}</Text>
            <Text style={styles.inviteLink}>{link}</Text>
            <Text style={styles.inviteNote}>{t('new.inviteExplanation')}</Text>
          </Pressable>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  blocks: { gap: GAP },
  setting: {
    minHeight: SETTING_ROW,
    justifyContent: 'center',
    paddingHorizontal: space.xxl,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.panel,
    backgroundColor: colors.card,
  },
  invite: {
    gap: space.ml,
    padding: space.xxl,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.lineStrong,
    borderRadius: radius.panel,
  },
  inviteTitle: { ...typography.noteStrong, color: colors.textMuted },
  inviteLink: { ...typography.bodyStrong, color: colors.text },
  inviteNote: { ...typography.note, lineHeight: 18.2, color: colors.textMuted },
  footer: { gap: space.md },
  error: { ...typography.note, textAlign: 'center', color: colors.carbs },
  pressed: { opacity: 0.8 },
});
