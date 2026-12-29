import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { Rise, SpinRing } from '@/components/Onboarding';
import { Screen } from '@/components/Screen';
import { useQuestion } from '@/lib/onboardingStore';
import { colors, fontFamily, radius, size, space, typography } from '@/theme/tokens';

/** Board 152 HazirHepsi: every question answered; "Planımı kur" opens the generating screen. */
export default function AllSetScreen() {
  const { t } = useTranslation('onboarding');
  const { back, progress, advance } = useQuestion('all-set');
  return (
    <Screen back={back} progress={progress} footer={<Button label={t('allSet.button')} onPress={() => advance({})} />}>
      <View />
      <View style={styles.block}>
        <SpinRing size={220} mark={116} />
        <Rise style={styles.done}>
          <View style={styles.tick}>
            <Icon name="check" color={colors.onAccent} size={14} strokeWidth={3} />
          </View>
          <Text style={styles.doneText}>{t('allSet.done')}</Text>
        </Rise>
        <Rise delay={100}>
          <Text style={styles.title} accessibilityRole="header">
            {t('allSet.title')}
          </Text>
        </Rise>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  // Board 152: lifted 40 above the centre.
  block: { alignItems: 'center', gap: 22, marginTop: -40 },
  done: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  tick: { width: size.radio, height: size.radio, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: colors.accent },
  doneText: { ...typography.button, fontSize: 15, color: colors.text },
  title: { fontFamily: fontFamily[700], fontSize: 32, lineHeight: 36.8, letterSpacing: -0.64, textAlign: 'center', color: colors.text },
});
