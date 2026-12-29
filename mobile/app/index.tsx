// Board 01 Main: the welcome screen. Every number in the offer comes from config.ts (FR-160).
// D132: the mark is sign-up's character; it drops in and blinks, the card's rows arrive one by
// one with their chips growing in, then the headline, the texts and the buttons, all within about
// 1.4 s. Only opacity and transform move: everything is mounted, and tappable, from the first frame.
import { router } from 'expo-router';
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, ScrollView, StyleSheet, Text, useAnimatedValue, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Card } from '@/components/Card';
import { Character, type CharacterHandle } from '@/components/Character';
import { Enter, Grow, Pressable } from '@/components/Motion';
import { config } from '@/lib/config';
import { formatNumber, languages } from '@/lib/format';
import { useReduceMotion } from '@/lib/motion';
import { hrefOf } from '@/lib/onboardingStore';
import { easeIn, easeOut, motion } from '@/theme/motion';
import { colors, pills, radius, size, space, typography } from '@/theme/tokens';

/** Rows of the sample advice card (board 01). */
const ROW_HEIGHT = 36;
/** Pills are 3 by 10 points. */
const PILL_PADDING_Y = 3;
const timing = motion.welcome;

export default function Welcome() {
  const { t, i18n } = useTranslation('welcome');
  const insets = useSafeAreaInsets();
  const lang = languages.find((l) => l === i18n.language) ?? 'tr';

  const rows = [
    { name: t('card.kebab'), verdict: t('card.all'), tone: pills.all },
    { name: t('card.bulgur'), verdict: t('card.half'), tone: pills.half },
    { name: t('card.lavash'), verdict: t('card.leave'), tone: pills.leave },
  ];

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + size.screenTopWide, paddingBottom: Math.max(insets.bottom, size.screenBottom) },
      ]}
      showsVerticalScrollIndicator={false}
      alwaysBounceVertical={false}
    >
      <View style={styles.lockup} accessibilityRole="header">
        <DroppingMark />
        <Enter>
          <Text style={styles.lockupText}>{config.productName}</Text>
        </Enter>
      </View>

      <Enter delay={timing.rows}>
        <Card style={styles.card}>
          <View style={styles.cardTop}>
            <Text style={styles.meal}>{t('card.meal')}</Text>
            <Pill label={t('card.badge')} color={colors.onAccent} background={colors.accent} delay={timing.rows + timing.chip} />
          </View>
          {rows.map((row, i) => {
            const at = timing.rows + (i + 1) * timing.rowStep;
            return (
              <Enter key={row.name} delay={at} style={[styles.row, i === 0 && styles.firstRow]}>
                <Text style={styles.item}>{row.name}</Text>
                <Pill label={row.verdict} color={row.tone.color} background={row.tone.background} delay={at + timing.chip} />
              </Enter>
            );
          })}
        </Card>
      </Enter>

      <View style={styles.pitch}>
        <Enter delay={timing.headline}>
          <Text style={styles.title} accessibilityRole="header">
            {t('titleLead')}
            {'\n'}
            <Text style={styles.accent}>{t('titleAccent')}</Text>
          </Text>
        </Enter>
        <Enter delay={timing.text}>
          <Text style={styles.body}>{t('body')}</Text>
        </Enter>
      </View>

      <Enter delay={timing.actions} style={styles.actions}>
        <Text style={styles.offer}>
          {t('offer', {
            questions: config.signUp.questions,
            minutes: config.signUp.minutes,
            trialDays: config.trialDays,
            price: formatNumber(config.fallbackPrices.yearly, lang, 2),
            guaranteeDays: config.guaranteeDays,
          })}
        </Text>
        {/* D133: "Başla" always opens question 1; earlier answers show filled in on each question. */}
        <View style={styles.buttons}>
          <Action label={t('signIn')} flex={lang === 'tr' ? 1 : 1.4} onPress={() => router.push('/(auth)/sign-in')} />
          <Action primary label={t('start')} flex={1.4} onPress={() => router.push(hrefOf('sex'))} />
        </View>
        <Text style={styles.disclaimer}>{t('disclaimer')}</Text>
      </Enter>
    </ScrollView>
  );
}

