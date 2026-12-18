// Board 44 OgunDetay: a logged meal with its items, macros and whether it was eaten as advised.
// "Düzenle" opens the same route with `edit=1`: board 116 OgunDuzenle, where the amount of each
// item is changed or set to nothing, and board 117 OgunSil before the meal is deleted. "Eksik bir
// şey ekle" there picks foods in the search (`/food/search?pick=1`), which join the meal on "Kaydet".
// "Öğünlerime kaydet" goes on to the saved list with its toast (board 49).
import { router, useFocusEffect, useIsFocused, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { Icon } from '@/components/Icon';
import { Screen } from '@/components/Screen';
import { addedRow } from '@/lib/foodList';
import { amountText, takePicks, type Picked } from '@/lib/foods';
import { formatNumber, type Lang } from '@/lib/format';
import { addItems, deleteMeal, eaten, loadMeal, saveFavourite, saveFractions, type Meal, type MealItem } from '@/lib/meals';
import { useLang } from '@/lib/onboardingStore';
import { slotName } from '@/lib/ramadan';
import { AMOUNT_STEP, MAX_AMOUNT, splitPortion } from '@/lib/scan';
import { useSession } from '@/lib/session';
import { colors, fontFamily, pills, radius, size, space, typography } from '@/theme/tokens';

const HERO_HEIGHT = 260;
const HERO_ICON = 64;
const ITEM_ROW = 44;
const EDIT_ROW = 60;
const AMOUNT_WIDTH = 66;
const ADD_HEIGHT = 48;

export default function MealScreen() {
  const { id, edit } = useLocalSearchParams<{ id: string; edit?: string }>();
  const userId = useSession().session?.user.id;
  const [meal, setMeal] = useState<Meal | null>(null);

  // Read again on every focus, so the detail shows the change made in the edit view.
  const focused = useIsFocused();
  useEffect(() => {
    if (!userId || !focused) return;
    let current = true;
    loadMeal(id, userId)
      .then((found) => {
        if (!current) return;
        if (found) setMeal(found);
        else router.back(); // deleted meanwhile
      })
      .catch(() => undefined); // no connection: the empty screen keeps its back button
    return () => {
      current = false;
    };
  }, [id, userId, focused]);

  if (!meal || !userId) {
    return (
      <View style={styles.fill}>
        <Hero />
      </View>
    );
  }
  return edit === '1' ? <EditMeal meal={meal} userId={userId} /> : <MealDetail meal={meal} userId={userId} />;
}

/** The plate photo's place (board 44) with the back button. Photos are kept only with
 * `keep_photos` (story 8); without one a bowl is drawn on a dark tile, as in the meal rows. */
function Hero() {
  const { t } = useTranslation('meal');
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.hero, { height: insets.top + HERO_HEIGHT, paddingTop: insets.top }]}>
      <Icon name="bowl" color={colors.textMuted} size={HERO_ICON} />
      <Pressable
        onPress={() => router.back()}
        accessibilityRole="button"
        accessibilityLabel={t('back')}
        style={({ pressed }) => [styles.heroBack, { top: insets.top + space.xxl }, pressed && styles.pressed]}
      >
        <Icon name="back" color={colors.text} size={size.icon} />
      </Pressable>
    </View>
  );
}

