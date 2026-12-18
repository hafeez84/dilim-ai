// Board 42 Duzelt: the user renames an item (tap its name), changes its amount in half portions or
// takes it to 0 to remove it, and gets the advice recomputed (kind `items`). A corrected item is
// remembered as the user's own food when the meal is logged (FR-170, scanFlow.ts `logMeal`).
// "Eksik bir şey ekle" picks a food in the search (`/food/search?pick=1`); it joins the list here
// at one portion, and is not a correction of the analysis.
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { Screen } from '@/components/Screen';
import { adviceItemOf } from '@/lib/foodList';
import { amountText as portionText, takePicks } from '@/lib/foods';
import { formatNumber, type Lang } from '@/lib/format';
import { useLang } from '@/lib/onboardingStore';
import { AMOUNT_STEP, asCategory, correctedItem, MAX_AMOUNT, splitPortion, type AdviceItem } from '@/lib/scan';
import { correct, currentScan, go, presetScan } from '@/lib/scanFlow';
import { colors, fontFamily, radius, size, space, typography } from '@/theme/tokens';

const ROW_HEIGHT = 60;
const STEP_BUTTON = 44;
const AMOUNT_WIDTH = 64;
const ADD_HEIGHT = 48;
const NOTE_HEIGHT = 52;
const name = { fontFamily: fontFamily[600], fontSize: 15 };
const amountText = { fontFamily: fontFamily[600], fontSize: 14, lineHeight: 18.2 };
const add = { fontFamily: fontFamily[600], fontSize: 15, lineHeight: 19.5 };
const note = { fontFamily: fontFamily[400], fontSize: 15 };

/** `added`: picked in the search, not recognised in the photo. */
type Row = { item: AdviceItem; name: string; amount: number; added?: boolean };

/** "1 şiş" → "1,5 şiş" at 1.5 portions; grams when the label starts without a number. */
function amountLabel({ item, amount }: Row, lang: Lang): string {
  const portion = splitPortion(item.portion_label);
  const value = portion ? portion.count * amount : item.grams * amount;
  return `${formatNumber(value, lang, Number.isInteger(value) ? 0 : 1)} ${portion ? portion.unit : 'g'}`.trim();
}

