// Board 100 TaramaSoru: at most two one-tap questions before the advice (FR-169). Both buttons send
// the same photo again, with the answers or with none ("Geç"); the answer then always has advice.
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { answer, backToToday, currentScan, presetScan } from '@/lib/scanFlow';
import { colors, fontFamily, radius, size, space, typography } from '@/theme/tokens';

const title = { ...typography.figure, lineHeight: 29.9 };
const text = { ...typography.body, lineHeight: 22.5 };
const question = { fontFamily: fontFamily[600], fontSize: 16, lineHeight: 20.8 };
const chip = { fontFamily: fontFamily[600], fontSize: 14, lineHeight: 18.2 };
const BLOCK_GAP = 18;
const FOOTER_GAP = 4;

export default function QuestionScreen() {
  const { t } = useTranslation('scan');
  const params = useLocalSearchParams<{ preset?: string }>();
  if (__DEV__ && params.preset === 'board') presetScan();
  const scan = currentScan();
  const questions = scan?.questions ?? [];
  const [chosen, setChosen] = useState<Record<string, string>>(scan?.answers ?? {});

  const send = (answers: Record<string, string>) => {
    answer(answers);
    router.replace('/scan/analysing');
  };

  return (
    <Screen
      back={{ label: t('close'), icon: 'close', onPress: backToToday }}
      headerGap={BLOCK_GAP}
      footer={
        <View style={styles.footer}>
          <Button label={t('question.show')} onPress={() => send(chosen)} />
          <Button variant="text" label={t('question.skip')} onPress={() => send({})} />
        </View>
      }
    >
      <View style={styles.block}>
        <View style={styles.intro}>
          <Text style={styles.title} accessibilityRole="header">
            {questions.length > 1 ? t('question.titleTwo') : t('question.titleOne')}
          </Text>
          <Text style={styles.text}>{t('question.text')}</Text>
        </View>
        {questions.map((q) => (
          <View key={q.key} style={styles.card} accessibilityRole="radiogroup" accessibilityLabel={q.text}>
            <Text style={styles.question} accessibilityRole="header">
              {q.text}
            </Text>
            <View style={styles.options}>
              {q.options.map((option) => {
                const on = chosen[q.key] === option;
                return (
                  <Pressable
                    key={option}
                    onPress={() => setChosen((c) => ({ ...c, [q.key]: option }))}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: on }}
                    style={({ pressed }) => [styles.chip, on ? styles.on : styles.off, pressed && styles.pressed]}
                  >
                    <Text style={styles.chipText}>{option}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  block: { gap: BLOCK_GAP },
  intro: { gap: space.md },
  title: { ...title, color: colors.text },
  text: { ...text, color: colors.textMuted },
  card: { gap: space.lg, padding: space.xxl, borderWidth: 1, borderColor: colors.line, borderRadius: radius.card, backgroundColor: colors.card },
  question: { ...question, color: colors.text },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  chip: { height: size.touch, justifyContent: 'center', paddingHorizontal: space.xxl, borderRadius: radius.pill },
  on: { borderWidth: size.borderSelected, borderColor: colors.accent, backgroundColor: colors.selected },
  off: { borderWidth: 1, borderColor: colors.line, backgroundColor: colors.canvas },
  pressed: { opacity: 0.8 },
  chipText: { ...chip, color: colors.text },
  footer: { gap: FOOTER_GAP },
});