function MealDetail({ meal, userId }: { meal: Meal; userId: string }) {
  const { t } = useTranslation('meal');
  const lang = useLang();
  const insets = useSafeAreaInsets();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const number = (n: number) => formatNumber(n, lang);
  const grams = (key: 'protein_g' | 'carbs_g' | 'fat_g') => t('grams', { value: number(eaten(meal.items, key)) });
  const macros = [
    { label: t('today:macros.protein'), value: grams('protein_g'), color: colors.protein },
    { label: t('today:macros.carbs'), value: grams('carbs_g'), color: colors.carbs },
    { label: t('today:macros.fat'), value: grams('fat_g'), color: colors.fat },
  ];

  const save = async () => {
    setSaving(true);
    try {
      await saveFavourite(meal, userId);
      router.push({ pathname: '/food/search', params: { tab: 'saved', saved: meal.title.slice(0, 60) } });
    } catch {
      setError(true);
    }
    setSaving(false);
  };

  return (
    <View style={styles.fill}>
      <ScrollView
        style={styles.fill}
        contentContainerStyle={[styles.detail, { paddingBottom: Math.max(insets.bottom, size.screenBottom) }]}
        showsVerticalScrollIndicator={false}
        alwaysBounceVertical={false}
      >
        <Hero />
        <View style={styles.body}>
          <View style={styles.blocks}>
            <View style={styles.titleRow}>
              <View style={styles.titleText}>
                <Text style={styles.when}>{t('today:mealSubtitle', { slot: slotName(t, `today:slots.${meal.slot}`, meal.slot), time: meal.time })}</Text>
                <Text style={styles.title} accessibilityRole="header">
                  {meal.title}
                </Text>
              </View>
              <Text style={styles.kcal}>
                {number(eaten(meal.items, 'kcal'))} <Text style={styles.kcalUnit}>{t('kcal')}</Text>
              </Text>
            </View>
            {meal.ate_as_advised !== null && (
              <View style={[styles.pill, { backgroundColor: (meal.ate_as_advised ? pills.all : pills.info).background }]}>
                <Text style={[styles.pillText, { color: (meal.ate_as_advised ? pills.all : pills.info).color }]}>
                  {meal.ate_as_advised ? t('asAdvised') : t('notAsAdvised')}
                </Text>
              </View>
            )}
            <View style={styles.macros}>
              {macros.map((macro) => (
                <View key={macro.label} style={styles.macro} accessible>
                  <Text style={[styles.macroValue, { color: macro.color }]}>{macro.value}</Text>
                  <Text style={styles.macroLabel}>{macro.label}</Text>
                </View>
              ))}
            </View>
            <View style={styles.items}>
              {meal.items.map((item, i) => (
                <View key={item.id} style={[styles.item, i < meal.items.length - 1 && styles.itemLine]} accessible>
                  <Text style={styles.itemName}>{item.portion_label ? t('item', { name: item.name, portion: item.portion_label }) : item.name}</Text>
                  <Text style={styles.itemKcal}>{t('today:kcal', { value: number(item.kcal * item.eaten_fraction) })}</Text>
                </View>
              ))}
            </View>
          </View>
          <View style={styles.actions}>
            <ActionButton label={t('edit')} onPress={() => router.push({ pathname: '/meal/[id]', params: { id: meal.id, edit: '1' } })} />
            <ActionButton label={t('save')} onPress={save} disabled={saving} />
          </View>
        </View>
      </ScrollView>
      <ErrorDialog visible={error} onDismiss={() => setError(false)} />
    </View>
  );
}

