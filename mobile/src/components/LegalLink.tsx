import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, Text } from 'react-native';

import type { LegalDoc } from '@/lib/legalTexts';
import { colors, fontFamily } from '@/theme/tokens';

/** An underlined name of a legal text inside a sentence (boards 19 and 20): opens it on board 182.
 * Inside <Trans>, the translation's tag gives the words. */
export function LegalLink({ doc, children }: { doc: LegalDoc; children?: ReactNode }) {
  return (
    <Text style={styles.link} accessibilityRole="link" onPress={() => router.push({ pathname: '/legal/[doc]', params: { doc } })}>
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  link: { fontFamily: fontFamily[500], color: colors.text, textDecorationLine: 'underline' },
});
