// Board 24 Oneri2: the advice for the plate, exactly as meal-advice returned it (every total from
// the server's rules.ts), and the two ways to log it.
import { router, useIsFocused, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Enter, Grow, Pressable } from '@/components/Motion';
import { RoundButton } from '@/components/RoundButton';
import { Screen } from '@/components/Screen';
import { formatNumber } from '@/lib/format';
import { online, showOffline } from '@/lib/offlineQueue';
import { useLang } from '@/lib/onboardingStore';
import { advisedItemKcal, type AdviceItem, type EatenAs } from '@/lib/scan';
import { backToToday, currentScan, logMeal, presetScan } from '@/lib/scanFlow';
import { colors, fontFamily, pills, radius, size, space, typography } from '@/theme/tokens';

const header = { fontFamily: fontFamily[600], fontSize: 16, lineHeight: 19.2 };
const headline = { ...typography.figure, lineHeight: 29.9 };
const small = { fontSize: 12, lineHeight: 16.8 };
const macroValue = { fontFamily: fontFamily[700], fontSize: 18, lineHeight: 21.6 };
const secondary = { fontFamily: fontFamily[500], fontSize: 14, lineHeight: 18.2 };
const CARD_PADDING = 18;
const BAR = 10;
const MARKER = { width: 2, height: 18, top: -4 };
const ROW_HEIGHT = 50;
const KCAL_WIDTH = 60;
const SECONDARY_HEIGHT = 44;
/** Past this share the budget label hangs from the bar's right end instead of its marker. */
const LABEL_RIGHT_FROM = 85;
/** A box wider than "Bütçe 650", centred on the marker. */
const LABEL_BOX = 120;

const pill = (fraction: number) => (fraction === 1 ? { tone: pills.all, key: 'advice.all' } : fraction === 0 ? { tone: pills.leave, key: 'advice.leave' } : { tone: pills.half, key: 'advice.half' });

