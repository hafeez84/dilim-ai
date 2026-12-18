// Board 103 Fark: what a free chatbot does next to what Dilim AI does, opened from the trial screen.
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { Screen } from '@/components/Screen';
import { PRE_MEAL_MINUTES } from '@/lib/reminderPlan';
import { colors, radius, size, space, typography } from '@/theme/tokens';

/** The chatbot's grey circle (board 103); not in the tokens. */
const BOT_ICON = '#6B7370';
const TITLE = { ...typography.figure, lineHeight: 29.9 };
const rows = ['plan', 'menu', 'memory', 'reminders', 'plate'] as const;

const back = () => (router.canGoBack() ? router.back() : router.replace('/paywall'));

export default function WhyScreen() {
  const { t } = useTranslation('subscription');
  return (
    <Screen
      back={{ label: t('common:actions.back'), onPress: back }}
      headerGap={space.xxl}
      footer={<Button label={t('why.back')} onPress={back} />}
    >
      <View style={styles.top}>
        <Text style={styles.title} accessibilityRole="header">
          {t('why.title')}
          {'\n'}
          <Text style={styles.accent}>{t('why.titleAccent')}</Text>
        </Text>
        <View style={styles.cards}>
          {rows.map((row) => (
            <View key={row} style={styles.card}>
              <View style={styles.line}>
                <Icon name="minusCircle" color={BOT_ICON} size={size.iconSmall} />
                <Text style={styles.bot}>{t(`why.rows.${row}.bot`)}</Text>
              </View>
              <View style={styles.line}>
                <Icon name="checkCircle" color={colors.accent} size={size.iconSmall} />
                <Text style={styles.us}>{t(`why.rows.${row}.us`, { minutes: PRE_MEAL_MINUTES })}</Text>
              </View>
            </View>
          ))}
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { gap: space.xxl },
  title: { ...TITLE, color: colors.text },
  accent: { color: colors.accent },
  cards: { gap: space.md },
  card: {
    gap: space.md,
    paddingVertical: space.lg,
    paddingHorizontal: space.xl,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.tile,
    backgroundColor: colors.card,
  },
  line: { flexDirection: 'row', alignItems: 'flex-start', gap: space.ml },
  bot: { ...typography.bodySmall, lineHeight: 19.6, flexShrink: 1, color: colors.textMuted },
  us: { ...typography.itemTitle, flexShrink: 1, color: colors.text },
});