function EditMeal({ meal, userId }: { meal: Meal; userId: string }) {
  const { t } = useTranslation('meal');
  const lang = useLang();
  const [fractions, setFractions] = useState(() => meal.items.map((item) => item.eaten_fraction));
  /** Foods picked in the search, with what was eaten of them; stored on "Kaydet". */
  const [added, setAdded] = useState<Picked[]>([]);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState(false);
  const bounded = (f: number) => Math.min(MAX_AMOUNT, Math.max(0, f));
  const step = (i: number, by: number) => setFractions((all) => all.map((f, j) => (j === i ? bounded(f + by) : f)));
  const stepAdded = (i: number, by: number) => setAdded((all) => all.map((a, j) => (j === i ? { ...a, amount: bounded(a.amount + by) } : a)));

  useFocusEffect(
    useCallback(() => {
      const picked = takePicks();
      if (picked.length > 0) setAdded((all) => [...all, ...picked]);
    }, []),
  );
  const rows = added.map(({ portion, amount }) => addedRow(portion, amount, amountText(portion, 1, lang)));

  const save = async () => {
    setBusy(true);
    try {
      await saveFractions(meal, fractions);
      await addItems(meal, userId, rows.filter((row) => row.eaten_fraction > 0));
      router.back();
    } catch {
      setError(true);
    }
    setBusy(false);
  };
  const remove = async () => {
    setConfirm(false);
    setBusy(true);
    try {
      await deleteMeal(meal);
      router.dismissTo('/');
    } catch {
      setError(true);
    }
    setBusy(false);
  };

  return (
    <Screen
      back={{ label: t('back'), onPress: () => router.back() }}
      title={t('fix.title')}
      headerGap={space.xxl}
      footer={
        <View style={styles.footer}>
          <Button label={t('fix.save')} onPress={save} loading={busy} />
          <Pressable
            onPress={() => setConfirm(true)}
            disabled={busy}
            accessibilityRole="button"
            style={({ pressed }) => [styles.delete, pressed && styles.pressed]}
          >
            <Text style={styles.deleteText}>{t('fix.delete')}</Text>
          </Pressable>
        </View>
      }
    >
      <View style={styles.blocks}>
        <Text style={styles.subtitle}>{t('fix.subtitle')}</Text>
        <View style={styles.editItems}>
          {meal.items.map((item, i) => {
            const fraction = fractions[i] ?? item.eaten_fraction;
            return (
              <View key={item.id} style={[styles.editRow, i < meal.items.length - 1 && styles.itemLine]}>
                <Text style={styles.editName}>{item.name}</Text>
                <View style={styles.stepper}>
                  <StepButton icon="minus" label={t('fix.decrease', { name: item.name })} onPress={() => step(i, -AMOUNT_STEP)} disabled={fraction <= 0} />
                  <Text style={styles.amount} numberOfLines={1} adjustsFontSizeToFit>
                    {amountLabel(item, fraction, lang)}
                  </Text>
                  <StepButton icon="plus" label={t('fix.increase', { name: item.name })} onPress={() => step(i, AMOUNT_STEP)} disabled={fraction >= MAX_AMOUNT} />
                </View>
              </View>
            );
          })}
          {rows.map((row, i) => (
            <View key={`added-${i}`} style={[styles.editRow, styles.itemLineAbove]}>
              <Text style={styles.editName}>{row.name}</Text>
              <View style={styles.stepper}>
                <StepButton icon="minus" label={t('fix.decrease', { name: row.name })} onPress={() => stepAdded(i, -AMOUNT_STEP)} disabled={row.eaten_fraction <= 0} />
                <Text style={styles.amount} numberOfLines={1} adjustsFontSizeToFit>
                  {amountLabel(row, row.eaten_fraction, lang)}
                </Text>
                <StepButton icon="plus" label={t('fix.increase', { name: row.name })} onPress={() => stepAdded(i, AMOUNT_STEP)} disabled={row.eaten_fraction >= MAX_AMOUNT} />
              </View>
            </View>
          ))}
        </View>
        <Pressable
          onPress={() => router.push({ pathname: '/food/search', params: { pick: '1' } })}
          accessibilityRole="button"
          style={({ pressed }) => [styles.addMissing, pressed && styles.pressed]}
        >
          <Icon name="plus" color={colors.accent} size={size.iconSmall} strokeWidth={2.5} />
          <Text style={styles.addMissingText}>{t('fix.addMissing')}</Text>
        </Pressable>
      </View>
      <ConfirmDialog
        visible={confirm}
        title={t('deleteDialog.title')}
        message={t(meal.today ? 'deleteDialog.messageToday' : 'deleteDialog.message', {
          title: meal.title,
          kcal: formatNumber(eaten(meal.items, 'kcal'), lang),
        })}
        actions={[
          { label: t('deleteDialog.cancel'), onPress: () => setConfirm(false), preferred: true },
          { label: t('deleteDialog.confirm'), onPress: remove, tone: 'destructive' },
        ]}
        onDismiss={() => setConfirm(false)}
      />
      <ErrorDialog visible={error} onDismiss={() => setError(false)} />
    </Screen>
  );
}

/** As on board 116 and the camera's fix screen: "1 porsiyon" → "1,5 porsiyon"; grams when the portion label
 * does not start with a number. */
function amountLabel(item: Pick<MealItem, 'portion_label' | 'grams'>, fraction: number, lang: Lang): string {
  const portion = item.portion_label ? splitPortion(item.portion_label) : null;
  const value = portion ? portion.count * fraction : item.grams * fraction;
  return `${formatNumber(value, lang, Number.isInteger(value) ? 0 : 1)} ${portion ? portion.unit : 'g'}`.trim();
}

type ActionButtonProps = { label: string; onPress: () => void; disabled?: boolean };

/** Board 44's two buttons: the secondary button without side padding, so that "Öğünlerime kaydet"
 * stays on one line in half the width. */
function ActionButton({ label, onPress, disabled = false }: ActionButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      style={({ pressed }) => [styles.action, pressed && styles.pressed]}
    >
      <Text style={styles.actionText} numberOfLines={1} adjustsFontSizeToFit>
        {label}
      </Text>
    </Pressable>
  );
}

