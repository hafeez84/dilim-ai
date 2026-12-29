// Board 43 Telafi: after "Hepsini yedim" took the day over its target, the ways to make up for it
// from rules.ts `recovery` (FR-026). Choosing the smaller targets writes day_adjustments.
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { OptionRow } from '@/components/OptionRow';
import { Screen } from '@/components/Screen';
import { formatNumber } from '@/lib/format';
import { online, showOffline } from '@/lib/offlineQueue';
import { useLang } from '@/lib/onboardingStore';
import type { Recovery } from '@/lib/rules';
import { applyReduction, backToToday, recoveryFor } from '@/lib/scanFlow';
import { colors, fontFamily, radius, space, typography } from '@/theme/tokens';

const GAP = 20;
const CARD_PADDING = 18;
const OPTIONS_GAP = 10;
const text = { ...typography.body, lineHeight: 21.75 };
const label = { fontFamily: fontFamily[500], fontSize: 14, lineHeight: 18.2 };
const big = { fontFamily: fontFamily[700], fontSize: 32, lineHeight: 32, letterSpacing: -0.64 };
const unit = { fontFamily: fontFamily[600], fontSize: 15 };
const section = { fontFamily: fontFamily[600], fontSize: 14, lineHeight: 19.6 };

type Choice = 'walk' | 'less' | 'none';

export default function OverTargetScreen() {
  const { t } = useTranslation('scan');
  const lang = useLang();
  const params = useLocalSearchParams<{ meal: string; date: string; plate: string; total: string; over: string }>();
  const over = Number(params.over);
  const [found, setFound] = useState<{ options: Recovery; tomorrowKcal: number } | null>(null);
  const [choice, setChoice] = useState<Choice | null>(null);
  const [busy, setBusy] = useState(false);
  const n = (value: number) => formatNumber(value, lang);

  useEffect(() => {
    let shown = true;
    recoveryFor(over, params.date)
      .then((result) => {
        if (!shown) return;
        setFound(result);
        // The board preselects the first way offered.
        setChoice(result.options.walkMinutes !== undefined ? 'walk' : result.options.tomorrowDelta.length > 0 ? 'less' : 'none');
      })
      .catch((error: unknown) => console.warn('no recovery options', error));
    return () => {
      shown = false;
    };
  }, [over, params.date]);

  const done = async () => {
    setBusy(true);
    try {
      if (choice === 'less' && found) await applyReduction(params.meal, params.date, found.options.tomorrowDelta);
      backToToday();
    } catch (error) {
      if (!(await online())) showOffline(true);
      else console.warn('adjustment not saved', error);
    } finally {
      setBusy(false);
    }
  };

  const options = found?.options;
  const deltas = options?.tomorrowDelta ?? [];
  return (
    <Screen back={{ label: t('back'), onPress: () => router.back() }} headerGap={GAP} footer={<Button label={t('over.ok')} loading={busy} onPress={() => void done()} />}>
      <View style={styles.column}>
        <View style={styles.intro}>
          <Text style={styles.title} accessibilityRole="header">
            {t('over.title')}
          </Text>
          <Text style={styles.text}>{t('over.text', { plate: n(Number(params.plate)), total: n(Number(params.total)) })}</Text>
        </View>

        <View style={styles.card} accessible>
          <Text style={styles.label}>{t('over.label')}</Text>
          <Text style={styles.big}>
            {t('over.value', { kcal: n(over) })} <Text style={styles.unit}>{t('over.unit')}</Text>
          </Text>
        </View>

        {options && (
          <View style={styles.options} accessibilityRole="radiogroup">
            <Text style={styles.section} accessibilityRole="header">
              {t('over.section')}
            </Text>
            {options.walkMinutes !== undefined && (
              <OptionRow
                label={t('over.walk', { minutes: n(options.walkMinutes) })}
                description={t('over.walkNote')}
                selected={choice === 'walk'}
                onPress={() => setChoice('walk')}
              />
            )}
            {deltas.length > 0 && (
              <OptionRow
                label={deltas.length === 1 ? t('over.less', { kcal: n(-(deltas[0] ?? 0)) }) : t('over.lessDays', { days: n(deltas.length) })}
                description={t('over.lessNote', { kcal: n(found?.tomorrowKcal ?? 0) })}
                selected={choice === 'less'}
                onPress={() => setChoice('less')}
              />
            )}
            <OptionRow label={t('over.none')} description={t('over.noneNote', { kcal: n(over) })} selected={choice === 'none'} onPress={() => setChoice('none')} />
          </View>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  column: { gap: GAP },
  intro: { gap: space.md },
  title: { ...typography.title, color: colors.text },
  text: { ...text, color: colors.textMuted },
  card: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: space.md,
    padding: CARD_PADDING,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.card,
    backgroundColor: colors.card,
  },
  label: { ...label, flexShrink: 1, color: colors.textMuted },
  big: { ...big, color: colors.carbsInk },
  unit: unit,
  options: { gap: OPTIONS_GAP },
  section: { ...section, color: colors.textMuted },
});
