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
import { joinByToken } from '@/lib/groups';
import { inviteLink, tokenFrom } from '@/lib/groupsView';
import { colors, space, typography } from '@/theme/tokens';

// The groups list's header gap (board 67).
const GAP = 14;

export default function JoinGroupScreen() {
  const { t } = useTranslation('groups');
  const { token: raw } = useLocalSearchParams<{ token?: string }>();
  const token = typeof raw === 'string' ? tokenFrom(inviteLink(raw)) : null;
  const [state, setState] = useState<'joining' | 'invalid' | 'failed'>(token === null ? 'invalid' : 'joining');
  const started = useRef(false);

  useEffect(() => {
    if (token === null || started.current) return;
    started.current = true;
    joinByToken(token)
      .then((id) => {
        if (id === null) setState('invalid');
        else router.replace(`/groups/${id}`);
      })
      .catch(() => setState('failed'));
  }, [token]);

  if (state === 'joining') return <Screen title={t('invite.title')} headerGap={GAP}>{null}</Screen>;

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
  error: { ...typography.note, textAlign: 'center', color: colors.carbs },
});
