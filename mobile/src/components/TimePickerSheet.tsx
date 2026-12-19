import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { Sheet } from '@/components/Sheet';
import { colors, fontFamily, radius, size, space } from '@/theme/tokens';

// Board 77 SaatSec.
const ARROW = { width: 72, height: size.touch };
const digits = { fontFamily: fontFamily[700], fontSize: 56, lineHeight: 56, letterSpacing: -1.68 };
/** Meal and reminder times move in 5-minute steps; the boards only show :00 and :30. */
const MINUTE_STEP = 5;

type TimePickerSheetProps = {
  visible: boolean;
  /** "Akşam yemeği saati" */
  title: string;
  /** "19:30", as profiles store meal times. */
  value: string;
  onSave: (value: string) => void;
  /** "Vazgeç", backdrop, drag down. */
  onCancel: () => void;
  saveLabel: string;
  cancelLabel: string;
  /** "Saati artır", "Saati azalt", "Dakikayı artır", "Dakikayı azalt" */
  labels: { hourUp: string; hourDown: string; minuteUp: string; minuteDown: string };
};

/** Hour and minute with arrows above and below, then "Kaydet" and "Vazgeç" (board 77). */
export function TimePickerSheet({ visible, title, onCancel, ...picker }: TimePickerSheetProps) {
  return (
    <Sheet visible={visible} onClose={onCancel} title={title} gap={space.x3}>
      <Picker onCancel={onCancel} {...picker} />
    </Sheet>
  );
}

const pad = (n: number) => String(n).padStart(2, '0');
const wrap = (n: number, count: number) => ((n % count) + count) % count;

// Mounted each time the sheet opens, so it starts from `value`.
function Picker({ value, onSave, onCancel, saveLabel, cancelLabel, labels }: Omit<TimePickerSheetProps, 'visible' | 'title'>) {
  const [time, setTime] = useState(() => {
    const [hour = 0, minute = 0] = value.split(':').map(Number);
    return { hour, minute };
  });
  return (
    <>
      <View style={styles.picker}>
        <Column
          value={pad(time.hour)}
          upLabel={labels.hourUp}
          downLabel={labels.hourDown}
          onUp={() => setTime((t) => ({ ...t, hour: wrap(t.hour + 1, 24) }))}
          onDown={() => setTime((t) => ({ ...t, hour: wrap(t.hour - 1, 24) }))}
        />
        <Text style={[styles.digits, styles.colon]} maxFontSizeMultiplier={1.3}>
          :
        </Text>
        <Column
          value={pad(time.minute)}
          upLabel={labels.minuteUp}
          downLabel={labels.minuteDown}
          onUp={() => setTime((t) => ({ ...t, minute: wrap(t.minute + MINUTE_STEP, 60) }))}
          onDown={() => setTime((t) => ({ ...t, minute: wrap(t.minute - MINUTE_STEP, 60) }))}
        />
      </View>
      <View style={styles.actions}>
        <Button label={saveLabel} onPress={() => onSave(`${pad(time.hour)}:${pad(time.minute)}`)} />
        <Button label={cancelLabel} variant="text" onPress={onCancel} />
      </View>
    </>
  );
}

type ColumnProps = { value: string; upLabel: string; downLabel: string; onUp: () => void; onDown: () => void };

function Column({ value, upLabel, downLabel, onUp, onDown }: ColumnProps) {
  return (
    <View style={styles.column}>
      <Arrow icon="chevronUp" label={upLabel} onPress={onUp} />
      {/* 56 points is already large; 1.3 lets it follow the phone's text size and no more. */}
      <Text style={styles.digits} maxFontSizeMultiplier={1.3}>
        {value}
      </Text>
      <Arrow icon="chevronDown" label={downLabel} onPress={onDown} />
    </View>
  );
}

function Arrow({ icon, label, onPress }: { icon: 'chevronUp' | 'chevronDown'; label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.arrow, pressed && styles.pressed]}
    >
      <Icon name={icon} color={colors.text} size={size.iconSmall} strokeWidth={2.5} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  picker: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.lg },
  column: { alignItems: 'center', gap: space.sm },
  arrow: { ...ARROW, alignItems: 'center', justifyContent: 'center', borderRadius: radius.thumb, backgroundColor: colors.line },
  pressed: { opacity: 0.8 },
  digits: { ...digits, color: colors.text },
  colon: { letterSpacing: 0, color: colors.textMuted },
  actions: { gap: space.md },
});
