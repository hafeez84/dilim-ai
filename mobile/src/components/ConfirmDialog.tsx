import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { backdropColor } from '@/components/Sheet';
import { colors, fontFamily, radius, space, typography } from '@/theme/tokens';

// From the "Popup:" boards (79 HesapSil, 80 VeriIndir, 94 TartiOnay, 97 Engelle, 99 RizaGeriAl,
// 111 GarantiTalep); the tokens have no dialog type or sizes.
const WIDTH = 302;
const ACTION_HEIGHT = 48;
const ACTION_HEIGHT_SINGLE_OR_ROW = 50;
const TEXT_PADDING = { paddingTop: 22, paddingBottom: 18 };
const titleText = { fontFamily: fontFamily[600], fontSize: 17, lineHeight: 22.1 };
const actionText = { fontFamily: fontFamily[400], fontSize: 16, lineHeight: 20.8 };

export type DialogAction = {
  label: string;
  onPress: () => void;
  /** Lime for the way forward, pink for a destructive action, white otherwise. */
  tone?: 'default' | 'accent' | 'destructive';
  /** Semibold, as the boards draw "Vazgeç" and the single "Tamam". */
  preferred?: boolean;
};

type ConfirmDialogProps = {
  visible: boolean;
  title: string;
  /** One paragraph, or several (board 111). */
  message: string | readonly string[];
  /** The amber line of board 79 ("Hesabı silmek aboneliği durdurmaz…"). */
  warning?: string;
  actions: readonly DialogAction[];
  /** Two actions side by side (boards 94, 97) or one under the other (111); default: side by side for exactly two. */
  layout?: 'row' | 'stack';
  /** Android back button and the VoiceOver escape gesture; a tap on the backdrop does nothing. */
  onDismiss: () => void;
};

/** The centred alert of the "Popup:" boards. */
export function ConfirmDialog({ visible, title, message, warning, actions, layout, onDismiss }: ConfirmDialogProps) {
  const insets = useSafeAreaInsets();
  const row = (layout ?? (actions.length === 2 ? 'row' : 'stack')) === 'row';
  const paragraphs = typeof message === 'string' ? [message] : message;
  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={onDismiss}>
      <View style={[styles.backdrop, { paddingTop: insets.top + space.x3, paddingBottom: insets.bottom + space.x3 }]}>
        <View style={styles.box} accessibilityViewIsModal onAccessibilityEscape={onDismiss}>
          <ScrollView style={styles.scroll} contentContainerStyle={styles.text} bounces={false}>
            <Text style={styles.title} accessibilityRole="header">
              {title}
            </Text>
            {paragraphs.map((p, i) => (
              <Text key={i} style={styles.message}>
                {p}
              </Text>
            ))}
            {warning !== undefined && <Text style={styles.warning}>{warning}</Text>}
          </ScrollView>
          <View style={row && styles.row}>
            {actions.map((action, i) => (
              <Pressable
                key={action.label}
                onPress={action.onPress}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.action,
                  { minHeight: row || actions.length === 1 ? ACTION_HEIGHT_SINGLE_OR_ROW : ACTION_HEIGHT },
                  row ? styles.rowAction : styles.stackAction,
                  row && i === 0 && styles.firstRowAction,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={[styles.actionText, { color: tones[action.tone ?? 'default'] }, action.preferred && styles.preferred]}>
                  {action.label}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const tones = { default: colors.text, accent: colors.accentInk, destructive: colors.fatInk } as const;

const styles = StyleSheet.create({
  backdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.x3, backgroundColor: backdropColor },
  box: { width: '100%', maxWidth: WIDTH, maxHeight: '100%', overflow: 'hidden', borderRadius: radius.card, backgroundColor: colors.dialog },
  scroll: { flexGrow: 0, flexShrink: 1 },
  text: { ...TEXT_PADDING, alignItems: 'center', gap: space.md, paddingHorizontal: space.x3 },
  title: { ...titleText, textAlign: 'center', color: colors.text },
  message: { ...typography.note, textAlign: 'center', color: colors.dialogText },
  // Amber is the carbohydrate colour; the boards use it for warnings too.
  warning: { ...typography.note, fontFamily: fontFamily[600], textAlign: 'center', color: colors.carbsInk },
  row: { flexDirection: 'row', borderTopWidth: 1, borderColor: colors.dialogLine },
  action: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.md },
  stackAction: { borderTopWidth: 1, borderColor: colors.dialogLine },
  rowAction: { flex: 1 },
  firstRowAction: { borderRightWidth: 1, borderColor: colors.dialogLine },
  actionText: { ...actionText, textAlign: 'center' },
  preferred: { fontFamily: fontFamily[600] },
  pressed: { backgroundColor: colors.dialogLine },
});
