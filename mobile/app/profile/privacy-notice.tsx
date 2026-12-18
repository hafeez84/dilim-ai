// Board 65 Aydinlatma: the short privacy notice. The data controller and the full text are
// placeholders until a lawyer has approved them (CLAUDE.md, open decision 5; T160).
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { colors, fontFamily, radius, space, typography } from '@/theme/tokens';

const SECTIONS = [
  ['controller', 'controllerText'],
  ['what', 'whatText'],
  ['why', 'whyText'],
  ['rights', 'rightsText'],
] as const;

/** Back to board 64, which opened it. */
const toPrivacy = () => (router.canGoBack() ? router.back() : router.replace('/profile/privacy'));

export default function PrivacyNoticeScreen() {
  const { t } = useTranslation('profile');
  return (
    <Screen
      back={{ label: t('common:actions.back'), onPress: toPrivacy }}
      title={t('notice.title')}
      headerGap={space.xxl}
      footer={<Button variant="secondary" label={t('notice.manage')} onPress={toPrivacy} />}
    >
      <View style={styles.blocks}>
        {SECTIONS.map(([heading, text]) => (
          <View key={heading} style={styles.section}>
            <Text style={styles.heading} accessibilityRole="header">
              {t(`notice.${heading}`)}
            </Text>
            <Text style={styles.text}>{t(`notice.${text}`)}</Text>
          </View>
        ))}
        <Text style={styles.placeholder}>{t('notice.full')}</Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  blocks: { gap: space.xxl },
  section: { gap: space.sm },
  heading: { ...typography.body, fontFamily: fontFamily[600], lineHeight: 21, color: colors.text },
  text: { ...typography.bodySmall, lineHeight: 21, color: colors.dialogText },
  placeholder: {
    ...typography.note,
    lineHeight: 19.5,
    paddingVertical: space.xl,
    paddingHorizontal: space.xxl,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.lineStrong,
    borderRadius: radius.control,
    color: colors.textMuted,
  },
});
