// Board 38 KiloGecmisi: every weigh-in, newest first, with the change from the one before it; the
// oldest is the start. "Yeni tartı ekle" opens today's weigh-in (board 35).
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { formatNumber } from '@/lib/format';
import { useLang } from '@/lib/onboardingStore';
import { dayMonth, kgText, loadJourney, useFocusLoad } from '@/lib/progress';
import { colors, fontFamily, radius, size, space, typography } from '@/theme/tokens';

// Board 38's sizes that the tokens do not have.
const HEADER_GAP = 16;
const WEIGHT_WIDTH = 68;
const weightText = { fontFamily: fontFamily[700], fontSize: 16, lineHeight: 20 };

export default function WeightHistoryScreen() {
  const { t } = useTranslation('progress');
  const lang = useLang();
  const journey = useFocusLoad(loadJourney);
  const back = { label: t('back'), onPress: () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/progress')) };
  const footer = <Button label={t('history.add')} onPress={() => router.push('/weigh-in')} />;
  if (!journey) return <Screen back={back} title={t('history.title')} headerGap={HEADER_GAP} footer={footer}>{null}</Screen>;

  const losing = journey.active.deficitKcal >= 0;
  const rows = journey.weighIns.map((w, i) => ({ ...w, change: i === 0 ? null : w.weightKg10 - (journey.weighIns[i - 1]?.weightKg10 ?? w.weightKg10) })).reverse();
  return (
    <Screen back={back} title={t('history.title')} headerGap={HEADER_GAP} footer={footer}>
      <View style={styles.card}>
        {rows.map((row, i) => (
          <View key={row.date} style={[styles.row, i < rows.length - 1 && styles.line]} accessible>
            <Text style={styles.date}>{dayMonth(row.date, lang)}</Text>
            <View style={styles.end}>
              {row.change === null ? (
                <Text style={styles.start}>{t('history.start')}</Text>
              ) : (
                <Text style={[styles.change, (losing ? row.change < 0 : row.change > 0) && styles.toward]}>
                  {`${row.change > 0 ? '+' : ''}${formatNumber(row.change / 10, lang, 1)}`}
                </Text>
              )}
              <Text style={styles.weight}>{t('kg', { kg: kgText(row.weightKg10, lang) })}</Text>
            </View>
          </View>
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { paddingVertical: space.xxs, paddingHorizontal: space.xxl, borderWidth: 1, borderColor: colors.line, borderRadius: radius.card, backgroundColor: colors.card },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: size.listRow },
  line: { borderBottomWidth: 1, borderColor: colors.line },
  date: { ...typography.bodySmallStrong, color: colors.textMuted },
  end: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  change: { ...typography.noteStrong, color: colors.textMuted },
  toward: { color: colors.accent },
  start: { ...typography.note, fontFamily: fontFamily[500], color: colors.textMuted },
  weight: { ...weightText, minWidth: WEIGHT_WIDTH, textAlign: 'right', color: colors.text },
});
