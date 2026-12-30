// Board 65 Aydinlatma: the privacy notice with every item of KVKK art. 10 (D156, legal/research.md 2.1).
// The data controller comes from config.legal; "Tam metni oku" opens the full text
// (legal/<lang>/privacy-notice.md) on board 182, D160 (3).
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Pressable } from '@/components/Motion';
import { Screen } from '@/components/Screen';
import { config } from '@/lib/config';
import { colors, fontFamily, size, space, typography } from '@/theme/tokens';

const SECTIONS = [
  ['controller', 'controllerText'],
  ['what', 'whatText'],
  ['why', 'whyText'],
  ['who', 'whoText'],
  ['rights', 'rightsText'],
] as const;

const { controllerName, controllerAddress, controllerEmail } = config.legal;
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
        <Pressable
          onPress={() => router.push({ pathname: '/legal/[doc]', params: { doc: 'privacy-notice' } })}
          accessibilityRole="link"
          style={styles.full}
        >
          <Text style={styles.link}>{t('notice.full')}</Text>
        </Pressable>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  blocks: { gap: space.xxl },
  section: { gap: space.sm },
  heading: { ...typography.body, fontFamily: fontFamily[600], lineHeight: 21, color: colors.text },
  text: { ...typography.bodySmall, lineHeight: 21, color: colors.dialogText },
  full: { alignSelf: 'flex-start', minHeight: size.touch, justifyContent: 'center' },
  link: { ...typography.itemTitle, color: colors.accentInk },
});
