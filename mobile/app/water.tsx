// Board 53 SuEkle: the water sheet over the screen it was opened from. The day's water is the sum
// of water_logs, the goal rules.ts's waterGoal; a glass or a bottle adds one row and closes the
// sheet. `?date=` adds to that day (from the day detail); without it, to today.
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Sheet } from '@/components/Sheet';
import { formatNumber } from '@/lib/format';
import { addWater, today, waterOn } from '@/lib/logging';
import { BOTTLE_ML, GLASS_ML, glasses } from '@/lib/logView';
import { useLang } from '@/lib/onboardingStore';
import { useFocusLoad } from '@/lib/progress';
import type { IsoDate } from '@/lib/rules';
import { colors, fontFamily, radius, space, typography } from '@/theme/tokens';

// Board 53's sizes and type that the tokens do not have.
const GAP = 18;
const CUP_HEIGHT = 44;
const CUP_GAP = 6;
const CUP_RADIUS = 10;
const AMOUNT_HEIGHT = 64;
const total = { fontFamily: fontFamily[500], fontSize: 14, lineHeight: 16.8 };
const totalStrong = { fontFamily: fontFamily[700] };
const amountTitle = { fontFamily: fontFamily[700], fontSize: 16, lineHeight: 19.2 };
const amountMl = { fontFamily: fontFamily[500], fontSize: 12, lineHeight: 14.4 };

async function loadWater(date: IsoDate | undefined) {
  const day = date ?? (await today());
  return { day, ...(await waterOn(day)) };
}

export default function WaterSheet() {
  const { t } = useTranslation('log');
  const lang = useLang();
  const { date } = useLocalSearchParams<{ date?: IsoDate }>();
  const water = useFocusLoad(useCallback(() => loadWater(date), [date]));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const n = (value: number) => formatNumber(value, lang);
  const cups = water && glasses(water.ml, water.goal);

  const add = async (ml: number) => {
    if (!water || saving) return;
    setSaving(true);
    setError(false);
    try {
      await addWater(water.day, ml);
      router.back();
    } catch (e) {
      console.warn('water not saved', e);
      setError(true);
      setSaving(false);
    }
  };

  return (
    <Sheet visible onClose={() => router.back()} gap={GAP}>
      <View style={styles.head}>
        <Text style={[typography.header, styles.text]} accessibilityRole="header">
          {t('water.title')}
        </Text>
        {water && (
          <Text style={[total, styles.muted]}>
            <Text style={[totalStrong, styles.drunk]}>{n(water.ml)}</Text>
            {t('water.goal', { goal: n(water.goal) })}
          </Text>
        )}
      </View>
      {cups && (
        <View style={styles.cups} accessible accessibilityRole="image" accessibilityLabel={t('water.glassesLabel', { count: cups.drunk, goal: cups.goal })}>
          {Array.from({ length: cups.goal }, (_, i) => (
            <View key={i} style={[styles.cup, { backgroundColor: i < cups.drunk ? colors.protein : colors.line }]} />
          ))}
        </View>
      )}
      <View style={styles.amounts}>
        <Amount title={t('water.glass')} ml={t('water.ml', { ml: n(GLASS_ML) })} primary onPress={() => void add(GLASS_ML)} />
        <Amount title={t('water.bottle')} ml={t('water.ml', { ml: n(BOTTLE_ML) })} onPress={() => void add(BOTTLE_ML)} />
      </View>
      {error && <Text style={styles.error}>{t('error.unknown')}</Text>}
      <Button label={t('water.cancel')} variant="text" onPress={() => router.back()} />
    </Sheet>
  );
}

function Amount({ title, ml, primary = false, onPress }: { title: string; ml: string; primary?: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${ml}`}
      style={({ pressed }) => [styles.amount, primary ? styles.primary : styles.secondary, pressed && styles.pressed]}
    >
      <Text style={[amountTitle, { color: primary ? colors.onAccent : colors.text }]}>{title}</Text>
      <Text style={[amountMl, { color: primary ? colors.onAccent : colors.textMuted }]}>{ml}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: space.md },
  text: { color: colors.text },
  muted: { color: colors.textMuted },
  drunk: { color: colors.protein },
  cups: { flexDirection: 'row', gap: CUP_GAP },
  cup: { flex: 1, height: CUP_HEIGHT, borderRadius: CUP_RADIUS },
  amounts: { flexDirection: 'row', gap: space.ml },
  amount: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.xxs, minHeight: AMOUNT_HEIGHT, borderRadius: radius.control },
  primary: { backgroundColor: colors.accent },
  secondary: { borderWidth: 1, borderColor: colors.line, backgroundColor: colors.canvas },
  pressed: { opacity: 0.8 },
  error: { ...typography.note, textAlign: 'center', color: colors.carbs },
});
