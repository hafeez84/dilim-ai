// Board 65 Aydinlatma: the privacy notice with every item of KVKK art. 10 (D156, legal/research.md 2.1).
// The data controller comes from config.legal; the full text (legal/tr/privacy-notice.md) is linked
// once its public URL is set there.
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Linking, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { config } from '@/lib/config';
import { colors, fontFamily, space, typography } from '@/theme/tokens';

const SECTIONS = [
  ['controller', 'controllerText'],
  ['what', 'whatText'],
  ['why', 'whyText'],
  ['who', 'whoText'],
  ['rights', 'rightsText'],
] as const;

const { controllerName, controllerAddress, controllerEmail, privacyUrl } = config.legal;
const PARAMS = { name: controllerName, address: controllerAddress, email: controllerEmail };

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
            <Text style={styles.text}>{t(`notice.${text}`, PARAMS)}</Text>
          </View>
        ))}
        {privacyUrl !== null && (
          <Text style={styles.link} accessibilityRole="link" onPress={() => void Linking.openURL(privacyUrl)}>
            {t('notice.full', { url: privacyUrl })}
          </Text>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  blocks: { gap: space.xxl },
  section: { gap: space.sm },
  heading: { ...typography.body, fontFamily: fontFamily[600], lineHeight: 21, color: colors.text },
  text: { ...typography.bodySmall, lineHeight: 21, color: colors.dialogText },
  link: { ...typography.note, lineHeight: 19.5, color: colors.textMuted, textDecorationLine: 'underline' },
});
