import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { Wheel, WheelFrame } from '@/components/Onboarding';
import { Screen, ScreenTitle } from '@/components/Screen';
import { config } from '@/lib/config';
import { formatLongDate, type Lang } from '@/lib/format';
import { isAdult, today } from '@/lib/onboardingFlow';
import { useQuestion } from '@/lib/onboardingStore';
import { PARAMS } from '@/lib/rules';
import { colors, pills, space, typography } from '@/theme/tokens';

type Parts = { day: number; month: number; year: number };

const pad = (n: number) => String(n).padStart(2, '0');
/** Board 04: the three wheels share the row 1 : 1.6 : 1.2, 80 ms apart as they enter. */
const COLUMN = { day: 1, month: 1.6, year: 1.2 } as const;
const COLUMN_DELAY = 80;
const toIso = ({ day, month, year }: Parts) => `${year}-${pad(month)}-${pad(day)}`;
const daysIn = (month: number, year: number) => new Date(Date.UTC(year, month, 0)).getUTCDate();
/** "Mart": the month of formatLongDate ("1 Mart 2000", "1. März 2000"). */
const monthName = (month: number, lang: Lang) => formatLongDate(`2000-${pad(month)}-01`, lang).split(' ')[1] ?? '';

/** Years offered: from 10 to 100 years ago, so that the under-18 stop can still be reached. */
const YEARS = { newest: 10, oldest: 100 };

/** Board 04 Dogum, and board 88 YasSiniri when the date makes the user younger than 18 (FR-008). */
export default function BirthDateScreen() {
  const { t } = useTranslation('onboarding');
  const { answers, back, progress, advance, lang } = useQuestion('birth-date');
  const thisYear = Number(today().slice(0, 4));
  const stored = answers.birthDate;
  const [draft, setDraft] = useState<Parts>();
  const [tooYoung, setTooYoung] = useState(false);
  const parts: Parts = draft ??
    (stored
      ? { year: Number(stored.slice(0, 4)), month: Number(stored.slice(5, 7)), day: Number(stored.slice(8, 10)) }
      : { day: 1, month: 1, year: thisYear - 30 });

  const choose = (field: keyof Parts, value: number) => {
    const next = { ...parts, [field]: value };
    setDraft({ ...next, day: Math.min(next.day, daysIn(next.month, next.year)) });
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

  const days = Array.from({ length: daysIn(parts.month, parts.year) }, (_, i) => String(i + 1));
  const months = Array.from({ length: 12 }, (_, i) => monthName(i + 1, lang));
  const years = Array.from({ length: YEARS.oldest - YEARS.newest + 1 }, (_, i) => thisYear - YEARS.oldest + i);

  return (
    <Screen back={back} progress={progress} footer={<Button label={t('common:actions.continue')} onPress={submit} />}>
      <ScreenTitle title={t('birthDate.title')} subtitle={t('birthDate.subtitle')} />
      <WheelFrame>
        <Wheel items={days} index={parts.day - 1} onChange={(i) => choose('day', i + 1)} flex={COLUMN.day} label={t('birthDate.day')} />
        <Wheel items={months} index={parts.month - 1} onChange={(i) => choose('month', i + 1)} flex={COLUMN.month} label={t('birthDate.month')} delay={COLUMN_DELAY} />
        <Wheel
          items={years.map(String)}
          index={Math.max(0, years.indexOf(parts.year))}
          onChange={(i) => choose('year', years[i] ?? parts.year)}
          flex={COLUMN.year}
          label={t('birthDate.year')}
          delay={2 * COLUMN_DELAY}
        />
      </WheelFrame>
    </Screen>
  );
}

const styles = StyleSheet.create({
  actions: { gap: space.md },
  stop: { alignItems: 'center', gap: space.xxl },
  stopIcon: { width: 88, height: 88, alignItems: 'center', justifyContent: 'center', borderRadius: 44, backgroundColor: pills.half.background },
  // Board 88: 26/1.15/700, a little smaller than the 28-point titles of the questions.
  stopTitle: { ...typography.figure, lineHeight: 29.9, textAlign: 'center', color: colors.text },
  stopText: { ...typography.body, lineHeight: 22.5, textAlign: 'center', color: colors.textMuted },
});
