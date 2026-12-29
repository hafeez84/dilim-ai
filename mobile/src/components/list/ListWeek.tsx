import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { IconButton } from '@/components/list/IconButton';
import { Pressable } from '@/components/Motion';
import { Sheet } from '@/components/Sheet';
import { dayRange } from '@/lib/dietitianList';
import { capitalized } from '@/lib/foodList';
import { formatLongDate, formatNumber } from '@/lib/format';
import { leaveList, loadListDay, type ListDayData, type StoredList } from '@/lib/list';
import { allFixed, clock, foldOptions, listWeek, optionDays, trOf, weekCounts } from '@/lib/listView';
import { useLang } from '@/lib/onboardingStore';
import type { IsoDate } from '@/lib/rules';
import { cardShadow, colors, fontFamily, radius, size, space, typography } from '@/theme/tokens';

const NAME_WIDTH = 70;
const DOT = 9;
/** Foods named in a slot's summary before "…" (board 177). */
const SUMMARY_FOODS = 3;

/**
 * Board 177 ListeHafta, the "Listem" tab instead of the weekly menu (D152): the list's slots with
 * their options and calories, this week's count for options with a frequency, the dietitian's notes,
 * a new list (board 170) and the way back to the Dilim AI plan (board 178).
 */
export function ListWeek({ list, today }: { list: StoredList; today: IsoDate }) {
  const { t } = useTranslation('list');
  const lang = useLang();
  const insets = useSafeAreaInsets();
  const [data, setData] = useState<ListDayData | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [busy, setBusy] = useState(false);
  const week = listWeek(list.confirmed_at.slice(0, 10), today);
  useEffect(() => {
    void loadListDay(list, week.start, today)
      .then(setData)
      .catch(() => undefined);
  }, [list, week.start, today]);

  const number = (n: number) => formatNumber(n, lang);
  const dayMonth = (iso: string) => formatLongDate(iso, lang).replace(/ \d{4}$/, '');
  const range = week.start.slice(0, 7) === week.end.slice(0, 7) ? `${Number(week.start.slice(8))}–${dayMonth(week.end)}` : `${dayMonth(week.start)}–${dayMonth(week.end)}`;
  const kcal = dayRange(list.slots);
  const subtitle = t(list.week ? 'week.subtitleWeek' : 'week.subtitle', { week: list.week, range, min: number(kcal.min), max: number(kcal.max) });
  const meals = list.slots.map((slot, s) => ({ slot, s })).filter(({ slot }) => slot.kind !== null && slot.options.length > 0);
  const counts = data ? weekCounts(list.slots, data.meals, week.start, today) : null;

  const summary = (slot: StoredList['slots'][number]) => {
    const shown = foldOptions(slot);
    if (slot.options.length === 1) {
      const text = slot.options[0]!.items.map((i) => i.text).join(', ');
      return allFixed(slot.options[0]!) ? t('week.fixed', { text }) : text;
    }
    if (shown.length === 2 && slot.options.every((o) => o.items.length === 1)) {
      const [a, b] = slot.options.map((o) => o.items[0]!.name);
      return t('week.or', { first: capitalized(a ?? ''), second: b ?? '' });
    }
    const names = slot.options[0]!.items.map((i) => i.name);
    const foods = names.slice(0, SUMMARY_FOODS).join(', ') + (names.length > SUMMARY_FOODS ? '…' : '');
    return t('week.options', { count: shown.length, foods });
  };
  const kcalOf = (slot: StoredList['slots'][number]) => {
    const all = slot.options.map((o) => o.kcal);
    const [low, high] = [Math.min(...all), Math.max(...all)];
    return low === high ? number(low) : `${number(low)}–${number(high)}`;
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={[styles.content, { paddingTop: insets.top + size.screenTop }]} showsVerticalScrollIndicator={false}>
      <View style={styles.heading}>
        <Text style={styles.title} accessibilityRole="header">
          {t('week.title')}
        </Text>
        <Text style={styles.subtitle}>{subtitle}</Text>
      </View>

      <View style={styles.table}>
        {meals.map(({ slot, s }, i) => (
          <View key={s} style={[styles.row, i < meals.length - 1 && styles.rowLine]}>
            <View style={styles.name}>
              <Text style={styles.slotName}>{slot.title.replace(/^Ara öğün/iu, 'Ara')}</Text>
              {slot.start && <Text style={styles.time}>{clock(slot.start)}</Text>}
            </View>
            <Text style={styles.summary} numberOfLines={1}>
              {summary(slot)}
            </Text>
            <Text style={styles.kcal}>{kcalOf(slot)}</Text>
          </View>
        ))}
      </View>

      {meals
        .filter(({ slot }) => slot.options.some((o) => optionDays(o) !== null))
        .map(({ slot, s }) => (
          <View key={s} style={styles.card}>
            <Text style={styles.cardTitle}>{t('week.thisWeek', { slot: slot.title })}</Text>
            {slot.options.map((option, o) => {
              const days = optionDays(option);
              if (days === null) return null;
              const eaten = Math.min(days, counts?.[s]?.[o] ?? 0);
              return (
                <View key={o} style={styles.weekRow}>
                  <Text style={styles.weekName}>{t('today.option', { n: o + 1 })}</Text>
                  <View style={styles.dots}>
                    {Array.from({ length: days }, (_, d) => (
                      <View key={d} style={[styles.dot, d < eaten ? styles.dotOn : styles.dotOff]} />
                    ))}
                  </View>
                  <Text style={styles.weekCount}>{t('week.count', { days, count: lang === 'tr' ? trOf(eaten) : eaten })}</Text>
                </View>
              );
            })}
          </View>
        ))}

      {list.notes.length > 0 && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>{t('week.notes')}</Text>
          <Text style={styles.notes}>{list.notes.join(' · ')}</Text>
        </View>
      )}

      <View style={styles.actions}>
        <View style={styles.upload}>
          <IconButton icon="camera" variant="secondary" iconColor={colors.accentInk} label={t('week.upload')} onPress={() => router.push('/list/camera')} />
        </View>
        <Pressable onPress={() => setLeaving(true)} accessibilityRole="button" style={styles.leave}>
          <Text style={styles.leaveText}>{t('week.leave')}</Text>
        </Pressable>
      </View>

      <Sheet visible={leaving} onClose={() => setLeaving(false)} title={t('leave.title')} message={t('leave.text')} gap={space.xxl}>
        <View style={styles.sheetActions}>
          <Button
            label={t('leave.confirm')}
            loading={busy}
            onPress={() => {
              setBusy(true);
              void leaveList(list.id)
                .then(() => {
                  setLeaving(false);
                  router.push('/profile/personal?edit=goal');
                })
                .finally(() => setBusy(false));
            }}
          />
          <Button variant="text" label={t('leave.cancel')} onPress={() => setLeaving(false)} />
        </View>
      </Sheet>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { gap: space.lg, paddingHorizontal: size.screenSide, paddingBottom: space.lg },
  heading: { gap: space.xs },
  title: { ...typography.greeting, color: colors.text },
  subtitle: { ...typography.note, lineHeight: 18.2, color: colors.textMuted },
  table: { paddingVertical: space.xxs, paddingHorizontal: space.xxl, borderRadius: radius.card, backgroundColor: colors.card, ...cardShadow },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.lg, minHeight: 48, paddingVertical: space.xs },
  rowLine: { borderBottomWidth: 1, borderBottomColor: colors.line },
  name: { width: NAME_WIDTH, gap: 1 },
  slotName: { ...typography.itemTitle, color: colors.text },
  time: { ...typography.fine, lineHeight: 16, color: colors.textMuted },
  summary: { ...typography.note, flex: 1, color: colors.textSoft },
  kcal: { ...typography.noteStrong, color: colors.text },
  card: { gap: space.xs, paddingVertical: space.lg, paddingHorizontal: space.xxl, borderRadius: radius.card, backgroundColor: colors.card, ...cardShadow },
  cardTitle: { ...typography.buttonSecondary, paddingBottom: space.xxs, color: colors.text },
  weekRow: { flexDirection: 'row', alignItems: 'center', gap: space.lg, minHeight: 36 },
  weekName: { ...typography.bodySmall, flex: 1, color: colors.text },
  dots: { flexDirection: 'row', gap: space.xs },
  dot: { width: DOT, height: DOT, borderRadius: radius.pill },
  dotOn: { backgroundColor: colors.accent },
  dotOff: { borderWidth: 1.5, borderColor: colors.lineStrong },
  weekCount: { ...typography.note, minWidth: 90, textAlign: 'right', color: colors.textMuted },
  notes: { ...typography.bodySmall, color: colors.textSoft },
  actions: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  upload: { flex: 1 },
  leave: { minHeight: size.touch, justifyContent: 'center' },
  leaveText: { fontFamily: fontFamily[600], fontSize: 14, lineHeight: 18, color: colors.accentInk },
  sheetActions: { gap: space.md },
});
