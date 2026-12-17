import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Icon, type IconName } from '@/components/Icon';
import { Screen } from '@/components/Screen';
import { colors, pills, radius, size, space, typography } from '@/theme/tokens';

// Boards 41, 83 and 90: an 88-point amber circle with a 40-point icon, 26/1.15 title, 15/1.5 text.
const CIRCLE = 88;
const ICON = 40;
const title = { ...typography.figure, lineHeight: 29.9 };
const text = { ...typography.body, lineHeight: 22.5 };

type NoticeProps = {
  /** The X at the top left (boards 41, 90); board 83 has none. */
  close?: { label: string; onPress: () => void };
  icon: IconName;
  title: string;
  text: string;
  /** The buttons at the bottom, 8 points apart. */
  children: ReactNode;
};

/** A message in the middle of the screen with its way forward under it (boards 41, 83, 90). */
export function Notice({ close, icon, title: heading, text: body, children }: NoticeProps) {
  return (
    <Screen back={close && { ...close, icon: 'close' }} headerGap={0} footer={<View style={styles.actions}>{children}</View>}>
      {/* Board 83 keeps the 44 points of the missing button, so the message sits as on the others. */}
      <View style={!close && styles.spacer} />
      <View style={styles.block}>
        <View style={styles.circle}>
          <Icon name={icon} color={pills.half.color} size={ICON} />
        </View>
        <Text style={styles.title} accessibilityRole="header">
          {heading}
        </Text>
        <Text style={styles.text}>{body}</Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  spacer: { height: size.touch },
  block: { alignItems: 'center', gap: space.xxl },
  circle: {
    width: CIRCLE,
    height: CIRCLE,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
    backgroundColor: pills.half.background,
  },
  title: { ...title, textAlign: 'center', color: colors.text },
  text: { ...text, textAlign: 'center', color: colors.textMuted },
  actions: { gap: space.md },
});
