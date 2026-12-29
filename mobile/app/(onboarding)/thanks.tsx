import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { Rise, SpinRing } from '@/components/Onboarding';
import { Screen } from '@/components/Screen';
import { useQuestion } from '@/lib/onboardingStore';
import { cardShadow, colors, fontFamily, radius, size, space, typography } from '@/theme/tokens';

/** Board 149 Tesekkur: the turning ring with the happy mark, then the title, text and card 100 ms apart. */
export default function ThanksScreen() {
  const { t } = useTranslation('onboarding');
  const { back, progress, advance } = useQuestion('thanks');
  return (
    <Screen back={back} progress={progress} footer={<Button label={t('common:actions.continue')} onPress={() => advance({})} />}>
      <View />
      <View style={styles.block}>
        <SpinRing size={200} mark={104} />
        <Rise>
          <Text style={styles.title} accessibilityRole="header">
            {t('thanks.title')}
          </Text>
        </Rise>
        <Rise delay={100}>
          <Text style={styles.text}>{t('thanks.text')}</Text>
        </Rise>
        <Rise delay={200} style={styles.card}>
          <View style={styles.icon}>
            <Icon name="lock" color={colors.accentInk} size={size.icon} />
          </View>
          <View style={styles.cardText}>
            <Text style={styles.cardTitle}>{t('thanks.cardTitle')}</Text>
            <Text style={styles.cardBody}>{t('thanks.cardText')}</Text>
          </View>
        </Rise>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  block: { alignItems: 'center', gap: space.x3 },
  // Board 149: 30/1.15/700; 16/1.5 grey; a card 14 16, radius 18.
  title: { fontFamily: fontFamily[700], fontSize: 30, lineHeight: 34.5, letterSpacing: -0.6, textAlign: 'center', color: colors.text },
  text: { ...typography.body, fontSize: 16, lineHeight: 24, textAlign: 'center', color: colors.textMuted },
  card: { flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch', gap: space.lg, paddingVertical: space.xl, paddingHorizontal: space.xxl, borderRadius: radius.tile, backgroundColor: colors.card, ...cardShadow },
  icon: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: colors.canvas },
  cardText: { flex: 1, gap: space.xxs },
  cardTitle: { ...typography.itemTitle, fontSize: 15, color: colors.text },
  cardBody: { ...typography.note, color: colors.textMuted },
});