/** One of board 01's two side-by-side buttons: 52 high, 16/600, no side padding on the board (8 here,
 * so that a longer label never touches the edge). Board widths are 1 to 1.4; "Ich habe ein Konto"
 * does not fit in the narrow one without wrapping, so outside Turkish the two are equally wide
 * (the Button component pads 16 a side and has no flex, so it cannot be used here). */
function Action({ label, primary = false, flex, onPress }: { label: string; primary?: boolean; flex: number; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={[styles.action, primary ? styles.primary : styles.secondary, { flex }]}
    >
      <Text style={[typography.button, styles.actionLabel, { color: primary ? colors.onAccent : colors.text }]}>{label}</Text>
    </Pressable>
  );
}

/** The logo's mark as the character: it drops in with one soft bounce, then blinks (D132). */
function DroppingMark() {
  const still = useReduceMotion();
  const mark = useRef<CharacterHandle>(null);
  const y = useAnimatedValue(still ? 0 : -motion.character.drop.from);
  useEffect(() => {
    if (still) {
      y.setValue(0);
      return;
    }
    const { duration, from, bounce, bounceDuration } = motion.character.drop;
    const to = (toValue: number, ms: number, easing: (t: number) => number) =>
      Animated.timing(y, { toValue, duration: ms, easing, useNativeDriver: true });
    y.setValue(-from);
    const drop = Animated.sequence([to(0, duration, easeIn), to(-bounce, bounceDuration, easeOut), to(0, bounceDuration, easeIn)]);
    drop.start(({ finished }) => finished && mark.current?.blink());
    return () => drop.stop();
  }, [still, y]);
  const opacity = y.interpolate({ inputRange: [-motion.character.drop.from, -motion.character.drop.from / 2, 0], outputRange: [0, 1, 1] });
  return (
    <Animated.View style={{ opacity, transform: [{ translateY: y }] }}>
      <Character ref={mark} size={28} />
    </Animated.View>
  );
}

function Pill({ label, color, background, delay }: { label: string; color: string; background: string; delay: number }) {
  return (
    <Grow delay={delay} style={[styles.pill, { backgroundColor: background }]}>
      <Text style={[typography.label, { color }]}>{label}</Text>
    </Grow>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  // The board's `justify-content: space-between`; when the blocks do not fit, they scroll.
  content: { flexGrow: 1, justifyContent: 'space-between', gap: space.xxl, paddingHorizontal: size.screenSideWide },
  lockup: { flexDirection: 'row', alignItems: 'center', gap: space.ml },
  lockupText: { ...typography.lockup, color: colors.text },
  card: { gap: space.lg },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  meal: { ...typography.itemTitle, flexShrink: 1, color: colors.text },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md, minHeight: ROW_HEIGHT },
  firstRow: { borderTopWidth: 1, borderColor: colors.line, paddingTop: space.xs },
  item: { ...typography.bodySmallStrong, flexShrink: 1, color: colors.text },
  pill: { paddingVertical: PILL_PADDING_Y, paddingHorizontal: space.ml, borderRadius: radius.pill },
  pitch: { gap: space.lg },
  title: { ...typography.display, color: colors.text },
  accent: { color: colors.accentInk },
  // 15/1.5 and 13/1.5 on this board; the tokens' body and note use 1.45.
  body: { ...typography.body, lineHeight: 22.5, color: colors.textMuted },
  actions: { gap: space.md },
  buttons: { flexDirection: 'row', gap: space.ml },
  action: { minHeight: size.button, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.md, borderRadius: radius.control },
  primary: { backgroundColor: colors.accent },
  secondary: { borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card },
  actionLabel: { textAlign: 'center' },
  offer: { ...typography.note, lineHeight: 19.5, marginBottom: space.xs, textAlign: 'center', color: colors.textSoft },
  disclaimer: { ...typography.fine, textAlign: 'center', color: colors.textMuted },
});
