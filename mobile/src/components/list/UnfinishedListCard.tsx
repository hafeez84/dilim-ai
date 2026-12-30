import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Pressable } from '@/components/Motion';
import { setReading, useUnfinishedList } from '@/lib/list';
import { colors, radius, size, space, typography } from '@/theme/tokens';

/** D155 (5): a list read but not confirmed is reopened from Today (board 172) until it is confirmed
 * or another list replaces it. Styled as Today's locked card (board 102); no board of its own. */
export function UnfinishedListCard() {
  const { t } = useTranslation('list');
  const unfinished = useUnfinishedList();
  if (!unfinished) return null;
  const open = () => {
    setReading(unfinished);
    router.push('/list/check');
  };
  return (
    <View style={styles.card}>
      <View style={styles.text}>
        <Text style={styles.title}>{t('unfinished.title')}</Text>
        <Text style={styles.body}>{t('unfinished.body')}</Text>
      </View>
      <Pressable onPress={open} accessibilityRole="button" style={styles.button}>
        <Text style={styles.buttonText}>{t('unfinished.open')}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.lg, padding: space.xxl, borderWidth: size.borderSelected, borderColor: colors.selectedLine, borderRadius: radius.card, backgroundColor: colors.selected },
  text: { gap: space.xs },
  title: { ...typography.heading, letterSpacing: -0.18, color: colors.text },
  body: { ...typography.bodySmall, color: colors.textSoft },
  button: { alignItems: 'center', justifyContent: 'center', minHeight: size.touch, borderRadius: radius.controlSmall, backgroundColor: colors.accent },
  buttonText: { ...typography.buttonSecondary, color: colors.onAccent },
});
