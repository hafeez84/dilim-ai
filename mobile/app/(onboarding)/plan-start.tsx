import { useEffect, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Rise } from '@/components/Onboarding';
import { Screen } from '@/components/Screen';
import { formatNumber } from '@/lib/format';
import { useTween } from '@/lib/motion';
import { useQuestion } from '@/lib/onboardingStore';
import { colors, fontFamily, space, typography } from '@/theme/tokens';

/** The number starts counting 200 ms after arrival (board 145). */
const COUNT_DELAY = 200;

/** Board 145 AraPlan: "12 kg vermek bir planla başlar", the kilos counting up from 0. The number is
 * the current weight minus the target, as the user chose them. */
export default function PlanStartScreen() {
  const { t } = useTranslation('onboarding');
  const { answers, back, progress, advance, lang } = useQuestion('plan-start');
  const kg10 = Math.abs((answers.weightKg10 ?? 0) - (answers.targetKg10 ?? answers.weightKg10 ?? 0));
  const decimals = kg10 % 10 === 0 ? 0 : 1;
  const [counting, setCounting] = useState(false);
  useEffect(() => {
    const start = setTimeout(() => setCounting(true), COUNT_DELAY);
    return () => clearTimeout(start);
  }, []);
  // A display only: the last frame is exactly the difference of the two answers.
  const shown = useTween(counting ? kg10 : 0);
  const kg = formatNumber(Math.round(shown) / 10, lang, decimals);
  return (
    <Screen back={back} progress={progress} footer={<Button label={t('common:actions.continue')} onPress={() => advance({})} />}>
      {/* An empty first block centres the sentence in the free height (the board lifts it 120). */}
      <View />
      <Rise style={styles.block}>
        <Text style={styles.title} accessibilityRole="header">
          <Trans t={t} i18nKey={answers.goal === 'gain' ? 'planStart.gain' : 'planStart.lose'} values={{ kg }} components={{ hl: <Text style={styles.accent} /> }} />
        </Text>
        <Text style={styles.text}>{t('planStart.text')}</Text>
      </Rise>
    </Screen>
  );
}

const styles = StyleSheet.create({
  // Board 145: centred in the free height, lifted 120, 30/1.2/700; 16/1.5 grey.
  block: { alignItems: 'center', gap: space.xl, paddingHorizontal: space.md, marginTop: -120 },
  title: { fontFamily: fontFamily[700], fontSize: 30, lineHeight: 36, letterSpacing: -0.6, textAlign: 'center', color: colors.text },
  accent: { color: colors.accentInk },
  text: { ...typography.body, fontSize: 16, lineHeight: 24, textAlign: 'center', color: colors.textMuted },
});
