import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';

import { Card } from '@/components/Card';
import { Icon } from '@/components/Icon';
import { IconButton } from '@/components/list/IconButton';
import { SwapSheet, type SwapTarget } from '@/components/list/SwapSheet';
import { UnfinishedListCard } from '@/components/list/UnfinishedListCard';
import { RenewalCard } from '@/components/RenewalCard';
import { MealRow } from '@/components/MealRow';
import { Enter, Pressable } from '@/components/Motion';
import type { Today } from '@/lib/day';
import { capitalized } from '@/lib/foodList';
import { formatNumber, formatWeekdayDate } from '@/lib/format';
import { dayOfList, listFoodName, loadListDay, logOption, optionToday, saveSwap, type ListDayData, type StoredList } from '@/lib/list';
import { addHours, allFixed, clock, currentSlot, foldOptions, isDrink, listWeek, optionDays, sleepNote, slotOfMeal, trOf, trTime, waterNoteMl, weekCounts } from '@/lib/listView';
import { waterOn } from '@/lib/logging';
import { useLang } from '@/lib/onboardingStore';
import { slotName } from '@/lib/ramadan';
import { themeFor, type MealSlot } from '@/lib/rules';
import { localNow } from '@/lib/scanFlow';
import { useSession } from '@/lib/session';
import { useLook } from '@/lib/weather';
import { cardShadow, colors, fontFamily, radius, size, space, typography } from '@/theme/tokens';

const TOP = 36;
// Board 174: a 104-point ring, radius 45, 10-point stroke.
const RING = 104;
const RADIUS = 45;
const STROKE = 10;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const SWAP_BUTTON = 36;

/**
 * Boards 174 BugunListe and 179 BugunListeGece: Today for a user who follows their dietitian's list
 * (D152, D153 (2)). The ring counts against "Listene göre" (dietitianList.ts listDay: the options
 * picked, with today's swaps, from the food list); no rules target is shown. The slot due now with
 * its options, lines, swaps and "Yedim"; in the evening the list's sleep rule; the water goal of the
 * list's notes; today's meals.
 */
