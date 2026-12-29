// Board 40 TaramaIpucu: how to take a plate photo. Opened by "?" on the camera and after the camera
// permission was first given (board 75).
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { Button } from '@/components/Button';
import { Icon, type IconName } from '@/components/Icon';
import { Screen } from '@/components/Screen';
import { colors, radius, space, typography } from '@/theme/tokens';

/** design/img/adana.svg, the drawing the boards use for the Adana kebap plate. */
const ADANA =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240"><rect width="240" height="240" fill="#232A27"/><circle cx="120" cy="120" r="104" fill="#F1EDE4"/><circle cx="120" cy="120" r="84" fill="#E4DED1"/><path d="M40 150l150-70 16 44-150 62z" fill="#EBD5A8"/><g transform="rotate(-24 120 112)"><rect x="34" y="94" width="172" height="36" rx="18" fill="#7E3420"/><g stroke="#5A2314" stroke-width="5" stroke-linecap="round"><path d="M62 98v28M88 98v28M114 98v28M140 98v28M166 98v28"/></g><rect x="40" y="98" width="160" height="8" rx="4" fill="#A14A2B" opacity=".6"/></g><circle cx="74" cy="78" r="20" fill="#D23E2A"/><circle cx="74" cy="78" r="12" fill="#A82C1D"/><path d="M150 168c18-14 44-10 52 10-18-6-34-4-52-10z" fill="#5E9A3C"/><g fill="#8C3C74"><rect x="112" y="170" width="20" height="5" rx="2.5" transform="rotate(20 122 172)"/><rect x="96" y="182" width="20" height="5" rx="2.5" transform="rotate(-15 106 184)"/><rect x="124" y="186" width="18" height="5" rx="2.5"/></g></svg>';

/** Board 40 starts 4 points lower than the 16 of the other boards. */
const EXTRA_TOP = 4;
const ICON = 22;
const title = { ...typography.figure, lineHeight: 29.9 };
const row = { ...typography.option, lineHeight: 22.4 };
const tips: readonly { icon: IconName; text: string }[] = [
  { icon: 'phone', text: 'tips.steady' },
  { icon: 'sun', text: 'tips.light' },
  { icon: 'target', text: 'tips.whole' },
];

export default function TipsScreen() {
  const { t } = useTranslation('scan');
  return (
    <Screen footer={<Button label={t('tips.ok')} onPress={() => (router.canGoBack() ? router.back() : router.replace('/scan'))} />}>
      <View style={styles.image} accessible accessibilityRole="image" accessibilityLabel={t('tips.image')}>
        <SvgXml xml={ADANA} width="100%" height="100%" />
      </View>
      <View style={styles.block}>
        <Text style={styles.title} accessibilityRole="header">
          {t('tips.title')}
        </Text>
        {tips.map((tip) => (
          <View key={tip.icon} style={styles.row}>
            <Icon name={tip.icon} color={colors.accentInk} size={ICON} />
            <Text style={styles.text}>{t(tip.text)}</Text>
          </View>
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  image: { width: '100%', aspectRatio: 1, marginTop: EXTRA_TOP, overflow: 'hidden', borderRadius: radius.sheet },
  block: { gap: 18 },
  title: { ...title, color: colors.text },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  text: { ...row, flexShrink: 1, color: colors.text },
});
