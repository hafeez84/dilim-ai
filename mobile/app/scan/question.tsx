// Board 100 TaramaSoru: one one-tap question before the advice (FR-169, D138). A tap on an option
// sends the same photo again with that answer, "Geç" with none (D139); the answer then always has
// advice.
import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Pressable } from '@/components/Motion';
import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { answer, backToToday, currentScan, presetScan } from '@/lib/scanFlow';
import { answerOf, questionOf } from '@/lib/scanView';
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
  const question = questionOf(currentScan()?.questions);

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
          <Button variant="text" label={t('question.skip')} onPress={() => send({})} />
        </View>
      }
    >
      <View style={styles.block}>
        <View style={styles.intro}>
          <Text style={styles.title} accessibilityRole="header">
            {t('question.title')}
          </Text>
          <Text style={styles.text}>{t('question.text')}</Text>
        </View>
        {question && (
          <View style={styles.card}>
            <Text style={styles.question} accessibilityRole="header">
              {question.text}
            </Text>
            <View style={styles.options}>
              {question.options.map((option) => (
                <Pressable key={option} onPress={() => send(answerOf(question, option))} accessibilityRole="button" style={styles.chip}>
                  <Text style={styles.chipText}>{option}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        )}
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
  chip: {
    height: size.touch,
    justifyContent: 'center',
    paddingHorizontal: space.xxl,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.pill,
    backgroundColor: colors.canvas,
  },
  chipText: { ...chip, color: colors.text },
  footer: { gap: FOOTER_GAP },
});
