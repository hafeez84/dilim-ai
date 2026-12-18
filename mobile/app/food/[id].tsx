// Board 48 YemekDetay: a food of the list (or the user's own) with its portion, the amount, the meal
// it goes into and one line on that meal's budget (rules.ts mealBudget); "Öğüne ekle" logs it.
// `/food/picked` shows the estimate of board 101 instead (FR-172: marked as one, its amount can be
// corrected, and once logged it is remembered as the user's own food), or a frequent item that is
// not in the food list.
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { AmountRow, MacroCells, NoteBox } from '@/components/FoodParts';
import { Icon } from '@/components/Icon';
import { Screen } from '@/components/Screen';
import { useToday, type Today } from '@/lib/day';
import { AMOUNT_STEP, MAX_AMOUNT, MIN_AMOUNT, portionOf, slotNote, weightOf, type Portion } from '@/lib/foodList';
import { amountText, foodsWhere, loadFood, logPortion, pickedPortion, rememberEstimate } from '@/lib/foods';
import { formatNumber } from '@/lib/format';
import { useLang } from '@/lib/onboardingStore';
import { slotName } from '@/lib/ramadan';
import { mealBudget, PARAMS, RAMADAN_DAY, type MealSlot } from '@/lib/rules';
import { backToToday, devNow } from '@/lib/scanFlow';
import { colors, fontFamily, pills, radius, space, typography } from '@/theme/tokens';

const IMAGE_HEIGHT = 150;
const IMAGE_ICON = 48;
const CHIP_HEIGHT = 44;
const kcalFigure = { fontFamily: fontFamily[700], fontSize: 30, lineHeight: 30, letterSpacing: -0.6 };
const kcalUnit = { fontFamily: fontFamily[600], fontSize: 14, lineHeight: 18.2 };
const chip = { fontSize: 13, lineHeight: 16.9 };

/** The four slots board 48 offers; in Ramadan mode the fasting day's three (D78). */
const SLOTS: readonly MealSlot[] = ['breakfast', 'lunch', 'snack', 'dinner'];
const DAY_SLOTS = Object.keys(PARAMS.mealShares) as MealSlot[];

/** The budget of `slot` as Today counts it (rules.ts mealBudget): what is left of the day shared
 * with the later slots that have no meal yet. Null for a slot of the other day plan (a stale copy
 * of Today while Ramadan mode changes). */
function slotBudget(today: Today, slot: MealSlot): number | null {
  const ramadan = today.ramadan ?? false;
  const day: readonly MealSlot[] = ramadan ? RAMADAN_DAY : DAY_SLOTS;
  if (!day.includes(slot)) return null;
  const logged = new Set(today.meals.map((m) => m.slot));
  const open = day.slice(day.indexOf(slot)).filter((s) => s === slot || !logged.has(s));
  return mealBudget(today.target, today.eaten, open, slot, ramadan);
}

