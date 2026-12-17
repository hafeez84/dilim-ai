import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { colors, typography } from '@/theme/tokens';

// Placeholder for board 21 (Today), so the session guard can be seen working.
export default function Today() {
  const { t } = useTranslation();
  return (
    <View style={styles.screen}>
      <Text style={styles.title}>{t('tabs.today')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.canvas },
  title: { ...typography.title, color: colors.text },
});