export function ListToday({ today, list, onLogged }: { today: Today; list: StoredList; onLogged: () => void }) {
  const { t } = useTranslation('list');
  const lang = useLang();
  const insets = useSafeAreaInsets();
  const email = useSession().session?.user.email;
  const number = (n: number) => formatNumber(n, lang);
  const [data, setData] = useState<ListDayData | null>(null);
  const [water, setWater] = useState<number | null>(null);
  const [picks, setPicks] = useState<Map<number, number>>(new Map());
  const [swapping, setSwapping] = useState<SwapTarget | null>(null);
  const [logging, setLogging] = useState(false);
  const [logFailed, setLogFailed] = useState(false);
  const confirmedOn = list.confirmed_at.slice(0, 10);
  const week = listWeek(confirmedOn, today.date);

  const reload = useCallback(() => {
    void loadListDay(list, week.start, today.date)
      .then(setData)
      .catch(() => undefined);
    void waterOn(today.date)
      .then((w) => setWater(w.ml))
      .catch(() => undefined);
  }, [list, week.start, today.date]);
  // Again whenever Today's numbers change (a meal logged anywhere, a focus).
  useEffect(reload, [reload, today]);

  const look = useLook();
  const weather = look?.weather ?? null;
  const theme = look ? themeFor(today.date, weather?.condition ?? null, look.theme) : null;
  const date = formatWeekdayDate(today.date, lang);
  const weatherLine = theme?.weather && weather ? t('theme:weather', { temp: number(weather.temp_c), condition: t(`theme:conditions.${weather.condition}`) }) : null;
  const initial = (today.name ?? email ?? '').charAt(0).toLocaleUpperCase(lang);

  const slots = list.slots;
  const now = localNow().slice(11, 16);
  const logged = today.meals.map((m) => ({ slot: slotOfMeal(slots, m.slot, m.time), kcal: m.kcal }));
  const loggedSlots = new Set(logged.flatMap((m) => (m.slot === null ? [] : [m.slot])));
  const s = currentSlot(slots, loggedSlots, now);
  const slot = s === null ? undefined : slots[s];
  // The option picked here for each slot, else its first (listDay's default).
  const counts = data ? weekCounts(slots, data.meals, week.start, today.date) : [];
  const dayPicks = slots.map((_, i) => ({ slot: i, option: picks.get(i) ?? 0 }));
  const day = data ? dayOfList(list, { picks: dayPicks, swaps: data.swaps, logged }, data.foods, data.sex) : null;
  const shown = slot ? foldOptions(slot) : [];
  const pick = s === null ? 0 : (picks.get(s) ?? 0);
  const option = slot?.options[pick];
  const lines = option && data && s !== null ? optionToday(option, { slot: s, option: pick }, data.swaps, data.foods) : null;
  const lastMeal = slots.reduce((last, x, i) => (x.kind !== null ? i : last), -1);
  const sleep = s === lastMeal ? sleepNote(list.notes) : null;
  const waterGoal = waterNoteMl(list.notes);
  const fixed = option ? allFixed(option) : false;
  const drink = option ? isDrink(option) : false;

  const percent = day && day.list_kcal > 0 ? Math.min(100, Math.round((day.eaten_kcal / day.list_kcal) * 100)) : 0;
  const ate = async () => {
    if (!slot || !option || s === null || !slot.kind || !data) return;
    setLogging(true);
    setLogFailed(false);
    const swaps = new Map(data.swaps.filter((w) => w.slot === s && w.option === pick).map((w) => [w.item, w]));
    const single = option.items.length === 1 ? option.items[0] : undefined;
    const title = single ? `${slot.title} · ${capitalized(listFoodName(single, data.foods, swaps.get(0)))}` : `${slot.title} · ${t('today.option', { n: pick + 1 })}`;
    try {
      await logOption(title, slot.kind, option.items, swaps, lang);
      onLogged();
    } catch {
      setLogFailed(true);
    } finally {
      setLogging(false);
    }
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={[styles.content, { paddingTop: insets.top + TOP }]} showsVerticalScrollIndicator={false}>
      <View style={styles.header}>
        <View style={styles.greeting}>
          <Text style={[styles.date, theme && weatherLine ? { color: colors.season[theme.season] } : null]} numberOfLines={1}>
            {weatherLine ? t('theme:dateLine', { date, weather: weatherLine }) : date}
          </Text>
          <Text style={styles.hello} accessibilityRole="header" numberOfLines={1}>
            {today.name ? t('today:hello', { name: today.name }) : t('today:helloNoName')}
          </Text>
        </View>
        <Pressable onPress={() => router.push('/profile')} accessibilityRole="button" accessibilityLabel={t('today:profile')} style={styles.avatar}>
          <Text style={styles.avatarText}>{initial}</Text>
        </Pressable>
      </View>

      <Enter>
        <Card
          style={[styles.ringCard, theme && { borderColor: colors.seasonLine[theme.season] }]}
          onPress={() => router.push({ pathname: '/day/[date]', params: { date: today.date } })}
          accessibilityLabel={t('day:open')}
        >
          <View style={styles.ring} accessible accessibilityLabel={t('today.ring', { percent })}>
            <Svg width={RING} height={RING} viewBox={`0 0 ${RING} ${RING}`}>
              <Circle cx={RING / 2} cy={RING / 2} r={RADIUS} stroke={colors.line} strokeWidth={STROKE} fill="none" />
              {percent > 0 && (
              <Circle
                cx={RING / 2}
                cy={RING / 2}
                r={RADIUS}
                stroke={colors.accent}
                strokeWidth={STROKE}
                fill="none"
                strokeLinecap="round"
                strokeDasharray={`${(CIRCUMFERENCE * percent) / 100} ${CIRCUMFERENCE}`}
                transform={`rotate(-90 ${RING / 2} ${RING / 2})`}
              />
              )}
            </Svg>
            <View style={styles.ringInside}>
              <Text style={styles.ringNumber}>{day ? number(Math.max(0, day.left_kcal)) : '–'}</Text>
              <Text style={styles.ringLabel}>{t('today.left')}</Text>
            </View>
          </View>
          <View style={styles.ringSide}>
            <View style={styles.pair}>
              <Text style={styles.pairLabel}>{t('today.eaten')}</Text>
              <Text style={styles.pairValue}>{t('check.kcal', { value: number(day?.eaten_kcal ?? today.eaten) })}</Text>
            </View>
            <View style={styles.pair}>
              <Text style={styles.pairLabel}>{t('today.byList')}</Text>
              <Text style={styles.pairValue}>{day ? t('check.kcal', { value: number(day.list_kcal) }) : '–'}</Text>
            </View>
            <Text style={styles.ringNote}>{t('today.ringNote')}</Text>
            {day?.below_minimum && <Text style={styles.ringNote}>{t('today.minimum', { min: number(day.minimum_kcal) })}</Text>}
          </View>
        </Card>
      </Enter>

      <UnfinishedListCard />
      <RenewalCard />

      {slot && option && s !== null && (
        <Enter index={1} style={styles.slotCard}>
          <View style={styles.slotTop}>
            <View style={styles.slotHeading}>
              <Text style={styles.slotTitle}>{slot.start ? `${slot.title} · ${slot.end ? `${clock(slot.start)}–${clock(slot.end)}` : clock(slot.start)}` : slot.title}</Text>
              <Text style={styles.from}>{t('today.from')}</Text>
            </View>
            <Text style={fixed ? styles.fixedPill : styles.nowPill}>{t(fixed ? 'today.fixed' : 'today.now')}</Text>
          </View>
          {shown.length > 1 && (
            <View style={styles.chips}>
              {shown.map(({ index }) => {
                const on = index === pick;
                const days = optionDays(slot.options[index]!);
                const eaten = counts[s]?.[index] ?? 0;
                return (
                  <Pressable
                    key={index}
                    onPress={() => setPicks(new Map(picks).set(s, index))}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: on }}
                    style={[styles.chip, on && styles.chipOn]}
                  >
                    <Text style={[styles.chipTitle, on && styles.chipTitleOn]}>{t('today.option', { n: index + 1 })}</Text>
                    {days !== null && <Text style={[styles.chipSub, on && styles.chipSubOn]}>{t('today.days', { days, count: lang === 'tr' ? trOf(eaten) : eaten })}</Text>}
                  </Pressable>
                );
              })}
            </View>
          )}
          <View>
            {(lines?.lines ?? []).map(({ item, swap, food, kcal }, i) => {
              const or = shown.find((o) => o.index === pick)?.or.get(i);
              const amount = swap ? null : item.amount !== null ? `${number(item.amount)} ${item.unit ?? ''}`.trim() : item.name;
              const sub = [amount, or && t('today.or', { name: or }), !swap && item.note].filter(Boolean).join(' · ');
              const name = food ? food.name_tr : capitalized(item.name);
              const free = item.group === 'free_vegetable';
              return (
                <View key={i} style={styles.line}>
                  <View style={styles.lineText}>
                    <Text style={styles.lineName}>{name}</Text>
                    {sub !== '' && <Text style={styles.lineSub}>{sub}</Text>}
                  </View>
                  {kcal !== null && <Text style={styles.lineKcal}>{t('check.kcal', { value: number(kcal) })}</Text>}
                  {free ? (
                    <Text style={styles.freePill}>{t('today.free')}</Text>
                  ) : !item.fixed && item.status === 'ok' && kcal !== null ? (
                    <Pressable
                      onPress={() => setSwapping({ listId: list.id, slot: s, option: pick, item: i, name, amount: amount ?? '', kcal: item.kcal ?? kcal })}
                      accessibilityRole="button"
                      accessibilityLabel={t('today.swap', { name })}
                      style={styles.swapButton}
                    >
                      <Icon name="swap" color={colors.accentInk} size={size.iconSmall} />
                    </Pressable>
                  ) : null}
                </View>
              );
            })}
          </View>
          {logFailed && <Text style={styles.failed}>{t('today.logFailed')}</Text>}
          {drink || fixed ? (
            <IconButton icon="check" label={drink ? t('today.drank') : t('today.ate', { kcal: number(lines?.kcal ?? 0) })} height={size.touch} loading={logging} onPress={() => void ate()} />
          ) : (
            <View style={styles.buttons}>
              <View style={styles.half}>
                <IconButton icon="camera" variant="dark" iconColor={colors.accent} label={t('today.snap')} height={size.touch} onPress={() => router.push('/scan')} />
              </View>
              <View style={styles.half}>
                <IconButton icon="check" label={t('today.ate', { kcal: number(lines?.kcal ?? 0) })} height={size.touch} loading={logging} onPress={() => void ate()} />
              </View>
            </View>
          )}
        </Enter>
      )}

      {sleep && option && (
        <Enter index={2} style={styles.sleep}>
          <View style={styles.sleepIcon}>
            <Icon name="moon" color={colors.accentInk} size={size.icon} />
          </View>
          <View style={styles.sleepText}>
            <Text style={styles.sleepTitle}>{sleep.note}</Text>
            {slot?.start && (
              <Text style={styles.sleepBody}>
                {t(drink ? 'today.sleepDrink' : 'today.sleepEat', {
                  food: capitalized(option.items[0]?.name ?? slot.title),
                  at: trTime(slot.start, 'locative'),
                  after: trTime(addHours(slot.start, sleep.hours), 'ablative'),
                })}
              </Text>
            )}
          </View>
        </Enter>
      )}

      {waterGoal !== null && water !== null && (
        <Enter index={3} style={styles.water}>
          <View style={styles.waterIcon}>
            <Icon name="drop" color={colors.protein} size={size.icon} />
          </View>
          <View style={styles.waterBody}>
            <View style={styles.pair}>
              <Text style={styles.waterTitle}>{t('today.water')}</Text>
              <Text style={styles.waterTitle}>{t('today.waterAmount', { drunk: formatNumber(water / 1000, lang, 1), goal: formatNumber(waterGoal / 1000, lang, 1) })}</Text>
            </View>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${Math.min(100, (water / waterGoal) * 100)}%` }]} />
            </View>
            <Text style={styles.lineSub}>
              {water >= waterGoal
                ? t('today.waterDone', { goal: formatNumber(waterGoal / 1000, lang, 1) })
                : t('today.waterNote', { goal: formatNumber(waterGoal / 1000, lang, 1), left: number(waterGoal - water) })}
            </Text>
          </View>
          <Pressable onPress={() => router.push('/water')} accessibilityRole="button" accessibilityLabel={t('today.addWater')} style={styles.waterAdd}>
            <Icon name="plus" color={colors.onAccent} size={size.iconSmall} strokeWidth={2.5} />
          </Pressable>
        </Enter>
      )}

      {today.meals.length > 0 && (
        <View style={styles.meals}>
          <Text style={styles.mealsTitle} accessibilityRole="header">
            {t('today.meals')}
          </Text>
          {today.meals.map((meal) => (
            <MealRow
              key={meal.id}
              title={meal.title}
              subtitle={t('today:mealSubtitle', { slot: slotName(t, `today:slots.${meal.slot}`, meal.slot as MealSlot), time: meal.time })}
              trailing={t('check.kcal', { value: number(meal.kcal) })}
              onPress={() => router.push({ pathname: '/meal/[id]', params: { id: meal.id } })}
            />
          ))}
        </View>
      )}

      <SwapSheet
        target={swapping}
        onClose={() => setSwapping(null)}
        onPick={async (swap) => {
          if (!swapping) return;
          await saveSwap(swapping.listId, today.date, { slot: swapping.slot, option: swapping.option, item: swapping.item }, swap);
          setSwapping(null);
          reload();
        }}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  content: { gap: space.lg, paddingHorizontal: size.screenSide, paddingBottom: space.lg },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md, minHeight: 48 },
  greeting: { flexShrink: 1, gap: space.xs },
  date: { ...typography.caption, color: colors.textMuted },
  hello: { ...typography.greeting, color: colors.text },
  avatar: { width: size.touch, height: size.touch, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: colors.accent },
  avatarText: { fontFamily: fontFamily[700], fontSize: 16, lineHeight: 20, color: colors.onAccent },
  ringCard: { flexDirection: 'row', alignItems: 'center', gap: space.xxl, paddingVertical: space.xl, paddingHorizontal: space.xxl },
  ring: { width: RING, height: RING },
  ringInside: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center', gap: 1 },
  ringNumber: { fontFamily: fontFamily[700], fontSize: 26, lineHeight: 26, letterSpacing: -0.78, color: colors.text },
  ringLabel: { ...typography.caption, fontSize: 11, lineHeight: 14.3, color: colors.textMuted },
  ringSide: { flex: 1, gap: space.ml },
  pair: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: space.md },
  pairLabel: { ...typography.note, color: colors.textMuted },
  pairValue: { fontFamily: fontFamily[700], fontSize: 17, lineHeight: 21, color: colors.text },
  ringNote: { ...typography.fine, lineHeight: 16.2, color: colors.textMuted },
  slotCard: { gap: space.ml, paddingTop: space.xl, paddingHorizontal: space.xxl, paddingBottom: space.lg, borderRadius: radius.card, backgroundColor: colors.card, ...cardShadow },
  slotTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  slotHeading: { flexShrink: 1, gap: space.xxs },
  slotTitle: { ...typography.heading, letterSpacing: -0.18, color: colors.text },
  from: { ...typography.fine, lineHeight: 16, color: colors.textMuted },
  nowPill: { ...typography.label, paddingVertical: 3, paddingHorizontal: space.ml, overflow: 'hidden', borderRadius: radius.pill, backgroundColor: colors.text, color: colors.accent },
  fixedPill: { ...typography.label, paddingVertical: 3, paddingHorizontal: space.ml, overflow: 'hidden', borderRadius: radius.pill, backgroundColor: colors.line, color: colors.textOnChip },
  chips: { flexDirection: 'row', gap: space.md },
  chip: { flex: 1, gap: space.xxs, paddingVertical: space.md, paddingHorizontal: space.lg, borderWidth: 1, borderColor: colors.line, borderRadius: radius.controlSmall, backgroundColor: colors.card },
  chipOn: { borderWidth: size.borderSelected, borderColor: colors.selectedLine, backgroundColor: colors.selected },
  chipTitle: { ...typography.itemTitle, color: colors.text },
  chipTitleOn: { fontFamily: fontFamily[700] },
  chipSub: { ...typography.fine, lineHeight: 16, color: colors.textMuted },
  chipSubOn: { color: colors.textMutedOnSelected },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.ml, minHeight: 42, borderTopWidth: 1, borderTopColor: colors.line },
  lineText: { flex: 1, gap: 1, paddingVertical: space.xs },
  lineName: { ...typography.itemTitle, color: colors.text },
  lineSub: { ...typography.fine, lineHeight: 16, color: colors.textMuted },
  lineKcal: { ...typography.noteStrong, color: colors.text },
  freePill: { ...typography.label, fontSize: 11, lineHeight: 14.3, paddingVertical: 3, paddingHorizontal: space.md, overflow: 'hidden', borderRadius: radius.pill, backgroundColor: colors.line, color: colors.textOnChip },
  swapButton: { width: SWAP_BUTTON, height: SWAP_BUTTON, marginRight: -space.sm, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill },
  buttons: { flexDirection: 'row', gap: space.md },
  half: { flex: 1 },
  failed: { ...typography.bodySmall, color: colors.fatInk },
  sleep: { flexDirection: 'row', gap: space.lg, padding: space.xxl, borderRadius: radius.card, backgroundColor: colors.selected },
  sleepIcon: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: colors.card },
  sleepText: { flex: 1, gap: space.xs },
  sleepTitle: { fontFamily: fontFamily[700], fontSize: 16, lineHeight: 20.8, color: colors.text },
  sleepBody: { ...typography.bodySmall, color: colors.textSoft },
  water: { flexDirection: 'row', alignItems: 'center', gap: space.lg, padding: space.xxl, borderRadius: radius.card, backgroundColor: colors.card, ...cardShadow },
  waterIcon: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: colors.proteinTint },
  waterBody: { flex: 1, gap: space.sm },
  waterTitle: { ...typography.buttonSecondary, color: colors.text },
  track: { height: size.macroBar, borderRadius: radius.pill, backgroundColor: colors.line, overflow: 'hidden' },
  fill: { height: size.macroBar, borderRadius: radius.pill, backgroundColor: colors.protein },
  waterAdd: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: colors.accent },
  meals: { gap: space.xs },
  mealsTitle: { ...typography.itemTitle, marginBottom: space.xxs, color: colors.text },
});
