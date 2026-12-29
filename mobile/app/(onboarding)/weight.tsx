import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Rise, Ruler, WEIGHT_RANGE, WeightValue } from '@/components/Onboarding';
import { Screen, ScreenTitle } from '@/components/Screen';
import { formatNumber } from '@/lib/format';
import { useQuestion } from '@/lib/onboardingStore';
import { colors, space, typography } from '@/theme/tokens';

/** Where the ruler starts before anything is chosen. */
const START_KG10 = 700;

/** Board 06 Kilo: the value above a ruler of 0.1 kg steps. */
export default function WeightScreen() {
  const { t } = useTranslation('onboarding');
  const { answers, back, progress, advance, lang } = useQuestion('weight');
  const [draft, setDraft] = useState<number>();
  const weightKg10 = draft ?? answers.weightKg10 ?? START_KG10;
  const value = formatNumber(weightKg10 / 10, lang, 1);
  return (
    <Screen back={back} progress={progress} footer={<Button label={t('common:actions.continue')} onPress={() => advance({ weightKg10 })} />}>
      <ScreenTitle title={t('weight.title')} subtitle={t('weight.subtitle')} />
      <View style={weightStyles.block}>
        <Text style={weightStyles.label}>{t('weight.current')}</Text>
        <Rise>
          <WeightValue value={value} unit={t('units.kg')} />
        </Rise>
        <View style={weightStyles.ruler}>
          <Ruler
            value={weightKg10}
            min={WEIGHT_RANGE.min}
            max={WEIGHT_RANGE.max}
            onChange={setDraft}
            label={t('weight.label')}
            valueText={`${value} ${t('units.kg')}`}
          />
        </View>
      </View>
    </Screen>
  );
}

const weightStyles = StyleSheet.create({
  block: { alignItems: 'center', gap: space.xl },
  label: { ...typography.bodyStrong, lineHeight: 21, color: colors.textMuted },
  ruler: { marginTop: space.ml, alignSelf: 'stretch' },
});
