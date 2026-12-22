import { StyleSheet, Text, View } from 'react-native';
import { Pressable } from '@/components/Motion';

import { colors, fontFamily, radius, size, space } from '@/theme/tokens';

const segment = { fontSize: 14, lineHeight: 18.2 };

export type ScanMode = 'plate' | 'barcode' | 'label';
const MODES: readonly ScanMode[] = ['plate', 'barcode', 'label'];

type ScanModesProps = {
  mode: ScanMode;
  /** "Tabak", "Barkod", "Etiket" */
  labels: Record<ScanMode, string>;
  onChange: (mode: ScanMode) => void;
};

/** The three camera modes under the frame (boards 22, 45): the current one white. */
export function ScanModes({ mode, labels, onChange }: ScanModesProps) {
  return (
    <View style={styles.segments}>
      {MODES.map((m) => (
        <Pressable
          key={m}
          onPress={() => m !== mode && onChange(m)}
          accessibilityRole="button"
          accessibilityState={{ selected: m === mode }}
          style={[styles.segment, m === mode && styles.segmentOn]}
        >
          <Text style={[styles.segmentText, m === mode && styles.segmentTextOn]}>{labels[m]}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  segments: {
    flexDirection: 'row',
    gap: space.xs,
    padding: space.xs,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
  },
  segment: { flex: 1, height: size.touch, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill },
  segmentOn: { backgroundColor: colors.text },
  segmentText: { ...segment, fontFamily: fontFamily[500], color: colors.text },
  segmentTextOn: { fontFamily: fontFamily[600], color: colors.canvas },
});