export default function FoodScreen() {
  const { t } = useTranslation('food');
  const lang = useLang();
  const { id, preset } = useLocalSearchParams<{ id: string; preset?: string }>();
  const board = __DEV__ && preset === 'board'; // board 48: Mercimek çorbası for lunch
  const today = useToday(devNow());
  const [portion, setPortion] = useState<Portion | null>(() => (id === 'picked' ? (pickedPortion()?.portion ?? null) : null));
  const [amount, setAmount] = useState(1);
  const [slot, setSlot] = useState<MealSlot | null>(() => (board ? 'lunch' : id === 'picked' ? (pickedPortion()?.slot ?? null) : null));
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (id === 'picked') return;
    let current = true;
    (board ? foodsWhere('slug', ['mercimek_corbasi']).then(([food]) => food ?? null) : loadFood(id))
      .then((food) => {
        if (current && food) setPortion(portionOf(food, lang));
      })
      .catch(() => undefined); // no connection: the screen keeps its back button
    return () => {
      current = false;
    };
  }, [id, board, lang]);

  const back = { label: t('back'), onPress: () => router.back() };
  if (!portion) return <Screen back={back}>{null}</Screen>;

  const n = (value: number, decimals = 0) => formatNumber(value, lang, decimals);
  const label = amountText(portion, amount, lang);
  const weight = weightOf(portion, amount);
  const kcal = Math.round(portion.kcal * amount);
  const grams = (value: number) => t('grams', { value: n(Math.round(value * amount)) });
  const chosen = slot ?? today?.next?.slot ?? 'evening_snack';
  const budget = today && slotBudget(today, chosen);
  const note = budget === null ? null : slotNote(kcal, budget);
  const ramadan = today?.ramadan ?? false;
  const chosenName = slotName(t, `detail.slots.${chosen}`, chosen, ramadan);

  const add = async () => {
    setBusy(true);
    setFailed(false);
    try {
      // The estimate is remembered at the amount set, and the logged item points to that food.
      const own = portion.estimated && !portion.food_id ? await rememberEstimate(portion, amount, label, lang) : null;
      await logPortion(own ? { ...portion, food_id: own } : portion, amount, label, chosen, 'search');
      backToToday();
    } catch {
      setFailed(true);
      setBusy(false);
    }
  };

  return (
    <Screen
      back={back}
      title={portion.name}
      headerGap={space.lg}
      footer={
        <View style={styles.footer}>
          {failed && <Text style={styles.error}>{t('error')}</Text>}
          <Button label={t('add')} loading={busy} onPress={() => void add()} />
        </View>
      }
    >
      <View style={styles.column}>
        {/* The app has no drawing per food yet (owner's open decision on food pictures): a bowl. */}
        <View style={styles.image} accessible accessibilityLabel={t('detail.image', { name: portion.name })}>
          <Icon name="bowl" color={colors.textMuted} size={IMAGE_ICON} />
        </View>
        <View style={styles.card}>
          {portion.estimated && (
            <View style={styles.estimated}>
              <Text style={styles.estimatedText}>{t('detail.estimated')}</Text>
            </View>
          )}
          <View style={styles.portionRow}>
            <Text style={styles.portion}>{t('detail.portion', { portion: label, amount: `${n(weight.value)} ${weight.unit}` })}</Text>
            <Text style={styles.kcal}>
              {n(kcal)} <Text style={styles.kcalUnit}>{t('kcal')}</Text>
            </Text>
          </View>
          <MacroCells
            cells={[
              { label: t('protein'), value: grams(portion.protein_g), color: colors.protein },
              { label: t('carbs'), value: grams(portion.carbs_g), color: colors.carbs },
              { label: t('fat'), value: grams(portion.fat_g), color: colors.fat },
            ]}
          />
        </View>
        <AmountRow
          label={t('amount')}
          value={label}
          lessLabel={t('less')}
          moreLabel={t('more')}
          canLess={amount > MIN_AMOUNT}
          canMore={amount < MAX_AMOUNT}
          onLess={() => setAmount((a) => Math.max(MIN_AMOUNT, a - AMOUNT_STEP))}
          onMore={() => setAmount((a) => Math.min(MAX_AMOUNT, a + AMOUNT_STEP))}
        />
        <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel={t('detail.slot')}>
          {(ramadan ? RAMADAN_DAY : SLOTS).map((s) => {
            const on = s === chosen;
            return (
              <Pressable
                key={s}
                onPress={() => setSlot(s)}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
                style={({ pressed }) => [styles.chip, on && styles.chipOn, pressed && styles.pressed]}
              >
                <Text style={[styles.chipText, on && styles.chipTextOn]} numberOfLines={1} adjustsFontSizeToFit>
                  {slotName(t, `detail.slots.${s}`, s, ramadan)}
                </Text>
              </Pressable>
            );
          })}
        </View>
        {note && budget !== null && (
          <NoteBox
            warn={note === 'over'}
            text={t(`detail.${note}`, { slot: chosenName, kcal: n(Math.abs(budget - kcal)), budget: n(budget) })}
          />
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  column: { gap: space.lg },
  image: { height: IMAGE_HEIGHT, alignItems: 'center', justifyContent: 'center', borderRadius: radius.card, backgroundColor: colors.dialog },
  card: { gap: space.lg, padding: space.xxl, borderWidth: 1, borderColor: colors.line, borderRadius: radius.card, backgroundColor: colors.card },
  estimated: { alignSelf: 'flex-start', paddingVertical: space.xs, paddingHorizontal: space.ml, borderRadius: radius.pill, backgroundColor: pills.half.background },
  estimatedText: { ...typography.label, color: pills.half.color },
  portionRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: space.lg },
  portion: { ...typography.caption, fontSize: 13, lineHeight: 16.9, flexShrink: 1, color: colors.textMuted },
  kcal: { ...kcalFigure, color: colors.text },
  kcalUnit: { ...kcalUnit, letterSpacing: 0, color: colors.textMuted },
  chips: { flexDirection: 'row', gap: space.sm },
  chip: {
    flex: 1,
    height: CHIP_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.xs,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.controlSmall,
    backgroundColor: colors.card,
  },
  chipOn: { borderWidth: 0, backgroundColor: colors.text },
  chipText: { ...chip, fontFamily: fontFamily[500], color: colors.text },
  chipTextOn: { fontFamily: fontFamily[600], color: colors.canvas },
  pressed: { opacity: 0.8 },
  footer: { gap: space.md },
  error: { ...typography.bodySmall, textAlign: 'center', color: colors.carbs },
});
