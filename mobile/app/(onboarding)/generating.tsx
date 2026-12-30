import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Pop, useProgress } from '@/components/Onboarding';
import { Screen } from '@/components/Screen';
import { hrefOf, useOnboarding } from '@/lib/onboardingStore';
import { cardShadow, colors, fontFamily, radius, size, space, typography } from '@/theme/tokens';

/** Board 153: the percentage counts to 100 in 5 s, linear; the five lines tick at these times (ms). */
const DURATION = 5000;
const LINES = [
  { key: 'kcal', at: 600 },
  { key: 'pace', at: 1600 },
  { key: 'macros', at: 2600 },
  { key: 'meals', at: 3600 },
  { key: 'notes', at: 4600 },
] as const;
/** A list user's day is their dietitian's list (D155 (1)): no target is worked out, so the lines say what the list is read with. */
const LIST_KEYS = ['answers', 'health', 'photo', 'meals', 'notes'] as const;
/** The board's top and bottom blocks sit 120 in from the screen's padding. */
const INSET = 120;
const BAR = 8;

/**
 * Board 153 Hazirlaniyor: no back button, no progress bar. The plan is computed on the phone by the
 * rules module (plan-ready.tsx); this screen only shows the work and moves on to board 18 by itself
 * at 100 %. With Reduce Motion it shows the end and moves on at once.
 */
export default function GeneratingScreen() {
  const { t } = useTranslation('onboarding');
  const list = useOnboarding().answers.dietitianList === true;
  const done = useProgress(DURATION, 0, Easing.linear, false);
  const [percent, setPercent] = useState(0);
  useEffect(() => {
    const id = done.addListener(({ value }) => setPercent(Math.floor(value * 100)));
    return () => done.removeListener(id);
  }, [done]);
  useEffect(() => {
    if (percent >= 100) router.replace(hrefOf('plan-ready'));
  }, [percent]);
  return (
    <Screen>
      <View style={styles.page}>
        <View style={styles.top} accessible accessibilityRole="progressbar" accessibilityLabel={t('generating.title')} accessibilityValue={{ min: 0, max: 100, now: percent }}>
          <Text style={styles.percent}>{t('generating.percent', { n: percent })}</Text>
          <Text style={styles.title} accessibilityRole="header">
            {t('generating.title')}
          </Text>
          <View style={styles.track}>
            <Animated.View style={[styles.fill, { width: done.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]} />
          </View>
          <Text style={styles.text}>{t(list ? 'generating.listText' : 'generating.text')}</Text>
        </View>
        <View style={styles.card}>
          <Text style={styles.cardTitle}>{t('generating.card')}</Text>
          {LINES.map(({ key, at }, i) => (
            <Line key={key} label={t(list ? `generating.listLines.${LIST_KEYS[i]}` : `generating.lines.${key}`)} at={at} ticked={percent * (DURATION / 100) >= at} />
          ))}
        </View>
      </View>
    </Screen>
  );
}

/** A line of the checklist: an empty ring until `at`, then the lime check pops in and the text brightens. */
function Line({ label, at, ticked }: { label: string; at: number; ticked: boolean }) {
  return (
    <View style={styles.line} accessibilityState={{ checked: ticked }}>
      <View style={styles.ring}>
        <Pop delay={at} style={styles.tick}>
          <Icon name="check" color={colors.onAccent} size={14} strokeWidth={3} />
        </Pop>
      </View>
      <Text style={[styles.lineText, !ticked && styles.lineDim]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  // The top block INSET under the screen's top, the card INSET above its bottom (board 153).
  page: { flex: 1, justifyContent: 'space-between' },
  top: { alignItems: 'center', gap: 18, marginTop: INSET },
  // Board 153: 64/1/700 tabular; 24/1.25/700; a bar 8 high; 14 grey.
  percent: { fontFamily: fontFamily[700], fontSize: 64, lineHeight: 64, letterSpacing: -2.56, fontVariant: ['tabular-nums'], color: colors.text },
  title: { fontFamily: fontFamily[700], fontSize: 24, lineHeight: 30, letterSpacing: -0.48, textAlign: 'center', color: colors.text },
  track: { alignSelf: 'stretch', height: BAR, borderRadius: radius.pill, backgroundColor: colors.line, overflow: 'hidden' },
  fill: { height: BAR, borderRadius: radius.pill, backgroundColor: colors.accent },
  text: { ...typography.bodySmall, color: colors.textMuted },
  card: { gap: space.xl, padding: space.x3, marginBottom: INSET, borderRadius: radius.card, backgroundColor: colors.card, ...cardShadow },
  cardTitle: { ...typography.button, fontSize: 15, color: colors.text },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  ring: { width: size.radio, height: size.radio, borderWidth: size.borderSelected, borderColor: colors.lineStrong, borderRadius: radius.pill },
  tick: { position: 'absolute', top: -size.borderSelected, left: -size.borderSelected, width: size.radio, height: size.radio, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: colors.accent },
  lineText: { ...typography.body, lineHeight: 21, color: colors.text },
  lineDim: { opacity: 0.4 },
});
