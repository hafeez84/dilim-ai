// Boards 47 YemekAra, 49 YemekKayitli and 101 YemekAraBos: the food search. "Tümü" searches the food
// list by name in the user's language and, with an empty query, lists the frequent foods; nothing
// found offers an estimate from the name (FR-172). "Yemeklerim" are the user's own foods,
// "Öğünlerim" the saved meals, "Kayıtlı" both with the barcode products the user logged (FR-071).
// A row opens its food; its plus logs one portion into the next meal of the day at once.
// `?tab=saved&saved=<name>` opens the saved tab with board 49's toast; `?q=` starts with a query;
// `?from=add` makes the back button reopen the add sheet (board 47). `?pick=1` (boards 42 and 116,
// "Eksik bir şey ekle"): a tap on a row hands its food back to the screen that asked (foods.ts
// `pickFoods`) instead of logging it, and manual entry and voice, which log by themselves, are not
// offered.
import { router, useIsFocused, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { Screen } from '@/components/Screen';
import { Toast } from '@/components/Toast';
import { useToday } from '@/lib/day';
import { portionOf, splitLabel, storedPortion, type Food, type Portion } from '@/lib/foodList';
import {
  amountText,
  errorShown,
  estimateFood,
  foodsWhere,
  frequentFoods,
  isFood,
  loggedProducts,
  logPortion,
  logStored,
  ownFoods,
  pickFoods,
  pickPortion,
  productOf,
  savedMeals,
  searchFoods,
  showProduct,
  type Picked,
  type SavedMeal,
} from '@/lib/foods';
import { formatNumber } from '@/lib/format';
import { useLang } from '@/lib/onboardingStore';
import type { MealSlot } from '@/lib/rules';
import { backToToday, devNow } from '@/lib/scanFlow';
import { colors, fontFamily, radius, size, space, typography } from '@/theme/tokens';

const ROW_HEIGHT = 64;
const THUMB = 48;
const INPUT_HEIGHT = 52;
const SEARCH_DELAY_MS = 300;
/** food_search answers nothing under two letters: a shorter query still shows the frequent foods. */
const MIN_QUERY = 2;
const tabText = { fontSize: 13, lineHeight: 16.9 };
const tabTextOn = { fontFamily: fontFamily[600], fontSize: 14, lineHeight: 18.2 };
const input = { fontFamily: fontFamily[400], fontSize: 16 };
const cardTitle = { fontFamily: fontFamily[700], fontSize: 17, lineHeight: 22.1 };
const cardText = { ...typography.bodySmall, lineHeight: 21 };
const hint = { ...typography.note, lineHeight: 19.5 };

const TABS = ['all', 'mine', 'meals', 'saved'] as const;
type Tab = (typeof TABS)[number];

/** Development only: board 47's frequent foods (from the food list, by slug) and board 49's saved
 * rows as drawn. */
const BOARD_FREQUENT = ['mercimek_corbasi', 'menemen', 'simit', 'izgara_kofte', 'fistikli_baklava'];
const BOARD_ORDER = ['Mercimek çorbası', 'Menemen', 'Simit', 'Izgara köfte', 'Fıstıklı baklava'];
const boardFrequent = () =>
  foodsWhere('slug', BOARD_FREQUENT).then((foods) => [...foods].sort((a, b) => BOARD_ORDER.indexOf(a.name_tr) - BOARD_ORDER.indexOf(b.name_tr)));
const boardItem = (name: string, portion_label: string, kcal: number) => ({
  food_id: null, name, portion_label, grams: 100, category: 'mixed', kcal,
  protein_g: 0, carbs_g: 0, fat_g: 0, fiber_g: 0, sugar_g: 0, sodium_mg: 0, eaten_fraction: 1, estimated: false,
});
const boardFood = (id: string, name: string, label: string, kcal: number, barcode: string | null): Food => ({
  id, owner_id: barcode ? null : 'me', barcode, brand: null, name_tr: name, name_en: null, name_de: null, category: 'mixed',
  portion_label_tr: label, portion_label_en: null, portion_label_de: null, portion_g: 300, kcal,
  protein_g: 0, carbs_g: 0, fat_g: 0, fiber_g: 0, sugar_g: 0, sodium_mg: 0,
});
const BOARD_SAVED = {
  meals: [{ id: 'm', name: 'Menemenli kahvaltı', kcal: 480, items: [boardItem('Menemen', '1 porsiyon', 280), boardItem('Peynir', '1 dilim', 90), boardItem('Ekmek', '1 dilim', 80), boardItem('Domates', '1 adet', 30)] }],
  mine: [boardFood('o', 'Annemin kuru fasulyesi', '1 kase', 310, null)],
  products: [boardFood('p', 'Ayran', '1 şişe (300 ml)', 112, '8690000000000')],
};

type Saved = { meals: SavedMeal[]; mine: Food[]; products: Food[] };
type Row = { key: string; title: string; subtitle: string; onOpen: () => void; onAdd: () => void };

export default function SearchScreen() {
  const { t } = useTranslation('food');
  const lang = useLang();
  const params = useLocalSearchParams<{ tab?: string; saved?: string; q?: string; preset?: string; from?: string; pick?: string }>();
  const picking = params.pick === '1';
  const preset = __DEV__ ? params.preset : undefined; // ?preset=board (47), ?preset=saved (49)
  const today = useToday(devNow());
  const [tab, setTab] = useState<Tab>(TABS.find((x) => x === params.tab) ?? 'all');
  const [query, setQuery] = useState(params.q ?? '');
  const [results, setResults] = useState<{ query: string; foods: Food[] } | null>(null);
  const [frequent, setFrequent] = useState<(Food | Portion)[]>([]);
  const [saved, setSaved] = useState<Saved>({ meals: [], mine: [], products: [] });
  const [toast, setToast] = useState<string | null>(params.saved ? t('meal:saved', { name: params.saved }) : null);
  const [estimating, setEstimating] = useState(false);
  const [failed, setFailed] = useState<'estimate' | 'log' | null>(null);

  // The lists again on every focus: a food logged or saved meanwhile shows.
  const focused = useIsFocused();
  useEffect(() => {
    if (!focused) return;
    let current = true;
    const lists = Promise.all([
      preset === 'board' ? boardFrequent() : frequentFoods(),
      preset === 'saved' ? Promise.resolve(BOARD_SAVED) : Promise.all([savedMeals(), ownFoods(), loggedProducts()]).then(([meals, mine, products]) => ({ meals, mine, products })),
    ]);
    lists
      .then(([nextFrequent, nextSaved]) => {
        if (!current) return;
        setFrequent(nextFrequent);
        setSaved(nextSaved);
      })
      .catch(() => undefined); // no connection: the lists stay as they were
    return () => {
      current = false;
    };
  }, [focused, preset]);

  // The food list, a moment after the typing stops.
  useEffect(() => {
    const term = query.trim();
    if (term.length < MIN_QUERY) return; // the frequent foods show; `searched` ignores an older query's results
    let current = true;
    const timer = setTimeout(() => {
      searchFoods(term, lang)
        .then((foods) => {
          if (current) setResults({ query: term, foods });
        })
        .catch(() => undefined);
    }, SEARCH_DELAY_MS);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [query, lang]);

  const n = (value: number) => formatNumber(value, lang);
  const slot: MealSlot = today?.entrySlot ?? today?.next?.slot ?? 'evening_snack';
  // One meal per tap: a second tap while the first is written does nothing.
  const [logging, setLogging] = useState(false);
  const log = (write: () => Promise<void>) => {
    if (logging) return;
    setLogging(true);
    setFailed(null);
    write()
      .then(backToToday)
      .catch(() => setFailed('log'))
      .finally(() => setLogging(false));
  };

  /** In pick mode every tap hands the food back; otherwise it does `otherwise`. */
  const chosen = (picked: Picked[], otherwise: () => void) => () => {
    if (!picking) return otherwise();
    pickFoods(picked);
    router.back();
  };

  const portionRow = (key: string, portion: Portion, onOpen: () => void, source: 'search' | 'barcode' = 'search'): Row => {
    const one = amountText(portion, 1, lang);
    const picked = [{ portion, amount: 1 }];
    return {
      key,
      title: portion.name,
      subtitle: t('search.row', { portion: one, kcal: n(portion.kcal) }),
      onOpen: chosen(picked, onOpen),
      onAdd: chosen(picked, () => log(() => logPortion(portion, 1, one, slot, source))),
    };
  };
  const foodRow = (food: Food): Row => portionRow(food.id, portionOf(food, lang), () => router.push(`/food/${food.id}`));
  const productRow = (food: Food): Row => {
    const product = productOf(food, lang);
    const { amount, word } = splitLabel(product.portion.label);
    const open = () => {
      showProduct(product);
      router.push('/scan/product');
    };
    return { ...portionRow(food.id, product.portion, open, 'barcode'), subtitle: t('search.row', { portion: amount ? `${amount} ${word}` : product.portion.label, kcal: n(product.portion.kcal) }) };
  };
  const mealRow = (meal: SavedMeal): Row => {
    // A saved meal has no screen of its own: a tap logs it, as its plus does (or picks its items).
    const add = chosen(meal.items.map(storedPortion), () => log(() => logStored(meal.name, meal.items, slot)));
    return { key: meal.id, title: meal.name, subtitle: t('search.mealRow', { count: meal.items.length, kcal: n(meal.kcal) }), onOpen: add, onAdd: add };
  };
  const frequentRow = (item: Food | Portion, i: number): Row =>
    isFood(item)
      ? foodRow(item)
      : portionRow(`f${i}`, item, () => {
          pickPortion(item);
          router.push('/food/picked');
        });

  const estimate = async () => {
    setEstimating(true);
    setFailed(null);
    // Development builds name the stub's canned estimate (D29); production sends no stub case.
    const result = await estimateFood(term, t('onePortion'), 'kumru');
    setEstimating(false);
    if (result.ok) chosen([{ portion: result.data, amount: 1 }], () => router.push('/food/picked'))();
    else if (!errorShown(result.error, false)) setFailed('estimate');
  };

  const term = query.trim();
  const searching = term.length >= MIN_QUERY;
  const searched = searching && results?.query === term ? results.foods : null;
  const lists: Record<Tab, Row[]> = {
    all: searching ? (searched ?? []).map(foodRow) : frequent.map(frequentRow),
    mine: saved.mine.map(foodRow),
    meals: saved.meals.map(mealRow),
    saved: [...saved.meals.map(mealRow), ...saved.mine.map(foodRow), ...saved.products.map(productRow)],
  };
  const rows = lists[tab];

  return (
    <View style={styles.fill}>
      <Screen
        back={{ label: t('back'), onPress: () => (params.from === 'add' ? router.replace('/add') : router.back()) }}
        title={t('search.title')}
        headerGap={space.xl}
        footer={
          tab === 'all' &&
          !picking && (
            <View style={styles.footer}>
              <FooterButton label={t('search.manual')} onPress={() => router.push('/food/manual')} />
              <FooterButton label={t('search.voice')} icon onPress={() => router.push('/food/voice')} />
            </View>
          )
        }
      >
        <View style={styles.column}>
          <View style={styles.tabs} accessibilityRole="tablist">
            {TABS.map((x) => (
              <Pressable
                key={x}
                onPress={() => setTab(x)}
                accessibilityRole="tab"
                accessibilityState={{ selected: x === tab }}
                style={({ pressed }) => [styles.tab, x === tab && styles.tabOn, pressed && styles.pressed]}
              >
                <Text style={[styles.tabText, x === tab && styles.tabTextOn]} numberOfLines={1}>
                  {t(`search.${x}`)}
                </Text>
              </Pressable>
            ))}
          </View>

          {tab === 'all' && (
            <TextInput
              value={query}
              onChangeText={setQuery}
              accessibilityLabel={t('search.label')}
              placeholder={t('search.placeholder')}
              placeholderTextColor={colors.textMuted}
              selectionColor={colors.accent}
              cursorColor={colors.accent}
              keyboardAppearance="dark"
              returnKeyType="search"
              autoCorrect={false}
              maxLength={80}
              style={styles.input}
            />
          )}

          {tab === 'all' && !searching && rows.length > 0 && <Text style={styles.section}>{t('search.frequent')}</Text>}

          {tab === 'all' && searched?.length === 0 ? (
            // Board 101: nothing found, so the name is estimated (FR-172).
            <View style={styles.card}>
              <View style={styles.cardText}>
                <Text style={styles.cardTitle}>{t('search.notFound', { query: term })}</Text>
                <Text style={styles.cardBody}>{t('search.notFoundText')}</Text>
              </View>
              <Button label={t('search.estimate')} loading={estimating} onPress={() => void estimate()} />
              {failed === 'estimate' && <Text style={styles.error}>{t('search.estimateFailed')}</Text>}
            </View>
          ) : (
            <View style={styles.rows}>
              {rows.map((row) => (
                <ListRow key={row.key} row={row} addLabel={t('search.addRow', { name: row.title })} />
              ))}
            </View>
          )}

          {(tab === 'meals' || tab === 'saved') && <Text style={styles.hint}>{t('search.savedHint')}</Text>}
          {tab === 'mine' && rows.length === 0 && <Text style={styles.hint}>{t('search.mineHint')}</Text>}
          {failed === 'log' && <Text style={styles.error}>{t('error')}</Text>}
        </View>
      </Screen>
      <Toast message={toast} onHide={() => setToast(null)} />
    </View>
  );
}

function ListRow({ row, addLabel }: { row: Row; addLabel: string }) {
  return (
    <View style={styles.row}>
      <Pressable onPress={row.onOpen} accessibilityRole="button" style={({ pressed }) => [styles.open, pressed && styles.pressed]}>
        {/* The app has no drawing per food yet (owner's open decision on food pictures): a bowl. */}
        <View style={styles.thumb}>
          <Icon name="bowl" color={colors.textMuted} size={24} />
        </View>
        <View style={styles.rowText}>
          <Text style={styles.rowTitle} numberOfLines={1}>
            {row.title}
          </Text>
          <Text style={styles.rowSubtitle} numberOfLines={1}>
            {row.subtitle}
          </Text>
        </View>
      </Pressable>
      <Pressable onPress={row.onAdd} accessibilityRole="button" accessibilityLabel={addLabel} style={({ pressed }) => [styles.add, pressed && styles.pressed]}>
        <Icon name="plus" color={colors.accent} size={size.iconSmall} strokeWidth={2.5} />
      </Pressable>
    </View>
  );
}

function FooterButton({ label, icon = false, onPress }: { label: string; icon?: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [styles.footerButton, pressed && styles.pressed]}>
      {icon && <Icon name="mic" color={colors.accent} size={size.iconSmall} />}
      <Text style={styles.footerText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  column: { gap: space.xl },
  tabs: { flexDirection: 'row', gap: space.sm },
  tab: {
    height: size.touch,
    justifyContent: 'center',
    paddingHorizontal: space.ml,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
  },
  tabOn: { paddingHorizontal: space.xl, borderWidth: 0, backgroundColor: colors.text },
  tabText: { ...tabText, fontFamily: fontFamily[500], color: colors.text },
  tabTextOn: { ...tabTextOn, color: colors.canvas },
  input: {
    height: INPUT_HEIGHT,
    paddingHorizontal: 18,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.control,
    backgroundColor: colors.card,
    color: colors.text,
    ...input,
  },
  section: { ...typography.itemTitle, marginBottom: -space.sm, color: colors.textMuted },
  rows: { gap: space.md },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.lg,
    height: ROW_HEIGHT,
    paddingHorizontal: space.md,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.tile,
    backgroundColor: colors.card,
  },
  open: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.lg, minWidth: 0 },
  thumb: { width: THUMB, height: THUMB, alignItems: 'center', justifyContent: 'center', borderRadius: radius.thumb, backgroundColor: colors.dialog },
  rowText: { flex: 1, minWidth: 0, gap: space.xxs },
  rowTitle: { ...typography.buttonSecondary, color: colors.text },
  rowSubtitle: { ...typography.note, color: colors.textMuted },
  add: { width: size.touch, height: size.touch, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: colors.line },
  card: { gap: space.xl, padding: 18, borderWidth: 1, borderColor: colors.line, borderRadius: radius.card, backgroundColor: colors.card },
  cardText: { gap: space.sm },
  cardTitle: { ...cardTitle, color: colors.text },
  cardBody: { ...cardText, color: colors.textMuted },
  hint: { ...hint, paddingHorizontal: space.xs, color: colors.textMuted },
  error: { ...typography.bodySmall, color: colors.carbs },
  footer: { flexDirection: 'row', gap: space.ml },
  footerButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.md,
    height: size.button,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.control,
    backgroundColor: colors.card,
  },
  footerText: { ...typography.buttonSecondary, color: colors.text },
  pressed: { opacity: 0.8 },
});
