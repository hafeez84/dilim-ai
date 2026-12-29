import { Children, isValidElement, type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/Icon';
import { Enter, Pressable } from '@/components/Motion';
import { StepProgress } from '@/components/StepProgress';
import { colors, radius, size, space, typography } from '@/theme/tokens';

type ScreenProps = {
  /**
   * The blocks of the screen. Like the boards' `justify-content: space-between`, the first block
   * sits under the header and the others are spread over the free height: with two blocks and a
   * footer, the second is centred (board 02); put blocks that belong together in one View
   * (board 10). At least 16 points stay between blocks; when they do not fit, they scroll.
   */
  children: ReactNode;
  /** Actions pinned to the bottom, outside the scrolling area (the "Devam et" button). */
  footer?: ReactNode;
  /** The round 44-point back button; the label is read by screen readers ("Geri"). `icon: 'close'`
   * draws the X of the boards that close a flow instead (41, 90, 100). */
  back?: { label: string; onPress: () => void; icon?: 'back' | 'close' };
  /** Title beside the back button, 20/700 (board 49). */
  title?: string;
  /** 22/700 instead (board 55). */
  largeTitle?: boolean;
  /** Sign-up progress beside the back button, 0 to 1 (boards 02 to 10). With it the blocks enter
   * one after the other (D131). */
  progress?: number;
  /** The character on the progress bar (D132); board 19 has none. */
  character?: boolean;
  /** Space between the header row and the first block: 24 on most boards, 20 on board 10, 14 on board 49. */
  headerGap?: number;
};

/** Canvas, safe areas and the boards' 16 / 20 / 24 padding, with an optional header row. */
export function Screen({ children, footer, back, title, largeTitle = false, progress, character = true, headerGap = space.x4 }: ScreenProps) {
  const insets = useSafeAreaInsets();
  const header = back !== undefined || title !== undefined || progress !== undefined;
  return (
    <View
      style={[
        styles.screen,
        // The boards' 844 points include the status bar and home indicator; the top padding goes
        // below the status bar, the bottom padding is at least the home indicator's inset.
        { paddingTop: insets.top + size.screenTop, paddingBottom: Math.max(insets.bottom, size.screenBottom) },
      ]}
    >
      {header && (
        <View style={[styles.header, { marginBottom: headerGap }]}>
          {back && (
            <Pressable
              onPress={back.onPress}
              accessibilityRole="button"
              accessibilityLabel={back.label}
              style={styles.back}
            >
              <Icon name={back.icon ?? 'back'} color={colors.text} size={size.icon} />
            </Pressable>
          )}
          {progress !== undefined && <StepProgress value={progress} character={character} />}
          {title !== undefined && (
            <Text style={[styles.title, largeTitle && styles.largeTitle]} accessibilityRole="header">
              {title}
            </Text>
          )}
        </View>
      )}
      <KeyboardAvoidingView style={styles.body} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          alwaysBounceVertical={false}
        >
          {progress === undefined
            ? children
            : Children.toArray(children).map((block, i) => (
                <Enter key={isValidElement(block) ? block.key : i} index={i}>
                  {block}
                </Enter>
              ))}
          {/* Zero-height last block, so the boards' space-between reaches down to the footer. */}
          <View />
        </ScrollView>
        {footer}
      </KeyboardAvoidingView>
    </View>
  );
}

type ScreenTitleProps = { title: string; subtitle?: string };

/** The 28/700 question and its grey line under it, on every sign-up board. */
export function ScreenTitle({ title, subtitle }: ScreenTitleProps) {
  return (
    <View style={styles.titleBlock}>
      <Text style={styles.screenTitle} accessibilityRole="header">
        {title}
      </Text>
      {subtitle !== undefined && <Text style={styles.subtitle}>{subtitle}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: size.screenSide, backgroundColor: colors.canvas },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.xl, minHeight: size.touch },
  back: {
    width: size.touch,
    height: size.touch,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
  },
  title: { ...typography.header, flexShrink: 1, color: colors.text },
  largeTitle: { fontSize: 22, lineHeight: 24.2, letterSpacing: -0.44 },
  body: { flex: 1 },
  // As wide as the screen, so a block may run edge to edge (the rulers); the content keeps the padding.
  scroll: { flex: 1, marginHorizontal: -size.screenSide },
  content: { flexGrow: 1, paddingHorizontal: size.screenSide, justifyContent: 'space-between', gap: space.xxl },
  titleBlock: { gap: space.md },
  screenTitle: { ...typography.title, color: colors.text },
  subtitle: { ...typography.body, color: colors.textMuted },
});
