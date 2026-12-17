// Board 01 Main: the welcome screen. Every number in the offer comes from config.ts (FR-160).
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BrandMark } from '@/components/BrandMark';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { config } from '@/lib/config';
import { formatNumber, languages } from '@/lib/format';
import { OnboardingProvider, resumeHref, useOnboarding } from '@/lib/onboardingStore';
import { colors, pills, radius, size, space, typography } from '@/theme/tokens';

/** Rows of the sample advice card (board 01). */
const ROW_HEIGHT = 36;
/** Pills are 3 by 10 points. */
const PILL_PADDING_Y = 3;

export default function Welcome() {
  return (
    <OnboardingProvider>
      <WelcomeScreen />
    </OnboardingProvider>
  );
}

function WelcomeScreen() {
  const { t, i18n } = useTranslation('welcome');
  const insets = useSafeAreaInsets();
  const { answers } = useOnboarding();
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
        <BrandMark size={28} />
        <Text style={styles.lockupText}>{config.productName}</Text>
      </View>

      <Card style={styles.card}>
        <View style={styles.cardTop}>
          <Text style={styles.meal}>{t('card.meal')}</Text>
          <Pill label={t('card.badge')} color={colors.onAccent} background={colors.accent} />
        </View>
        {rows.map((row, i) => (
          <View key={row.name} style={[styles.row, i === 0 && styles.firstRow]}>
            <Text style={styles.item}>{row.name}</Text>
            <Pill label={row.verdict} color={row.tone.color} background={row.tone.background} />
          </View>
        ))}
      </Card>

      <View style={styles.pitch}>
        <Text style={styles.title} accessibilityRole="header">
          {t('titleLead')}
          {'\n'}
          <Text style={styles.accent}>{t('titleAccent')}</Text>
        </Text>
        <Text style={styles.body}>{t('body')}</Text>
      </View>

      <View style={styles.actions}>
        <Text style={styles.offer}>
          {t('offer', {
            questions: config.signUp.questions,
            minutes: config.signUp.minutes,
            trialDays: config.trialDays,
            price: formatNumber(config.fallbackPrices.yearly, lang, 2),
            guaranteeDays: config.guaranteeDays,
          })}
        </Text>
        {/* An interrupted sign-up continues at its first unanswered question (FR-009). */}
        <Button label={t('start')} onPress={() => router.push(resumeHref(answers))} />
        <Button variant="text" label={t('signIn')} onPress={() => router.push('/(auth)/sign-in')} />
        <Text style={styles.disclaimer}>{t('disclaimer')}</Text>
      </View>
    </ScrollView>
  );
}

function Pill({ label, color, background }: { label: string; color: string; background: string }) {
  return (
    <View style={[styles.pill, { backgroundColor: background }]}>
      <Text style={[typography.label, { color }]}>{label}</Text>
    </View>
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
  accent: { color: colors.accent },
  // 15/1.5 and 13/1.5 on this board; the tokens' body and note use 1.45.
  body: { ...typography.body, lineHeight: 22.5, color: colors.textMuted },
  actions: { gap: space.md },
  offer: { ...typography.note, lineHeight: 19.5, marginBottom: space.xs, textAlign: 'center', color: colors.textSoft },
  disclaimer: { ...typography.fine, textAlign: 'center', color: colors.textMuted },
});
