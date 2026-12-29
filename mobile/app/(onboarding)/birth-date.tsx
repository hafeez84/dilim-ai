import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { OptionRow } from '@/components/OptionRow';
import { Screen, ScreenTitle } from '@/components/Screen';
import { Sheet } from '@/components/Sheet';
import { SelectField } from '@/components/TextField';
import { config } from '@/lib/config';
import { formatLongDate, type Lang } from '@/lib/format';
import { isAdult, today } from '@/lib/onboardingFlow';
import { useQuestion } from '@/lib/onboardingStore';
import { PARAMS } from '@/lib/rules';
import { colors, pills, space, typography } from '@/theme/tokens';

type Parts = { day: number; month: number; year: number };
type Field = keyof Parts;

const pad = (n: number) => String(n).padStart(2, '0');
/** The month's name is the longest value ("September"); the three cells share the row 1 : 2 : 1.3. */
const CELL_WIDTH = { day: 1, month: 2, year: 1.3 } as const;
const toIso = ({ day, month, year }: Parts) => `${year}-${pad(month)}-${pad(day)}`;
const daysIn = (month: number, year: number) => new Date(Date.UTC(year, month, 0)).getUTCDate();
/** "Mart": the month of formatLongDate ("1 Mart 2000", "1. März 2000"). */
const monthName = (month: number, lang: Lang) => formatLongDate(`2000-${pad(month)}-01`, lang).split(' ')[1] ?? '';

/** The picker's rows: 56 high (OptionRow compact) with 10 between them. */
const ROW = 66;
const LIST_HEIGHT = 5.5 * ROW;
/** Years offered: from 10 to 100 years ago, so that the under-18 stop can still be reached. */
const YEARS = { newest: 10, oldest: 100 };

/** Board 04 Dogum, and board 88 YasSiniri when the date makes the user younger than 18 (FR-008). */
export default function BirthDateScreen() {
  const { t } = useTranslation('onboarding');
  const { answers, back, progress, advance, lang } = useQuestion('birth-date');
  const thisYear = Number(today().slice(0, 4));
  const stored = answers.birthDate;
  const [draft, setDraft] = useState<Parts>();
  const [open, setOpen] = useState<Field | null>(null);
  const [tooYoung, setTooYoung] = useState(false);
  const parts: Parts = draft ??
    (stored
      ? { year: Number(stored.slice(0, 4)), month: Number(stored.slice(5, 7)), day: Number(stored.slice(8, 10)) }
      : { day: 1, month: 1, year: thisYear - 30 });

  const choose = (field: Field, value: number) => {
    const next = { ...parts, [field]: value };
    setDraft({ ...next, day: Math.min(next.day, daysIn(next.month, next.year)) });
    setOpen(null);
  };
  // An under-18 date is not stored: no plan may be made from it.
  const submit = () => (isAdult(toIso(parts), today()) ? advance({ birthDate: toIso(parts) }) : setTooYoung(true));

  if (tooYoung) {
    const fix = () => setTooYoung(false);
    return (
      <Screen
        back={{ label: back.label, onPress: fix }}
        headerGap={0}
        footer={
          <View style={styles.actions}>
            <Button label={t('underAge.fix')} onPress={fix} />
            <Button variant="secondary" label={t('underAge.restart')} onPress={() => router.dismissTo('/')} />
          </View>
        }
      >
        {/* An empty first block centres the message between the back button and the buttons. */}
        <View />
        <View style={styles.stop}>
          <View style={styles.stopIcon}>
            <Icon name="info" color={colors.carbsInk} size={40} />
          </View>
          <Text style={styles.stopTitle} accessibilityRole="header">
            {t('underAge.title', { product: config.productName, age: PARAMS.minAge })}
          </Text>
          <Text style={styles.stopText}>{t('underAge.text')}</Text>
        </View>
      </Screen>
    );
  }

  const choices: Record<Field, { value: number; label: string }[]> = {
    day: Array.from({ length: daysIn(parts.month, parts.year) }, (_, i) => ({ value: i + 1, label: String(i + 1) })),
    month: Array.from({ length: 12 }, (_, i) => ({ value: i + 1, label: monthName(i + 1, lang) })),
    year: Array.from({ length: YEARS.oldest - YEARS.newest + 1 }, (_, i) => {
      const year = thisYear - YEARS.newest - i;
      return { value: year, label: String(year) };
    }),
  };
  const fields: { field: Field; value: string }[] = [
    { field: 'day', value: String(parts.day) },
    { field: 'month', value: monthName(parts.month, lang) },
    { field: 'year', value: String(parts.year) },
  ];
  const selectedIndex = open ? choices[open].findIndex((c) => c.value === parts[open]) : 0;

  return (
    <Screen back={back} progress={progress} footer={<Button label={t('common:actions.continue')} onPress={submit} />}>
      <ScreenTitle title={t('birthDate.title')} subtitle={t('birthDate.subtitle')} />
      <View style={styles.row}>
        {fields.map(({ field, value }) => (
          <View key={field} style={{ flex: CELL_WIDTH[field] }}>
            <SelectField label={t(`birthDate.${field}`)} value={value} onPress={() => setOpen(field)} />
          </View>
        ))}
      </View>
      <Sheet visible={open !== null} onClose={() => setOpen(null)} title={open ? t(`birthDate.${open}`) : undefined} closeLabel={t('birthDate.close')} list>
        {open && (
          <ScrollView
            style={styles.list}
            contentContainerStyle={styles.listContent}
            contentOffset={{ x: 0, y: Math.max(0, selectedIndex * ROW - LIST_HEIGHT / 2 + ROW / 2) }}
            showsVerticalScrollIndicator={false}
          >
            {choices[open].map((c) => (
              <OptionRow key={c.value} label={c.label} selected={c.value === parts[open]} onPress={() => choose(open, c.value)} compact />
            ))}
          </ScrollView>
        )}
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space.ml },
  list: { height: LIST_HEIGHT },
  listContent: { gap: space.ml },
  actions: { gap: space.md },
  stop: { alignItems: 'center', gap: space.xxl },
  stopIcon: { width: 88, height: 88, alignItems: 'center', justifyContent: 'center', borderRadius: 44, backgroundColor: pills.half.background },
  // Board 88: 26/1.15/700, a little smaller than the 28-point titles of the questions.
  stopTitle: { ...typography.figure, lineHeight: 29.9, textAlign: 'center', color: colors.text },
  stopText: { ...typography.body, lineHeight: 22.5, textAlign: 'center', color: colors.textMuted },
});
