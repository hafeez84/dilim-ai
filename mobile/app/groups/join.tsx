// The invite link (story 12): dilimai://groups/join?token=<32 hex>, opened by expo-router with
// `token` as a search parameter. The token's form is checked with groupsView's own rule (the link
// is built from the parameter and read back with tokenFrom), then joinByToken joins the group
// once and the feed opens. A missing, malformed or unknown token, or a failed call, shows one
// line and a way back to the groups. No board draws this screen.
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { joinByToken, keepToken } from '@/lib/groups';
import { inviteLink, tokenFrom } from '@/lib/groupsView';
import { useSession } from '@/lib/session';
import { colors, space, typography } from '@/theme/tokens';

// The groups list's header gap (board 67).
const GAP = 14;

export default function JoinGroupScreen() {
  const { t } = useTranslation('groups');
  const { token: raw } = useLocalSearchParams<{ token?: string }>();
  const token = typeof raw === 'string' ? tokenFrom(inviteLink(raw)) : null;
  const [state, setState] = useState<'joining' | 'invalid' | 'failed'>(token === null ? 'invalid' : 'joining');
  /** The token a join was started for: a second link to this screen starts again. */
  const started = useRef<string | null>(null);
  const { session, hasProfile } = useSession();
  // The route is outside the signed-in guard so that the link reaches this screen; signed out or
  // before the plan is saved the token is kept and the layout opens this screen again afterwards.
  const planSaved = session !== null && hasProfile === true;
  const unknown = session !== null && hasProfile === null;

  useEffect(() => {
    if (token === null || started.current === token || unknown) return;
    if (!planSaved) {
      void keepToken(token).finally(() => router.replace('/'));
      return;
    }
    started.current = token;
    joinByToken(token)
      .then((id) => {
        if (id === null) setState('invalid');
        else router.replace(`/groups/${id}`);
      })
      .catch(() => setState('failed'));
  }, [token, planSaved, unknown]);

  if (state === 'joining' || !planSaved) return <Screen title={t('invite.title')} headerGap={GAP}>{null}</Screen>;

  return (
    <Screen title={t('invite.title')} headerGap={GAP}>
      <View style={styles.blocks}>
        {state === 'invalid' ? (
          <Text style={styles.line}>{t('invite.invalid')}</Text>
        ) : (
          <Text style={styles.error} accessibilityLiveRegion="polite">
            {t('profile:error')}
          </Text>
        )}
        <Button label={t('invite.back')} onPress={() => router.replace('/groups')} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  blocks: { gap: space.xxl },
  line: { ...typography.body, color: colors.textMuted },
  error: { ...typography.note, textAlign: 'center', color: colors.carbsInk },
});
