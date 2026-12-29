// Board 46 BarkodSonuc: a packaged product found by its barcode, or the values read from its label
// (the label mode of the camera), with the amount and one line on what is left of today. "Öğüne
// ekle" logs it into the next meal of the day (Today's), else the evening snack. A product from the
// barcode lookup names Open Food Facts, as its licence asks (D64).
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { AmountRow, MacroCells, NoteBox } from '@/components/FoodParts';
import { Screen } from '@/components/Screen';
import { useToday } from '@/lib/day';
import { AMOUNT_STEP, isDrink, MAX_AMOUNT, MIN_AMOUNT, splitLabel } from '@/lib/foodList';
import { amountText, logPortion, showProduct, shownProduct, type Product } from '@/lib/foods';
import { formatNumber } from '@/lib/format';
import { useLang } from '@/lib/onboardingStore';
import { backToToday, devNow } from '@/lib/scanFlow';
import { colors, fontFamily, radius, space, typography } from '@/theme/tokens';

const kcalFigure = { fontFamily: fontFamily[700], fontSize: 44, lineHeight: 44, letterSpacing: -1.32 };
const kcalUnit = { fontFamily: fontFamily[600], fontSize: 15, lineHeight: 19.5 };
const subtitle = { fontFamily: fontFamily[400], fontSize: 13, lineHeight: 18.2 };
const CARD_PADDING = 18;

/** Development only (`?preset=board`): board 46's product as drawn, "[MARKA]" included. */
const boardProduct: Product = {
  brand: '[MARKA]',
  source: 'barcode',
  portion: {
    food_id: null, name: 'Ayran', label: '300 ml şişe', grams: 300, category: 'dairy',
    kcal: 112, protein_g: 5, carbs_g: 8, fat_g: 7, fiber_g: 0, sugar_g: 8, sodium_mg: 0, estimated: false,
  },
};

export default function ProductScreen() {
  const { t } = useTranslation('food');
  const lang = useLang();
  const params = useLocalSearchParams<{ preset?: string }>();
  if (__DEV__ && params.preset === 'board') showProduct(boardProduct);
  const product = shownProduct();
  const today = useToday(devNow());
  const [amount, setAmount] = useState(1);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  if (!product) return null;

  const { portion } = product;
  const n = (value: number, decimals = 0) => formatNumber(value, lang, decimals);
  const label = amountText(portion, amount, lang);
  const { amount: size, word } = splitLabel(portion.label);
  const kcal = Math.round(portion.kcal * amount);
  const grams = (value: number) => t('grams', { value: n(Math.round(value * amount)) });
  const over = today ? kcal - today.left : 0;

  const add = async () => {
    if (!today) return;
    setBusy(true);
    setFailed(false);
    try {
      await logPortion(portion, amount, label, today.entrySlot ?? today.next?.slot ?? 'evening_snack', product.source);
      backToToday();
    } catch {
      setFailed(true);
      setBusy(false);
    }
  };

  return (
    <Screen
      back={{ label: t('back'), onPress: () => router.back() }}
      title={t('product.title')}
      headerGap={space.xxl}
      footer={
        <View style={styles.footer}>
          {failed && <Text style={styles.error}>{t('error')}</Text>}
          <Button label={t('add')} loading={busy} disabled={!today} onPress={() => void add()} />
        </View>
      }
    >
      <View style={styles.column}>
        <View style={styles.card}>
          <View style={styles.names}>
            <Text style={styles.name} accessibilityRole="header">
              {portion.name}
            </Text>
            <Text style={styles.subtitle}>{[product.brand, size ? `${size} ${word}` : portion.label].filter(Boolean).join(' · ')}</Text>
          </View>
          <View style={styles.kcalRow} accessible>
            <Text style={styles.kcal}>{n(kcal)}</Text>
            <Text style={styles.kcalUnit}>{t('kcal')}</Text>
          </View>
          <MacroCells
            cells={[
              { label: t('protein'), value: grams(portion.protein_g), color: colors.proteinInk },
              { label: t('carbs'), value: grams(portion.carbs_g), color: colors.carbsInk },
              { label: t('fat'), value: grams(portion.fat_g), color: colors.fatInk },
            ]}
          />
          {product.source === 'barcode' && <Text style={styles.source}>{t('product.source')}</Text>}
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
        {today && (
          <NoteBox
            warn={over > 0}
            text={`${t('product.left', { kcal: n(today.left) })} ${
              over > 0 ? t('product.over', { kcal: n(over) }) : t(isDrink(portion) ? 'product.drink' : 'product.eat')
            }`}
          />
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  column: { gap: space.xxl },
  card: { gap: space.xl, padding: CARD_PADDING, borderWidth: 1, borderColor: colors.line, borderRadius: radius.card, backgroundColor: colors.card },
  names: { gap: space.xs },
  name: { ...typography.cardTitle, color: colors.text },
  subtitle: { ...subtitle, color: colors.textMuted },
  kcalRow: { flexDirection: 'row', alignItems: 'baseline', gap: space.md },
  kcal: { ...kcalFigure, color: colors.text },
  kcalUnit: { ...kcalUnit, color: colors.textMuted },
  source: { ...typography.caption, color: colors.textMuted },
  footer: { gap: space.md },
  error: { ...typography.bodySmall, textAlign: 'center', color: colors.carbsInk },
});
