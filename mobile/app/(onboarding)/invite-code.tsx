import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { Button } from '@/components/Button';
import { Pressable } from '@/components/Motion';
import { Rise } from '@/components/Onboarding';
import { Screen, ScreenTitle } from '@/components/Screen';
import { codeFrom } from '@/lib/invite';
import { useQuestion } from '@/lib/onboardingStore';
import { cardShadow, colors, fontFamily, radius, space, typography } from '@/theme/tokens';

/** D87: 8 letters and digits. */
const CODE_LENGTH = 8;
/** Board 151: the field sits 120 above the centre of the free height. */
const LIFT = 120;

/**
 * Board 151 DavetKodu, the one place a new user types an invite code (D142). "Gönder" turns lime at 8
 * characters; a code that is not 8 letters and digits shows the note under the field and is not
 * kept. A well-formed code is kept and sent with the plan, where an unknown one is ignored (D87):
 * no code ever stops sign-up. "Geç" goes on without one.
 */
export default function InviteCodeScreen() {
  const { t } = useTranslation('onboarding');
  const { answers, back, progress, advance } = useQuestion('invite-code');
  const [text, setText] = useState(answers.inviteCode ?? '');
  const [wrong, setWrong] = useState(false);
  const full = text.length === CODE_LENGTH;
  const send = () => {
    const code = codeFrom(text);
    if (!code) return setWrong(true);
    advance({ inviteCode: code });
  };
  return (
    <Screen back={back} progress={progress} footer={<Button label={t('invite.skip')} onPress={() => advance({})} />}>
      <ScreenTitle title={t('invite.title')} subtitle={t('invite.subtitle')} />
      <Rise style={styles.block}>
        <View style={styles.field}>
          <TextInput
            value={text}
            onChangeText={(value) => {
              setWrong(false);
              setText(value.toUpperCase());
            }}
            placeholder={t('invite.placeholder')}
            placeholderTextColor={colors.textMuted}
            accessible
            accessibilityLabel={t('invite.placeholder')}
            maxLength={CODE_LENGTH}
            autoCapitalize="characters"
            autoCorrect={false}
            autoComplete="off"
            returnKeyType="send"
            onSubmitEditing={() => full && send()}
            style={styles.input}
          />
          <Pressable
            onPress={send}
            disabled={!full}
            accessibilityRole="button"
            accessibilityState={{ disabled: !full }}
            style={[styles.send, full && styles.sendOn]}
          >
            <Text style={[styles.sendText, full && styles.sendTextOn]}>{t('invite.send')}</Text>
          </Pressable>
        </View>
        {wrong && (
          <Text style={styles.wrong} accessibilityLiveRegion="polite">
            {t('invite.wrong')}
          </Text>
        )}
      </Rise>
    </Screen>
  );
}

const styles = StyleSheet.create({
  // Lifted by padding, not by a negative margin: the block's wrapper would be 0 high, and iOS leaves
  // what is outside a 0-high view out of the accessibility tree (the field was not reachable).
  block: { gap: space.md, paddingBottom: LIFT * 2 },
  // Board 151: a white field 60 high, padding 0 8 0 16, radius 16; the button 40 high, radius 12.
  field: { flexDirection: 'row', alignItems: 'center', gap: space.ml, height: 60, paddingLeft: space.xxl, paddingRight: space.md, borderRadius: radius.control, backgroundColor: colors.card, ...cardShadow },
  input: { flex: 1, minWidth: 0, fontFamily: fontFamily[500], fontSize: 16, letterSpacing: 0.64, color: colors.text },
  send: { height: 40, justifyContent: 'center', paddingHorizontal: space.xxl, borderRadius: radius.thumb, backgroundColor: colors.line },
  sendOn: { backgroundColor: colors.accent },
  sendText: { ...typography.buttonSecondary, color: colors.textOnChip },
  sendTextOn: { color: colors.onAccent },
  wrong: { ...typography.note, paddingHorizontal: space.xs, color: colors.carbsInk },
});