export default function FixScreen() {
  const { t } = useTranslation('scan');
  const lang = useLang();
  const params = useLocalSearchParams<{ preset?: string }>();
  if (__DEV__ && params.preset === 'board') presetScan();
  const scan = currentScan();
  const [rows, setRows] = useState<Row[]>(() => (scan?.advice?.items ?? []).map((item) => ({ item, name: item.name, amount: 1 })));
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);

  // Back from the search with a food (or a saved meal's foods): they join the list.
  useFocusEffect(
    useCallback(() => {
      const picked = takePicks();
      if (picked.length === 0) return;
      setRows((all) => [
        ...all,
        ...picked.map(({ portion, amount }) => ({
          item: { ...adviceItemOf({ ...portion, label: portionText(portion, 1, lang) }), category: asCategory(portion.category) },
          name: portion.name,
          amount,
          added: true,
        })),
      ]);
    }, [lang]),
  );
  if (!scan) return null;

  const change = (i: number, next: Partial<Row>) => setRows((all) => all.map((row, n) => (n === i ? { ...row, ...next } : row)));
  const kept = rows.filter((row) => row.amount > 0);

  const update = async () => {
    setBusy(true);
    // Each changed item, and one corrected before, keeps the name the analysis first gave it.
    const recognisedAs: Record<string, string> = {};
    const items = kept.map((row) => {
      const renamed = row.name.trim() || row.item.name;
      const earlier = scan.recognisedAs[row.item.name];
      const corrected = earlier !== undefined || renamed !== row.item.name || row.amount !== 1;
      if (corrected && !row.added) recognisedAs[renamed] = earlier ?? row.item.name;
      return correctedItem(row.item, renamed, row.amount, amountLabel(row, lang));
    });
    const next = await correct(items, text, recognisedAs);
    setBusy(false);
    if (next.screen === 'advice') router.back();
    else go(next);
  };

  return (
    <Screen
      back={{ label: t('back'), onPress: () => router.back() }}
      title={t('fix.title')}
      headerGap={space.xxl}
      footer={
        <View style={styles.footer}>
          <Text style={styles.remember}>{t('fix.remember')}</Text>
          <Button label={t('fix.update')} loading={busy} disabled={kept.length === 0} onPress={() => void update()} />
        </View>
      }
    >
      <View style={styles.column}>
        <Text style={styles.text}>{t('fix.text')}</Text>

        <View style={styles.card}>
          {rows.map((row, i) => (
            <View key={i} style={[styles.row, i < rows.length - 1 && styles.rowLine, row.amount === 0 && styles.removed]}>
              <TextInput
                value={row.name}
                onChangeText={(value) => change(i, { name: value })}
                accessibilityLabel={t('fix.name')}
                maxLength={80}
                selectionColor={colors.accent}
                cursorColor={colors.accent}
                keyboardAppearance="dark"
                returnKeyType="done"
                style={styles.name}
              />
              <View style={styles.stepper}>
                <StepButton
                  icon="minus"
                  label={t('fix.less', { name: row.name })}
                  onPress={() => change(i, { amount: Math.max(0, row.amount - AMOUNT_STEP) })}
                />
                <Text style={styles.amount} numberOfLines={1} adjustsFontSizeToFit>
                  {amountLabel(row, lang)}
                </Text>
                <StepButton
                  icon="plus"
                  label={t('fix.more', { name: row.name })}
                  onPress={() => change(i, { amount: Math.min(MAX_AMOUNT, row.amount + AMOUNT_STEP) })}
                />
              </View>
            </View>
          ))}
        </View>

        <Pressable
          onPress={() => router.push({ pathname: '/food/search', params: { pick: '1' } })}
          accessibilityRole="button"
          style={({ pressed }) => [styles.add, pressed && styles.pressed]}
        >
          <Icon name="plus" color={colors.accent} size={size.iconSmall} strokeWidth={2.5} />
          <Text style={styles.addText}>{t('fix.add')}</Text>
        </Pressable>

        <View style={styles.noteBlock}>
          <Text style={styles.noteLabel} importantForAccessibility="no" accessibilityElementsHidden>
            {t('fix.note')}
          </Text>
          <TextInput
            value={text}
            onChangeText={setText}
            accessibilityLabel={t('fix.note')}
            accessibilityHint={t('fix.remember')}
            placeholder={t('fix.notePlaceholder')}
            placeholderTextColor={colors.textMuted}
            maxLength={300}
            selectionColor={colors.accent}
            cursorColor={colors.accent}
            keyboardAppearance="dark"
            style={styles.note}
          />
        </View>
      </View>
    </Screen>
  );
}

function StepButton({ icon, label, onPress }: { icon: 'minus' | 'plus'; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => [styles.step, pressed && styles.pressed]}>
      <Icon name={icon} color={colors.text} size={16} strokeWidth={2.5} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  column: { gap: space.xxl },
  text: { ...typography.bodySmall, color: colors.textMuted },
  card: {
    paddingVertical: space.xxs,
    paddingLeft: space.xxl,
    paddingRight: space.md,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.card,
    backgroundColor: colors.card,
  },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md, minHeight: ROW_HEIGHT },
  rowLine: { borderBottomWidth: 1, borderColor: colors.line },
  removed: { opacity: 0.5 },
  name: { ...name, flex: 1, paddingVertical: 0, color: colors.text },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  step: { width: STEP_BUTTON, height: STEP_BUTTON, alignItems: 'center', justifyContent: 'center', borderRadius: radius.thumb, backgroundColor: colors.line },
  amount: { ...amountText, width: AMOUNT_WIDTH, textAlign: 'center', color: colors.text },
  add: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.md,
    height: ADD_HEIGHT,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.lineStrong,
    borderRadius: radius.control,
  },
  addText: { ...add, color: colors.accent },
  noteBlock: { gap: space.md },
  noteLabel: { ...typography.noteStrong, color: colors.textMuted },
  note: {
    ...note,
    height: NOTE_HEIGHT,
    paddingHorizontal: space.xxl,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.control,
    backgroundColor: colors.card,
    color: colors.text,
  },
  footer: { gap: space.md },
  remember: { ...typography.fine, textAlign: 'center', color: colors.textMuted },
  pressed: { opacity: 0.8 },
});
