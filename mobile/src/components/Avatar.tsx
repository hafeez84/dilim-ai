// The round letter avatar of the group boards (68 and 98): a person's initial on a colour that
// stays with their name. Board 98 drew it first; board 68 shows one per post author.
import { StyleSheet, Text, View } from 'react-native';

import { initial } from '@/lib/groupsView';
import { colors, fontFamily, radius } from '@/theme/tokens';

/** Board 68's and 98's circle. */
const SIZE = 36;
/** Avatar tones from the boards (blue, amber, pink); a name always gets the same one. */
const TONES = [colors.protein, colors.carbs, colors.fat] as const;

/** The boards' spans without a line height keep the browser's normal one (about 1.21 for Inter). */
const normal = (fontSize: number) => Math.round(fontSize * 1.21 * 10) / 10;

/** A person's avatar tone from their name, so the same person keeps the same colour. */
function toneOf(name: string): string {
  let sum = 0;
  for (const char of name) sum += char.codePointAt(0) ?? 0;
  return TONES[sum % TONES.length] ?? colors.protein;
}

/** The 36-point circle with the first letter of the name; "?" when there is no name. */
export function Avatar({ name }: { name: string | null }) {
  return (
    <View style={[styles.circle, { backgroundColor: toneOf(name ?? '') }]}>
      <Text style={styles.letter}>{initial(name)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  circle: { width: SIZE, height: SIZE, flexShrink: 0, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill },
  letter: { fontFamily: fontFamily[700], fontSize: 14, lineHeight: normal(14), color: colors.onAccent },
});
