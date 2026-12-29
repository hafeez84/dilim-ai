// Board 109 Garanti: the result guarantee's conditions before purchase (FR-183, FR-184), with the
// figures of the user's own plan from rules.ts `guarantee`. Opened from the trial screen and from
// "Koşulları gör" on the guarantee status (boards 110 to 115).
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { Screen } from '@/components/Screen';
import { formatWeight, type Units } from '@/lib/format';
import { useLang } from '@/lib/onboardingStore';
import { guaranteePromise, type Goal } from '@/lib/purchases';
import { PARAMS } from '@/lib/rules';
import { colors, radius, size, space, typography } from '@/theme/tokens';

const TITLE = { ...typography.figure, lineHeight: 29.9 };
const reading = { ...typography.body, lineHeight: 22.5 };
const small = { ...typography.note, lineHeight: 19.5 };

const back = () => (router.canGoBack() ? router.back() : router.replace('/paywall'));

export default function GuaranteeTermsScreen() {
  const { t } = useTranslation('guarantee');
  const lang = useLang();
  const [promise, setPromise] = useState<{ goal: Goal; units: Units; predictedKg: number; thresholdKg: number } | null>(null);
  const g = PARAMS.guarantee;

  useEffect(() => {
    guaranteePromise().then(setPromise, () => undefined); // without a plan the card waits
  }, []);

  return (
    <Screen back={{ label: t('common:actions.back'), onPress: back }} headerGap={space.xxl} footer={<Button label={t('terms.ok')} onPress={back} />}>
      <View style={styles.top}>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{t('terms.badge')}</Text>
        </View>
        <Text style={styles.title} accessibilityRole="header">
          {t('terms.title', { days: g.days })}
          {'\n'}
          <Text style={styles.accent}>{t('terms.titleAccent')}</Text>
        </Text>
        <View style={styles.card}>
          <Text style={styles.heading}>{t('terms.yourPart')}</Text>
          {[t('terms.logMeals', { days: g.days, logged: g.minLoggedDays }), t('terms.weighIn')].map((line) => (
            <View key={line} style={styles.line}>
              <Icon name="check" color={colors.accentInk} size={size.icon} />
              <Text style={styles.lineText}>{line}</Text>
            </View>
          ))}
        </View>
        <View style={styles.card}>
          <Text style={styles.heading}>{t('terms.ourPromise')}</Text>
          {promise && (
            <Text style={styles.promise}>
              {/* Weights in the user's units (board 59); Turkish puts a different ending after "lb". */}
              {t(`terms.promise.${promise.goal}${promise.units === 'imperial' ? '_imperial' : ''}`, {
                days: g.days,
                predicted: formatWeight(Math.round(promise.predictedKg * 10), promise.units, lang),
                threshold: formatWeight(Math.round(promise.thresholdKg * 10), promise.units, lang),
              })}
            </Text>
          )}
        </View>
        <Text style={styles.note}>{t('terms.when', { from: g.days, until: g.claimUntilDay })}</Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { gap: space.xxl },
  badge: { alignSelf: 'flex-start', paddingVertical: 3, paddingHorizontal: space.ml, borderRadius: radius.pill, backgroundColor: colors.accent },
  badgeText: { ...typography.label, color: colors.onAccent },
  title: { ...TITLE, color: colors.text },
  accent: { color: colors.accentInk },
  card: { gap: space.lg, padding: space.xxl, borderWidth: 1, borderColor: colors.line, borderRadius: radius.card, backgroundColor: colors.card },
  heading: { ...typography.noteStrong, color: colors.textMuted },
  line: { flexDirection: 'row', alignItems: 'flex-start', gap: space.lg },
  lineText: { ...typography.bodyStrong, flexShrink: 1, color: colors.text },
  promise: { ...reading, color: colors.textReading },
  note: { ...small, color: colors.textMuted },
});