type StepButtonProps = { icon: 'minus' | 'plus'; label: string; onPress: () => void; disabled: boolean };

function StepButton({ icon, label, onPress, disabled }: StepButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [styles.stepButton, pressed && styles.pressed]}
    >
      <Icon name={icon} color={disabled ? colors.textMuted : colors.text} size={16} strokeWidth={2.5} />
    </Pressable>
  );
}

/** A write that did not go through: nothing changed, the user tries again. */
function ErrorDialog({ visible, onDismiss }: { visible: boolean; onDismiss: () => void }) {
  const { t } = useTranslation('meal');
  return (
    <ConfirmDialog
      visible={visible}
      title={t('error.title')}
      message={t('error.message')}
      actions={[{ label: t('error.ok'), onPress: onDismiss, preferred: true }]}
      onDismiss={onDismiss}
    />
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.canvas },
  pressed: { opacity: 0.8 },
  hero: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.dialog },
  heroBack: {
    position: 'absolute',
    left: size.screenSide,
    width: size.touch,
    height: size.touch,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
    backgroundColor: colors.canvas,
  },
  detail: { flexGrow: 1 },
  body: { flexGrow: 1, justifyContent: 'space-between', gap: space.xxl, paddingTop: space.x3, paddingHorizontal: size.screenSide },
  blocks: { gap: space.xxl },
  titleRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: space.lg },
  titleText: { flexShrink: 1, gap: space.xs },
  when: { fontFamily: fontFamily[500], fontSize: 13, lineHeight: 16.9, color: colors.textMuted },
  title: { ...typography.greeting, lineHeight: 27.6, color: colors.text },
  kcal: { ...typography.figure, lineHeight: 26, color: colors.text },
  kcalUnit: { ...typography.itemTitle, letterSpacing: 0, color: colors.textMuted },
  pill: { alignSelf: 'flex-start', paddingVertical: space.xs, paddingHorizontal: space.lg, borderRadius: radius.pill },
  pillText: { ...typography.noteStrong },
  macros: { flexDirection: 'row', gap: space.md },
  macro: {
    flex: 1,
    gap: space.xxs,
    paddingVertical: space.ml,
    paddingHorizontal: space.lg,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.controlSmall,
    backgroundColor: colors.card,
  },
  macroValue: { fontFamily: fontFamily[700], fontSize: 17, lineHeight: 22 },
  macroLabel: { ...typography.caption, color: colors.textMuted },
  items: {
    paddingVertical: space.xxs,
    paddingHorizontal: space.xxl,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.panel,
    backgroundColor: colors.card,
  },
  item: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.lg, minHeight: ITEM_ROW },
  itemLine: { borderBottomWidth: 1, borderColor: colors.line },
  itemLineAbove: { borderTopWidth: 1, borderColor: colors.line },
  itemName: { ...typography.bodySmallStrong, flexShrink: 1, color: colors.text },
  itemKcal: { ...typography.itemTitle, flexShrink: 0, color: colors.text },
  actions: { flexDirection: 'row', gap: space.ml },
  action: {
    flex: 1,
    minHeight: size.button,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.control,
    backgroundColor: colors.card,
  },
  actionText: { ...typography.buttonSecondary, color: colors.text },
  subtitle: { ...typography.bodySmall, color: colors.textMuted },
  editItems: {
    paddingVertical: space.xxs,
    paddingLeft: space.xxl,
    paddingRight: space.md,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.card,
    backgroundColor: colors.card,
  },
  editRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md, minHeight: EDIT_ROW },
  editName: { ...typography.buttonSecondary, flexShrink: 1, color: colors.text },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  stepButton: {
    width: size.touch,
    height: size.touch,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.thumb,
    backgroundColor: colors.line,
  },
  amount: { ...typography.noteStrong, width: AMOUNT_WIDTH, textAlign: 'center', color: colors.text },
  addMissing: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.md,
    minHeight: ADD_HEIGHT,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.lineStrong,
    borderRadius: radius.control,
  },
  addMissingText: { ...typography.buttonSecondary, color: colors.accent },
  footer: { gap: space.xs },
  delete: { minHeight: size.touch, alignItems: 'center', justifyContent: 'center' },
  // Pink is the destructive colour of the dialogs (ConfirmDialog).
  deleteText: { ...typography.row, color: colors.fat },
});
