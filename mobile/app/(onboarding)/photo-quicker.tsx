import { useTranslation } from 'react-i18next';
import { Animated, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Icon, type IconName } from '@/components/Icon';
import { Rise, useProgress } from '@/components/Onboarding';
import { Screen, ScreenTitle } from '@/components/Screen';
import { useQuestion } from '@/lib/onboardingStore';
import { cardShadow, colors, fontFamily, radius, space, typography } from '@/theme/tokens';

/** Board 146 (D145): three ways to log a meal; the bars are the time each takes, drawn, not data. */
const BARS: readonly { name: 'hand' | 'voice' | 'photo'; icon: IconName; height: number; quick: boolean; delay: number }[] = [
  { name: 'hand', icon: 'pencil', height: 200, quick: false, delay: 0 },
  { name: 'voice', icon: 'mic', height: 64, quick: true, delay: 200 },
  { name: 'photo', icon: 'camera', height: 64, quick: true, delay: 400 },
];
/** Each bar grows up from the baseline in 800 ms; the caption fades in at 1.3 s. */
const GROW = 800;
const CAPTION = 1300;
const CHART_HEIGHT = 250;

/** Board 146 AraKolay: "Sen söyle, ben hesaplayayım", by hand against voice and photo. */
export default function PhotoQuickerScreen() {
  const { t } = useTranslation('onboarding');
  const { back, progress, advance } = useQuestion('photo-quicker');
  const caption = useProgress(400, CAPTION);
  return (
    <Screen back={back} progress={progress} footer={<Button label={t('common:actions.continue')} onPress={() => advance({})} />}>
      <ScreenTitle title={t('photoQuicker.title')} subtitle={t('photoQuicker.subtitle')} />
      <Rise style={styles.card}>
        <View style={styles.chart}>
          {BARS.map((bar) => (
            <Bar key={bar.name} icon={bar.icon} height={bar.height} quick={bar.quick} delay={bar.delay} label={t(`photoQuicker.${bar.name}`)} />
          ))}
        </View>
        <Animated.View style={[styles.caption, { opacity: caption }]}>
          <Icon name="clock" color={colors.textSoft} size={16} />
          <Text style={styles.captionText}>{t('photoQuicker.caption')}</Text>
        </Animated.View>
      </Rise>
    </Screen>
  );
}

function Bar({ icon, height, quick, delay, label }: { icon: IconName; height: number; quick: boolean; delay: number; label: string }) {
  const grown = useProgress(GROW, delay);
  // Grows from the baseline: scaled about its centre, then moved down by the missing half.
  const scaleY = grown;
  const translateY = grown.interpolate({ inputRange: [0, 1], outputRange: [height / 2, 0] });
  return (
    <View style={styles.column}>
      <Text style={[styles.label, quick && styles.labelQuick]}>{label}</Text>
      <Animated.View style={[styles.bar, { height, backgroundColor: quick ? colors.accent : colors.line, transform: [{ translateY }, { scaleY }] }]}>
        <Icon name={icon} color={quick ? colors.onAccent : colors.textSoft} size={26} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Board 146: a card padded 24 20, the bars 18 round in three equal columns 12 apart, 250 high.
  card: { gap: space.xl, paddingVertical: space.x4, paddingHorizontal: space.x3, borderRadius: radius.card, backgroundColor: colors.card, ...cardShadow },
  chart: { flexDirection: 'row', alignItems: 'flex-end', gap: space.lg, height: CHART_HEIGHT },
  column: { flex: 1, alignItems: 'center', gap: space.ml },
  label: { fontFamily: fontFamily[600], fontSize: 14, lineHeight: 18, textAlign: 'center', color: colors.text },
  labelQuick: { color: colors.accentInk },
  bar: { alignSelf: 'stretch', alignItems: 'center', justifyContent: 'flex-end', paddingBottom: space.xxl, borderRadius: radius.tile },
  caption: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm },
  captionText: { ...typography.bodySmall, color: colors.textSoft },
});