export default function AdviceScreen() {
  const { t } = useTranslation('scan');
  const lang = useLang();
  const params = useLocalSearchParams<{ preset?: string }>();
  if (__DEV__ && params.preset === 'board') presetScan();
  const [busy, setBusy] = useState<EatenAs | null>(null);
  // Coming back from the correction (board 42) renders again, with the recomputed advice.
  useIsFocused();

  const scan = currentScan();
  const advice = scan?.advice;
  if (!scan || !advice) return null;

  const n = (value: number) => formatNumber(value, lang);
  const share = (value: number) => (advice.plate_kcal > 0 ? Math.min(100, Math.max(0, (value / advice.plate_kcal) * 100)) : 0);
  const budgetAt = share(advice.budget_kcal);

  const log = async (eaten: EatenAs) => {
    setBusy(eaten);
    try {
      const over = await logMeal(eaten, lang);
      // Back to Today, which shows the logged meal; nothing interrupts the user after logging
      // (FR-176) unless the day went over its target (FR-026).
      if (!over) return backToToday();
      const { meal, date, plate, total } = over;
      router.push({ pathname: '/scan/over-target', params: { meal, date, plate: String(plate), total: String(total), over: String(over.over) } });
    } catch (error) {
      if (!(await online())) showOffline(true);
      else console.warn('meal not logged', error);
    } finally {
      setBusy(null);
    }
  };

  return (
    <Screen
      footer={
        <View style={styles.actions}>
          {/* Pinned with the buttons, so the day's result is read without scrolling (D25). */}
          <Text style={styles.leftAfter}>{t('advice.leftAfter', { kcal: n(advice.left_after_kcal) })}</Text>
          <Button label={t('advice.ateAdvised')} loading={busy === 'advised'} disabled={busy !== null} onPress={() => void log('advised')} />
          <View style={styles.row2}>
            <Pressable
              onPress={() => void log('all')}
              disabled={busy !== null}
              accessibilityRole="button"
              accessibilityState={{ busy: busy === 'all' }}
              style={[styles.secondary, styles.ateAll]}
            >
              <Text style={[styles.secondaryText, styles.text]}>{t('advice.ateAll')}</Text>
            </Pressable>
            <Pressable
              onPress={() => router.push('/scan/fix')}
              disabled={busy !== null}
              accessibilityRole="button"
              style={[styles.secondary]}
            >
              <Text style={[styles.secondaryText, styles.accent]}>{t('advice.fix')}</Text>
            </Pressable>
          </View>
        </View>
      }
    >
      <View style={styles.column}>
        <View style={styles.header}>
          <RoundButton icon="back" label={t('back')} onPress={() => router.back()} />
          <Text style={styles.headerTitle} accessibilityRole="header">
            {advice.title}
          </Text>
          {/* No clock: the phone shows the time (D139); the space keeps the title centred. */}
          <View style={styles.spacer} />
        </View>

        <View style={[styles.card, styles.adviceCard]}>
          <View style={styles.adviceText}>
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{t('advice.badge')}</Text>
            </View>
            <Text style={styles.headline}>{advice.headline}</Text>
            <Text style={styles.explanation}>{advice.explanation}</Text>
          </View>
          <View
            style={styles.bar}
            accessible
            accessibilityLabel={t('advice.bar', { advised: n(advice.advised_kcal), budget: n(advice.budget_kcal), plate: n(advice.plate_kcal) })}
          >
            <View style={styles.labelRow}>
              <View style={budgetAt > LABEL_RIGHT_FROM ? styles.labelEnd : [styles.labelAt, { left: `${budgetAt}%` }]}>
                <Text style={styles.budgetLabel} numberOfLines={1}>
                  {t('advice.budget', { kcal: n(advice.budget_kcal) })}
                </Text>
              </View>
            </View>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${share(advice.advised_kcal)}%` }]} />
              <View style={[styles.marker, { left: `${budgetAt}%` }]} />
            </View>
            <View style={styles.legend}>
              <Text style={[styles.legendText, styles.advised]}>{t('advice.advised', { kcal: n(advice.advised_kcal) })}</Text>
              <Text style={styles.legendText}>{t('advice.plate', { kcal: n(advice.plate_kcal) })}</Text>
            </View>
          </View>
        </View>

        <View style={[styles.card, styles.items]}>
          {advice.items.map((item, i) => (
            <ItemRow key={`${item.name}-${i}`} item={item} index={i} last={i === advice.items.length - 1} n={n} />
          ))}
        </View>

        <View style={styles.macros}>
          {(['protein', 'carbs', 'fat'] as const).map((macro) => (
            <View key={macro} style={styles.macro}>
              <Text style={[styles.macroValue, { color: colors[macro] }]}>{t('advice.grams', { grams: n(advice.macros_advised[`${macro}_g`]) })}</Text>
              <Text style={styles.macroLabel}>{t(`advice.${macro}`)}</Text>
            </View>
          ))}
        </View>

      </View>
    </Screen>
  );
}

/** One food of the plate; the rows enter one after another and each chip grows in after its row (D131). */
function ItemRow({ item, index, last, n }: { item: AdviceItem; index: number; last: boolean; n: (value: number) => string }) {
  const { t } = useTranslation('scan');
  const { tone, key } = pill(item.advised_fraction);
  return (
    <Enter index={index} style={[styles.item, !last && styles.itemLine]}>
      <View style={styles.itemText}>
        <Text style={styles.itemName}>{item.name}</Text>
        <Text style={styles.itemPortion}>
          {item.advised_fraction === 1 ? item.portion_label : t('advice.whole', { portion: item.portion_label, kcal: n(item.kcal) })}
        </Text>
      </View>
      <View style={styles.itemEnd}>
        <Grow index={index + 1} style={[styles.pill, { backgroundColor: tone.background }]}>
          <Text style={[styles.pillText, { color: tone.color }]}>{t(key)}</Text>
        </Grow>
        <Text style={styles.itemKcal}>{t('advice.kcal', { kcal: n(advisedItemKcal(item)) })}</Text>
      </View>
    </Enter>
  );
}

const styles = StyleSheet.create({
  column: { gap: space.lg },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: size.touch },
  headerTitle: { ...header, flexShrink: 1, color: colors.text },
  spacer: { width: size.touch },
  card: { borderWidth: 1, borderColor: colors.line, borderRadius: radius.card, backgroundColor: colors.card },
  adviceCard: { gap: space.xl, padding: CARD_PADDING },
  adviceText: { gap: space.sm },
  badge: { alignSelf: 'flex-start', paddingVertical: 3, paddingHorizontal: space.ml, borderRadius: radius.pill, backgroundColor: colors.accent },
  badgeText: { ...typography.label, color: colors.onAccent },
  headline: { ...headline, color: colors.text },
  explanation: { ...typography.bodySmall, color: colors.textMuted },
  bar: { gap: space.sm },
  labelRow: { height: 16 },
  labelAt: { position: 'absolute', width: LABEL_BOX, marginLeft: -LABEL_BOX / 2, alignItems: 'center' },
  labelEnd: { position: 'absolute', right: 0 },
  budgetLabel: { ...typography.label, lineHeight: 16, color: colors.text },
  track: { height: BAR, borderRadius: radius.pill, backgroundColor: colors.line },
  fill: { height: BAR, borderRadius: radius.pill, backgroundColor: colors.accent },
  marker: { position: 'absolute', ...MARKER, marginLeft: -MARKER.width / 2, borderRadius: 2, backgroundColor: colors.text },
  legend: { flexDirection: 'row', justifyContent: 'space-between', gap: space.md },
  legendText: { ...small, fontFamily: fontFamily[500], color: colors.textMuted },
  advised: { fontFamily: fontFamily[600], color: colors.accentInk },
  items: { paddingVertical: space.xs, paddingHorizontal: space.xxl },
  item: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.lg, minHeight: ROW_HEIGHT },
  itemLine: { borderBottomWidth: 1, borderColor: colors.line },
  itemText: { flexShrink: 1, gap: space.hair },
  itemName: { ...typography.itemTitle, lineHeight: 18.2, color: colors.text },
  itemPortion: { ...small, fontFamily: fontFamily[400], lineHeight: 15.6, color: colors.textMuted },
  itemEnd: { flexDirection: 'row', alignItems: 'center', gap: space.ml, flexShrink: 0 },
  pill: { paddingVertical: 3, paddingHorizontal: space.ml, borderRadius: radius.pill },
  pillText: typography.label,
  itemKcal: { ...typography.itemTitle, minWidth: KCAL_WIDTH, textAlign: 'right', color: colors.text },
  macros: { flexDirection: 'row', gap: space.md },
  macro: {
    flex: 1,
    gap: space.xxs,
    paddingVertical: space.ml,
    paddingHorizontal: space.lg,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.control,
    backgroundColor: colors.card,
  },
  macroValue: macroValue,
  macroLabel: { ...typography.caption, color: colors.textMuted },
  // 12 points from the macro cells and from the button, as the board's column spaces them.
  leftAfter: { ...small, fontFamily: fontFamily[500], marginBottom: space.xs, textAlign: 'center', color: colors.textMuted },
  actions: { gap: space.md, paddingTop: space.lg },
  row2: { flexDirection: 'row', gap: space.md },
  secondary: { flex: 1, height: SECONDARY_HEIGHT, alignItems: 'center', justifyContent: 'center', borderRadius: radius.controlSmall },
  ateAll: { borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card },
  secondaryText: secondary,
  text: { color: colors.text },
  accent: { color: colors.accentInk },
});
