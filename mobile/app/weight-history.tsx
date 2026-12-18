// Board 38 KiloGecmisi: every weigh-in, newest first, with the change from the one before it; the
// oldest is the start. "Yeni tartı ekle" opens today's weigh-in (board 35). A tap on any row but
// the start asks board 118 TartiSil and deletes it (D55: a plan changed at that weigh-in stays;
// the database keeps the first one in any case). Progress reloads on focus.
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { Screen } from '@/components/Screen';
import { formatNumber, formatWeight, shownWeight } from '@/lib/format';
import { useLang } from '@/lib/onboardingStore';
import { dayMonth, loadJourney, useFocusLoad } from '@/lib/progress';
import type { Point } from '@/lib/progressView';
import { supabase } from '@/lib/supabase';
import { colors, fontFamily, radius, size, space, typography } from '@/theme/tokens';

// Board 38's sizes that the tokens do not have.
const HEADER_GAP = 16;
const WEIGHT_WIDTH = 68;
const weightText = { fontFamily: fontFamily[700], fontSize: 16, lineHeight: 20 };

export default function WeightHistoryScreen() {
  const { t } = useTranslation('progress');
  const lang = useLang();
  const journey = useFocusLoad(loadJourney);
  const [asking, setAsking] = useState<Point | null>(null);
  /** Deleted here, hidden at once; shown again if the server refused. */
  const [removed, setRemoved] = useState<string[]>([]);
  const back = { label: t('back'), onPress: () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/progress')) };
  const footer = <Button label={t('history.add')} onPress={() => router.push('/weigh-in')} />;
  if (!journey) return <Screen back={back} title={t('history.title')} headerGap={HEADER_GAP} footer={footer}>{null}</Screen>;

  const losing = journey.active.deficitKcal >= 0;
  const units = journey.units;
  const kept = journey.weighIns.filter((w) => !removed.includes(w.date));
  // The change between the weights as shown (kg or lb), so each row adds up with the one before.
  const shown = (w: Point | undefined) => shownWeight(w?.weightKg10 ?? 0, units);
  const rows = kept.map((w, i) => ({ ...w, change: i === 0 ? null : Math.round((shown(w) - shown(kept[i - 1])) * 10) / 10 })).reverse();
  const remove = async (entry: Point) => {
    setAsking(null);
    setRemoved((r) => [...r, entry.date]);
    const { error } = await supabase.from('weigh_ins').delete().eq('local_date', entry.date);
    if (error) setRemoved((r) => r.filter((d) => d !== entry.date));
  };
  return (
    <Screen back={back} title={t('history.title')} headerGap={HEADER_GAP} footer={footer}>
      <View style={styles.card}>
        {rows.map((row, i) => (
          <Pressable
            key={row.date}
            onPress={row.change === null ? undefined : () => setAsking(row)}
            disabled={row.change === null}
            accessibilityRole={row.change === null ? undefined : 'button'}
            accessibilityHint={row.change === null ? undefined : t('history.deleteHint')}
            style={({ pressed }) => [styles.row, i < rows.length - 1 && styles.line, pressed && styles.pressed]}
          >
            <Text style={styles.date}>{dayMonth(row.date, lang)}</Text>
            <View style={styles.end}>
              {row.change === null ? (
                <Text style={styles.start}>{t('history.start')}</Text>
              ) : (
                <Text style={[styles.change, (losing ? row.change < 0 : row.change > 0) && styles.toward]}>
                  {`${row.change > 0 ? '+' : ''}${formatNumber(row.change, lang, 1)}`}
                </Text>
              )}
              <Text style={styles.weight}>{formatWeight(row.weightKg10, units, lang)}</Text>
            </View>
          </Pressable>
        ))}
      </View>
      <ConfirmDialog
        visible={asking !== null}
        title={t('history.delete.title')}
        message={asking ? t('history.delete.message', { date: dayMonth(asking.date, lang), kg: formatWeight(asking.weightKg10, units, lang) }) : ''}
        actions={[
          { label: t('history.delete.cancel'), onPress: () => setAsking(null), preferred: true },
          { label: t('history.delete.confirm'), onPress: () => asking && void remove(asking), tone: 'destructive' },
        ]}
        onDismiss={() => setAsking(null)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { paddingVertical: space.xxs, paddingHorizontal: space.xxl, borderWidth: 1, borderColor: colors.line, borderRadius: radius.card, backgroundColor: colors.card },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: size.listRow },
  line: { borderBottomWidth: 1, borderColor: colors.line },
  pressed: { opacity: 0.8 },
  date: { ...typography.bodySmallStrong, color: colors.textMuted },
  end: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  change: { ...typography.noteStrong, color: colors.textMuted },
  toward: { color: colors.accent },
  start: { ...typography.note, fontFamily: fontFamily[500], color: colors.textMuted },
  weight: { ...weightText, minWidth: WEIGHT_WIDTH, textAlign: 'right', color: colors.text },
});
