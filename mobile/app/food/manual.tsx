// Board 50 ElleEkle: a food typed in by hand. A name and calories are enough (FR-072, scenario 12);
// the meal is the one the clock gives (FR-030), and "Kayıtlılara ekle" keeps the food among the
// user's own foods. The calories and grams are the user's own figures, stored as typed.
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { TextField } from '@/components/TextField';
import { Toggle } from '@/components/Toggle';
import { logManual } from '@/lib/logging';
import { manualItem, type ManualForm } from '@/lib/logView';
import { online } from '@/lib/offlineQueue';
import { useLang } from '@/lib/onboardingStore';
import { backToToday } from '@/lib/scanFlow';
import { colors, space, typography } from '@/theme/tokens';

/** Board 50: 18 points between the blocks, 10 between the fields of a row. */
const GAP = 18;
const NAME_MAX = 80;
const NUMBER_MAX = 6;

const empty: ManualForm = { name: '', portion: '', kcal: '', protein: '', carbs: '', fat: '' };
/** Development only (`?preset=board`): board 50's entry, to lay the screen beside its board. */
const board: ManualForm = { name: 'Annemin kuru fasulyesi', portion: '1 kase', kcal: '310', protein: '18', carbs: '41', fat: '8' };

export default function ManualScreen() {
  const { t } = useTranslation('log');
  const lang = useLang();
  const { preset } = useLocalSearchParams<{ preset?: string }>();
  const [form, setForm] = useState(__DEV__ && preset === 'board' ? board : empty);
  const [keep, setKeep] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<'offline' | 'unknown'>();
  const item = manualItem(form, t('manual.onePortion'));
  const field = (key: keyof ManualForm) => ({ value: form[key], onChangeText: (value: string) => setForm((f) => ({ ...f, [key]: value })) });

  const add = async () => {
    if (!item) return;
    setSaving(true);
    setError(undefined);
    try {
      await logManual(item, keep, lang);
      backToToday();
    } catch (e) {
      console.warn('manual entry not logged', e);
      setError((await online()) ? 'unknown' : 'offline');
      setSaving(false);
    }
  };

  return (
    <Screen
      back={{ label: t('back'), onPress: () => router.back() }}
      title={t('manual.title')}
      headerGap={GAP}
      footer={
        <View style={styles.footer}>
          {error && <Text style={styles.error}>{t(`error.${error}`)}</Text>}
          <Button label={t('manual.add')} onPress={() => void add()} loading={saving} disabled={!item} />
        </View>
      }
    >
      <View style={styles.blocks}>
        <TextField small label={t('manual.name')} maxLength={NAME_MAX} autoCapitalize="sentences" returnKeyType="next" {...field('name')} />
        <View style={styles.row}>
          <View style={styles.cell}>
            <TextField small label={t('manual.portion')} maxLength={NAME_MAX} {...field('portion')} />
          </View>
          <View style={styles.cell}>
            <TextField small label={t('manual.kcal')} keyboardType="number-pad" maxLength={4} {...field('kcal')} />
          </View>
        </View>
        <Text style={styles.hint}>{t('manual.hint')}</Text>
        <View style={styles.row}>
          <View style={styles.cell}>
            <TextField small label={t('manual.protein')} labelColor={colors.proteinInk} keyboardType="decimal-pad" maxLength={NUMBER_MAX} {...field('protein')} />
          </View>
          <View style={styles.cell}>
            <TextField small label={t('manual.carbs')} labelColor={colors.carbsInk} keyboardType="decimal-pad" maxLength={NUMBER_MAX} {...field('carbs')} />
          </View>
          <View style={styles.cell}>
            <TextField small label={t('manual.fat')} labelColor={colors.fatInk} keyboardType="decimal-pad" maxLength={NUMBER_MAX} {...field('fat')} />
          </View>
        </View>
        <Toggle checked={keep} onChange={setKeep} label={t('manual.keep')} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  blocks: { gap: GAP },
  row: { flexDirection: 'row', gap: space.ml },
  cell: { flex: 1 },
  hint: { ...typography.note, color: colors.textMuted },
  footer: { gap: space.md },
  error: { ...typography.note, textAlign: 'center', color: colors.carbsInk },
});
