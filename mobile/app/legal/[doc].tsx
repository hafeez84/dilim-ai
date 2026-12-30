// Board 182 Yasal (D160 (3)): one of the legal texts of legal/<language>/, from the generated
// legalTexts.ts, so it opens without an account and without a connection. Outside every guard in
// app/_layout.tsx. Opened from sign-up (board 19), the paywall (board 20) and the privacy screens
// (boards 64, 65); back returns there, or to the start when it was opened by a link.
import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Screen } from '@/components/Screen';
import { parseLegal, type Span } from '@/lib/legalDoc';
import { LEGAL_DOCS, LEGAL_TEXTS } from '@/lib/legalTexts';
import { useLang } from '@/lib/onboardingStore';
import { colors, fontFamily, space, typography } from '@/theme/tokens';

const back = () => (router.canGoBack() ? router.back() : router.replace('/'));

export default function LegalScreen() {
  const { t } = useTranslation('legal');
  const lang = useLang();
  const params = useLocalSearchParams<{ doc?: string }>();
  const doc = LEGAL_DOCS.find((d) => d === params.doc) ?? 'privacy-notice';
  const blocks = parseLegal(LEGAL_TEXTS[lang][doc]);

  return (
    <Screen back={{ label: t('common:actions.back'), onPress: back }} title={t(`titles.${doc}`)} headerGap={space.xxl}>
      <View style={styles.blocks}>
        {blocks.map((block, i) =>
          block.kind === 'h2' ? (
            <Text key={i} style={styles.heading} accessibilityRole="header">
              {block.text}
            </Text>
          ) : block.kind === 'p' ? (
            <Text key={i} style={styles.text}>
              <Spans spans={block.spans} />
            </Text>
          ) : block.kind === 'li' ? (
            <View key={i} style={styles.item}>
              <Text style={styles.text} importantForAccessibility="no">
                •
              </Text>
              <Text style={[styles.text, styles.itemText]}>
                <Spans spans={block.spans} />
              </Text>
            </View>
          ) : (
            <View key={i} style={styles.row}>
              <Text style={[styles.text, styles.bold]}>
                <Spans spans={block.title} />
              </Text>
              {block.cells.map((cell) => (
                <Text key={cell.label} style={styles.text}>
                  <Text style={styles.label}>{cell.label}: </Text>
                  <Spans spans={cell.spans} />
                </Text>
              ))}
            </View>
          ),
        )}
      </View>
    </Screen>
  );
}

function Spans({ spans }: { spans: Span[] }) {
  return spans.map((s, i) =>
    s.bold ? (
      <Text key={i} style={styles.bold}>
        {s.text}
      </Text>
    ) : (
      s.text
    ),
  );
}

const styles = StyleSheet.create({
  blocks: { gap: space.lg },
  heading: { ...typography.body, fontFamily: fontFamily[600], lineHeight: 21, marginTop: space.sm, color: colors.text },
  text: { ...typography.bodySmall, lineHeight: 21, color: colors.dialogText },
  bold: { fontFamily: fontFamily[600], color: colors.text },
  label: { fontFamily: fontFamily[500], color: colors.textMuted },
  item: { flexDirection: 'row', gap: space.sm },
  itemText: { flexShrink: 1 },
  row: { gap: space.xxs },
});
