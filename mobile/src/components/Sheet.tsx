import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  Animated,
  Easing,
  KeyboardAvoidingView,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useAnimatedValue,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/Icon';
import { useReduceMotion } from '@/lib/motion';
import { colors, radius, size, space, typography } from '@/theme/tokens';

/**
 * Behind sheets and dialogs. The boards draw `colors.scrim` opaque because they cannot show the
 * screen underneath; at 80 % it looks the same over the canvas and lets the screen show faintly.
 */
export const backdropColor = 'rgba(7, 9, 8, 0.8)';

const PADDING_TOP = 12;
const PADDING_BOTTOM = 28;
const GRABBER = { width: 40, height: 4 };
/** Sheet body text, 15/1.5/400 (boards 78, 105, 106); `typography.body` has line height 1.45. */
const message = { ...typography.body, lineHeight: 22.5 };
/** Dragging the sheet down this far, or flicking it, closes it. */
const CLOSE_DISTANCE = 120;
const CLOSE_VELOCITY = 1;

type SheetProps = {
  visible: boolean;
  /** Backdrop tap, drag down, the close button, Android back and the VoiceOver escape gesture. */
  onClose: () => void;
  /** Called once the modal is gone (the Modal's onDismiss, iOS only); e.g. to open the share sheet after it. */
  onDismissed?: () => void;
  children?: ReactNode;
  /** 20/700 alone (boards 39, 77), 22/700 when a message follows (boards 78, 105, 106). */
  title?: string;
  message?: string;
  /** Shows the X at the right of the title and is its label ("Kapat", board 39). */
  closeLabel?: string;
  /** Space between the sheet's blocks: 14 (board 39), 16 (105, 106), 18 (78), 20 (77). */
  gap?: number;
  /** The sheet holds a long scrolling list (board 31's cities): it is not dragged down, so that a
   * downward drag scrolls the list; the X, a tap beside the sheet and the back gesture close it. */
  list?: boolean;
};

/**
 * Bottom sheet with a backdrop (boards 39, 77, 78, 95, 105, 106). It slides up when opened and
 * fades out when closed. Its content is mounted only while it is open, so state inside the
 * children starts fresh each time.
 */
export function Sheet({ visible, onClose, onDismissed, ...body }: SheetProps) {
  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose} onDismiss={onDismissed}>
      <SheetBody onClose={onClose} {...body} />
    </Modal>
  );
}

function SheetBody({ onClose, children, title, message: text, closeLabel, gap = space.xxl, list = false }: Omit<SheetProps, 'visible'>) {
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const [height, setHeight] = useState<number | null>(null);
  const open = useAnimatedValue(0);
  const drag = useAnimatedValue(0);
  const measured = height !== null;
  const reduced = useReduceMotion();

  // Slide up once the sheet's height is known; until then it waits below the screen. Reduced
  // motion: it is simply there, and the modal's own fade is the only movement.
  useEffect(() => {
    if (!measured) return;
    if (reduced) {
      open.setValue(1);
      return;
    }
    Animated.timing(open, { toValue: 1, duration: 280, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [measured, open, reduced]);

  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => g.dy > 8 && Math.abs(g.dy) > Math.abs(g.dx),
        onPanResponderMove: (_, g) => drag.setValue(Math.max(0, g.dy)),
        onPanResponderRelease: (_, g) => {
          if (g.dy > CLOSE_DISTANCE || g.vy > CLOSE_VELOCITY) onClose();
          else if (reduced) drag.setValue(0);
          else Animated.spring(drag, { toValue: 0, useNativeDriver: true }).start();
        },
        onPanResponderTerminate: () => {
          if (reduced) drag.setValue(0);
          else Animated.spring(drag, { toValue: 0, useNativeDriver: true }).start();
        },
      }),
    [drag, onClose, reduced],
  );

  const translateY = Animated.add(open.interpolate({ inputRange: [0, 1], outputRange: [height ?? windowHeight, 0] }), drag);

  // A sheet with a text field (board 51's typed sentence) rises above the keyboard.
  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Pressable style={[StyleSheet.absoluteFill, styles.backdrop]} onPress={onClose} accessible={false} />
      <Animated.View
        {...(list ? {} : pan.panHandlers)}
        onLayout={(e) => setHeight(e.nativeEvent.layout.height)}
        accessibilityViewIsModal
        onAccessibilityEscape={onClose}
        style={[
          styles.sheet,
          {
            gap,
            maxHeight: windowHeight - insets.top - space.xxl,
            paddingBottom: Math.max(insets.bottom, PADDING_BOTTOM),
            transform: [{ translateY }],
          },
        ]}
      >
        <View style={styles.grabber} />
        {(title !== undefined || closeLabel !== undefined) && (
          <View style={styles.titleRow}>
            <View style={styles.titleBlock}>
              {title !== undefined && (
                <Text style={[text === undefined ? typography.header : typography.cardTitle, styles.title]} accessibilityRole="header">
                  {title}
                </Text>
              )}
              {text !== undefined && <Text style={styles.message}>{text}</Text>}
            </View>
            {closeLabel !== undefined && (
              <Pressable
                onPress={onClose}
                accessibilityRole="button"
                accessibilityLabel={closeLabel}
                style={({ pressed }) => [styles.close, pressed && styles.pressed]}
              >
                <Icon name="close" color={colors.textMuted} size={size.icon} />
              </Pressable>
            )}
          </View>
        )}
        <ScrollView style={styles.scroll} contentContainerStyle={{ gap }} bounces={false} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      </Animated.View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { backgroundColor: backdropColor },
  sheet: {
    paddingTop: PADDING_TOP,
    paddingHorizontal: size.screenSide,
    borderTopWidth: 1,
    borderColor: colors.line,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    backgroundColor: colors.card,
  },
  grabber: { alignSelf: 'center', ...GRABBER, borderRadius: radius.pill, backgroundColor: colors.lineStrong },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.lg },
  titleBlock: { flexShrink: 1, gap: space.md },
  title: { color: colors.text },
  message: { ...message, color: colors.textMuted },
  // The board pulls the 44-point button 10 points into the padding so the X lines up with the edge.
  close: { width: size.touch, height: size.touch, marginRight: -10, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.6 },
  scroll: { flexGrow: 0, flexShrink: 1 },
});
