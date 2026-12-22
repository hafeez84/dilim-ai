import { useEffect, useEffectEvent } from 'react';
import { AccessibilityInfo, Animated, StyleSheet, Text, useAnimatedValue } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/Icon';
import { Grow } from '@/components/Motion';
import { useReduceMotion } from '@/lib/motion';
import { colors, radius, size, space, typography } from '@/theme/tokens';

/** Board 00: "confirms copy, save and restore actions for 3 seconds". */
const SHOWN_MS = 3000;
const FADE_MS = 200;
/** Rises this far while it fades in. */
const RISE = 8;

type ToastProps = {
  /** "Menemenli kahvaltı kaydedildi"; null shows nothing. */
  message: string | null;
  /** Called after it has faded out; set the message back to null here. */
  onHide: () => void;
  /** Without the check, for a message that confirms nothing ("Geri yüklenecek bir abonelik bulunamadı"). */
  neutral?: boolean;
};

/**
 * The white pill with a check at the bottom of the screen (boards 00, 49). Render it as the last
 * child of a full-screen view; it does not block touches.
 */
export function Toast({ message, onHide, neutral = false }: ToastProps) {
  const insets = useSafeAreaInsets();
  const shown = useAnimatedValue(0);
  const hide = useEffectEvent(onHide);
  const reduced = useReduceMotion();

  // Reduced motion keeps the short fade (the platform's own guidance) but not the rise; the
  // fade's end callback still runs the same way, so onHide comes after the toast is gone.
  useEffect(() => {
    if (message === null) return;
    AccessibilityInfo.announceForAccessibility(message);
    Animated.timing(shown, { toValue: 1, duration: FADE_MS, useNativeDriver: true }).start();
    const timer = setTimeout(() => {
      Animated.timing(shown, { toValue: 0, duration: FADE_MS, useNativeDriver: true }).start(({ finished }) => {
        if (finished) hide();
      });
    }, SHOWN_MS);
    return () => clearTimeout(timer);
  }, [message, shown]);

  if (message === null) return null;
  return (
    <Animated.View
      accessibilityLiveRegion="polite"
      style={[
        styles.toast,
        {
          bottom: Math.max(insets.bottom, size.screenBottom),
          opacity: shown,
          transform: [{ translateY: shown.interpolate({ inputRange: [0, 1], outputRange: [reduced ? 0 : RISE, 0] }) }],
        },
      ]}
    >
      {/* The tick grows in once with the pill (D131, board 49's meal logged). */}
      {!neutral && (
        <Grow>
          <Icon name="check" color={colors.onAccent} size={size.iconSmall} strokeWidth={2.5} />
        </Grow>
      )}
      <Text style={styles.text}>{message}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  toast: {
    position: 'absolute',
    pointerEvents: 'none',
    alignSelf: 'center',
    maxWidth: '90%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: size.touch,
    paddingHorizontal: space.xxl,
    borderRadius: radius.pill,
    backgroundColor: colors.text,
  },
  text: { ...typography.itemTitle, flexShrink: 1, color: colors.onAccent },
});
