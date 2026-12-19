// Board 96 Şikâyet (story 12): why the user reports a post or a comment, reached from the
// ContentMenu of the feed (board 68) or the comments (board 82). ?post=<id> or ?comment=<id> says
// which; with neither it goes back. One reason at a time from REPORT_REASONS; "Şikâyeti gönder"
// calls report and the confirmation is a toast on the screen it returns to (toastOnReturn, as the
// support message of board 107 does). A failure shows the error line and stays.
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { report, type ReportTarget } from '@/lib/groups';
import { REPORT_REASONS, type ReportReason } from '@/lib/groupsView';
import { toastOnReturn } from '@/lib/profile';
import { colors, fontFamily, radius, size, space, typography } from '@/theme/tokens';

// Board 96's sizes that the tokens do not have.
const GAP = 16;
const ROW = 56;
const RADIO = 22;
const RADIO_DOT = 8;

const goBack = () => (router.canGoBack() ? router.back() : router.replace('/groups'));

export default function ReportScreen() {
  const { post, comment } = useLocalSearchParams<{ post?: string; comment?: string }>();
  const { t } = useTranslation('groups');
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!post && !comment) goBack();
  }, [post, comment]);

  const target: ReportTarget | null = post ? { postId: post } : comment ? { commentId: comment } : null;

  const send = async () => {
    if (target === null || reason === null || sending) return;
    setSending(true);
    setFailed(false);
    try {
      await report(target, reason);
      toastOnReturn(t('report.sent'));
      goBack();
    } catch {
      setFailed(true);
      setSending(false);
    }
  };

  return (
    <Screen
      back={{ label: t('common:actions.back'), onPress: goBack }}
      title={t('report.title')}
      headerGap={GAP}
      footer={
        <View style={styles.footer}>
          {failed && (
            <Text style={styles.error} accessibilityLiveRegion="polite">
              {t('profile:error')}
            </Text>
          )}
          <Button label={t('report.send')} onPress={() => void send()} disabled={reason === null} loading={sending} />
        </View>
      }
    >
      <View style={styles.top}>
        <View style={styles.intro}>
          <Text style={styles.question} accessibilityRole="header">
            {t('report.question')}
          </Text>
          <Text style={styles.note}>{t('report.note')}</Text>
        </View>
        <View style={styles.options} accessibilityRole="radiogroup">
          {REPORT_REASONS.map((option, index) => (
            <Pressable
              key={option}
              onPress={() => setReason(option)}
              accessibilityRole="radio"
              accessibilityState={{ checked: reason === option }}
              style={({ pressed }) => [styles.row, index < REPORT_REASONS.length - 1 && styles.line, pressed && styles.pressed]}
            >
              <Text style={styles.rowText}>{t(`report.reasons.${option}`)}</Text>
              <Radio selected={reason === option} />
            </Pressable>
          ))}
        </View>
      </View>
    </Screen>
  );
}

/** Board 96's radio: a lime circle with a dark dot when chosen, a grey ring when not. */
function Radio({ selected }: { selected: boolean }) {
  return <View style={[styles.radio, selected ? styles.radioOn : styles.radioOff]}>{selected && <View style={styles.radioDot} />}</View>;
}

const styles = StyleSheet.create({
  footer: { gap: space.md },
  error: { ...typography.note, textAlign: 'center', color: colors.carbs },
  // Board 96 keeps the question, the note and the reasons in one block at the top: 16 between
  // the note and the card (the intro's own gap is 6), the button alone at the bottom.
  top: { gap: space.xxl },
  intro: { gap: space.sm },
  question: { fontFamily: fontFamily[600], fontSize: 17, lineHeight: 22.1, color: colors.text },
  note: { ...typography.bodySmall, lineHeight: 21, color: colors.textMuted },
  options: {
    paddingHorizontal: space.xxl,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.card,
    backgroundColor: colors.card,
  },
  row: { height: ROW, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.lg },
  line: { borderBottomWidth: 1, borderBottomColor: colors.line },
  rowText: { ...typography.row, flexShrink: 1, color: colors.text },
  radio: { width: RADIO, height: RADIO, flexShrink: 0, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill },
  radioOn: { backgroundColor: colors.accent },
  radioOff: { borderWidth: size.borderSelected, borderColor: colors.lineStrong },
  radioDot: { width: RADIO_DOT, height: RADIO_DOT, borderRadius: radius.pill, backgroundColor: colors.onAccent },
  pressed: { opacity: 0.8 },
});
