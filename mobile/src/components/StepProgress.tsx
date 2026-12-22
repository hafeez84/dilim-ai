import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';

import { Character, onCheer, type CharacterHandle } from '@/components/Character';
import { useTween } from '@/lib/motion';
import { colors, radius, size } from '@/theme/tokens';

/** Board 02: the 28-point character sits on the fill's end, overhanging it by half its width. */
const CHARACTER = 28;
const CHARACTER_TOP = -13;

type StepProgressProps = {
  /** 0 to 1: the sign-up boards go 11 %, 22 % … 100 % (board 19: 94 %). */
  value: number;
  accessibilityLabel?: string;
  /** The sign-up character rides the fill (boards 02 to 10, D132); board 19 has none. */
  character?: boolean;
};

/** Where the last bar stood: each question is its own screen, and its bar fills on from there (D131). */
let lastPercent = 0;

/** The 4-point bar beside the back button on the sign-up boards (02 to 10, 19); it fills its row. */
export function StepProgress({ value, accessibilityLabel, character = true }: StepProgressProps) {
  const percent = Math.round(Math.min(1, Math.max(0, value)) * 100);
  const shown = useTween(percent, lastPercent);
  const rider = useRef<CharacterHandle>(null);
  useEffect(() => {
    lastPercent = percent;
  }, [percent]);
  useEffect(() => (character ? onCheer(() => rider.current?.hop()) : undefined), [character]);
  return (
    <View
      style={styles.track}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: 100, now: percent }}
    >
      <View style={[styles.fill, { width: `${shown}%` }]}>
        {character && <Character ref={rider} size={CHARACTER} style={styles.character} />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  track: { flexGrow: 1, height: size.progress, borderRadius: radius.pill, backgroundColor: colors.line },
  fill: { height: size.progress, borderRadius: radius.pill, backgroundColor: colors.accent },
  character: { position: 'absolute', right: -CHARACTER / 2, top: CHARACTER_TOP },
});
