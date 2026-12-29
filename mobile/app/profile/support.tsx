// Board 107 Destek (FR-180): a message to support, sent through `account` (`support`) with the
// account attached by the server; the board's answer time is the owner's open decision (T160).
// Someone who cannot sign in writes by e-mail from the sign-in screen instead.
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { Button } from '@/components/Button';
import { ListGroup, ListRow } from '@/components/ListRow';
import { Screen } from '@/components/Screen';
import { sendSupport, toastOnReturn } from '@/lib/profile';
import { colors, fontFamily, radius, space, typography } from '@/theme/tokens';

/** support_messages.body: 1 to 2,000 characters. */
const MAX_LENGTH = 2000;
/** Board 107: a five-line text area, 15/1.45, padded 14 and 16. */
const AREA_HEIGHT = 5 * 21.75 + 2 * 14;
const areaText = { fontFamily: fontFamily[400], fontSize: 15, lineHeight: 21.75 };

export default function SupportScreen() {
  const { t } = useTranslation('profile');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const back = () => (router.canGoBack() ? router.back() : router.replace('/profile'));

  const send = async () => {
    setBusy(true);
    setFailed(false);
    const answer = await sendSupport(message.trim());
    setBusy(false);
    if (!answer.ok) return setFailed(answer.error.code !== 'unauthorized');
    toastOnReturn(t('support.sent'));
    back();
  };

  return (
    <Screen
      back={{ label: t('common:actions.back'), onPress: back }}
      title={t('support.title')}
      headerGap={space.xxl}
      footer={<Button label={t('support.send')} onPress={() => void send()} disabled={message.trim() === ''} loading={busy} />}
    >
      <View style={styles.blocks}>
        <Text style={styles.intro}>{t('support.subtitle')}</Text>
        <View style={styles.field}>
          <Text style={styles.label} importantForAccessibility="no" accessibilityElementsHidden>
            {t('support.label')}
          </Text>
          <TextInput
            value={message}
            onChangeText={setMessage}
            multiline
            maxLength={MAX_LENGTH}
            placeholder={t('support.placeholder')}
            placeholderTextColor={colors.textMuted}
            selectionColor={colors.accentInk}
            cursorColor={colors.accentInk}
            keyboardAppearance="dark"
            textAlignVertical="top"
            accessibilityLabel={t('support.label')}
            style={styles.area}
          />
          {failed && (
            <Text style={styles.error} accessibilityLiveRegion="polite">
              {t('error')}
            </Text>
          )}
        </View>
        <ListGroup>
          <ListRow label={t('support.subscription')} onPress={() => router.push('/profile/subscription')} />
          <ListRow label={t('support.dietitian')} onPress={() => router.navigate('/dietitian')} />
        </ListGroup>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  blocks: { gap: space.xxl },
  intro: { ...typography.body, lineHeight: 22.5, color: colors.textMuted },
  field: { gap: space.md },
  label: { ...typography.noteStrong, color: colors.textMuted },
  area: {
    ...areaText,
    height: AREA_HEIGHT,
    paddingTop: space.xl,
    paddingBottom: space.xl,
    paddingHorizontal: space.xxl,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.control,
    backgroundColor: colors.card,
    color: colors.text,
  },
  error: { ...typography.noteStrong, color: colors.carbsInk },
});
