import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { BrandMark } from '@/components/BrandMark';
import { config } from '@/lib/config';
import { colors, space, typography } from '@/theme/tokens';

// Boot placeholder: proves fonts, tokens, the mark and translations work. Replaced by board 01.
export default function Boot() {
  const { t } = useTranslation();
  return (
    <View style={styles.screen}>
      <BrandMark size={88} />
      <Text style={styles.name}>{config.productName}</Text>
      <Text style={styles.tagline}>{t('brand.tagline')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.xxl, backgroundColor: colors.canvas },
  name: { ...typography.display, color: colors.text },
  tagline: { ...typography.body, color: colors.textMuted },
});
