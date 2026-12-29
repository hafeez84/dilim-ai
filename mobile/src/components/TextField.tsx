import { useRef, useState, type ReactNode } from 'react';
import { StyleSheet, Text, TextInput, View, type TextInputInstance, type TextInputProps } from 'react-native';

import { Pressable } from '@/components/Motion';
import { Icon } from '@/components/Icon';
import { formatNumber, type Lang } from '@/lib/format';
import { colors, fontFamily, radius, size, space, typography } from '@/theme/tokens';

// Sizes and type the tokens do not have, from the boards named.
const INPUT_HEIGHT = 56; // board 71
const BOX_HEIGHT = 60; // select boxes (board 04) and code boxes (board 72)
const inputText = { fontFamily: fontFamily[500], fontSize: 17 }; // board 71
const INPUT_HEIGHT_SMALL = 52; // board 50
const inputTextSmall = { fontFamily: fontFamily[500], fontSize: 16 }; // board 50
const selectText = { fontFamily: fontFamily[600], fontSize: 20, lineHeight: 24 }; // board 04
const codeDigit = { fontFamily: fontFamily[700], fontSize: 24, lineHeight: 29 }; // board 72
const bigNumber = { fontFamily: fontFamily[700], fontSize: 72, lineHeight: 72, letterSpacing: -2.88 }; // boards 05, 06, 08
const bigUnit = { fontFamily: fontFamily[600], fontSize: 20, lineHeight: 28 }; // boards 05, 06, 08
const CODE_LENGTH = 6;

type TextFieldProps = Omit<TextInputProps, 'style' | 'placeholderTextColor'> & {
  label: string;
  /** The label's colour: the macro colours on board 50; grey otherwise. */
  labelColor?: string;
  /** 52 points high with 16/500 text (board 50). */
  small?: boolean;
};

/** Label above a 56-point field with a lime border while focused (board 71). */
export function TextField({ label, labelColor, small = false, onFocus, onBlur, ...input }: TextFieldProps) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.field}>
      <Text style={[styles.label, labelColor !== undefined && { color: labelColor }]} importantForAccessibility="no" accessibilityElementsHidden>
        {label}
      </Text>
      <TextInput
        {...input}
        accessibilityLabel={label}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        placeholderTextColor={colors.textMuted}
        selectionColor={colors.accentInk}
        cursorColor={colors.accentInk}
        keyboardAppearance="dark"
        style={[styles.input, small && styles.inputSmall, focused && styles.focused]}
      />
    </View>
  );
}

type SelectFieldProps = {
  label: string;
  value: string;
  /** Opens the screen's own picker. */
  onPress: () => void;
};

/** Label above a box with the chosen value and a chevron, the day / month / year of board 04. */
export function SelectField({ label, value, onPress }: SelectFieldProps) {
  return (
    <View style={styles.field}>
      <Text style={styles.label} importantForAccessibility="no" accessibilityElementsHidden>
        {label}
      </Text>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${label}, ${value}`}
        style={styles.select}
      >
        <Text style={styles.selectValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
          {value}
        </Text>
        <Icon name="chevronDown" color={colors.text} size={14} strokeWidth={2.5} />
      </Pressable>
    </View>
  );
}

type NumberStepperProps = {
  value: number;
  onChange: (value: number) => void;
  /** Change per press of − or +: 1 cm (board 05), 0.1 kg (06), 0.5 kg (08). */
  step: number;
  min: number;
  max: number;
  decimals: number;
  /** "cm", "kg" */
  unit: string;
  lang: Lang;
  /** What the number is, for screen readers ("Boy"). */
  label: string;
  /** "1 cm azalt", "1 cm artır" */
  decreaseLabel: string;
  increaseLabel: string;
  /** A line under the number, between the buttons (board 35: "Geçen haftadan 0,6 kg az"). */
  below?: ReactNode;
  /** How the number is shown instead of formatNumber: a height in feet and inches ("5′ 10″"). */
  format?: (value: number) => string;
};

/**
 * The large number between − and + (boards 05, 06, 08). Tapping the number opens the number pad,
 * so a far-away value can be typed instead of pressed step by step; the number sits on a field
 * outline so that it looks typeable (D139). Board 35, with its line under the number, draws none.
 */
export function NumberStepper(props: NumberStepperProps) {
  const { value, onChange, step, min, max, decimals, unit, lang, label, decreaseLabel, increaseLabel, below, format } = props;
  const input = useRef<TextInputInstance>(null);
  const [draft, setDraft] = useState<string | null>(null);

  const round = (n: number) => Math.round(n * 10 ** decimals) / 10 ** decimals;
  const set = (n: number) => onChange(Math.min(max, Math.max(min, round(n))));
  const formatted = format ? format(value) : formatNumber(value, lang, decimals);
  // Heights and weights stay below 1,000, so a typed "." or "," is a decimal mark, never grouping.
  const parse = (text: string) => {
    const n = Number(decimals > 0 ? text.replace(',', '.') : text.replace(/[.,]/g, ''));
    return text !== '' && Number.isFinite(n) ? n : null;
  };
  // A typed value inside the range counts at once (so "Devam et" sees it with the keyboard still
  // open); on leaving, what was typed is pulled into the range.
  const type = (text: string) => {
    const clean = text.replace(/[^\d.,]/g, '');
    const n = parse(clean);
    setDraft(clean);
    if (n !== null && n >= min && n <= max) onChange(round(n));
  };
  const commit = () => {
    const n = draft === null ? null : parse(draft);
    if (n !== null) set(n);
    setDraft(null);
  };
  const nudge = (delta: number) => {
    setDraft(null);
    set(value + delta);
  };

  const number = (
    <Pressable
      onPress={() => input.current?.focus()}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ text: `${formatted} ${unit}` }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }, { name: 'activate' }]}
      onAccessibilityAction={(e) => {
        if (e.nativeEvent.actionName === 'increment') nudge(step);
        if (e.nativeEvent.actionName === 'decrement') nudge(-step);
        if (e.nativeEvent.actionName === 'activate') input.current?.focus();
      }}
      style={[styles.number, below === undefined && styles.numberField]}
    >
      {/* 72 points is already large: it follows the phone's text size up to 1.3x, and a long value
          (a weight in lb: "200,4") shrinks to fit between the buttons. */}
      <Text style={styles.bigNumber} maxFontSizeMultiplier={1.3} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
        {draft ?? formatted}
      </Text>
      <Text style={styles.bigUnit} maxFontSizeMultiplier={1.5}>
        {unit}
      </Text>
      <TextInput
        ref={input}
        value={draft ?? (format ? String(value) : formatted)}
        onChangeText={type}
        onBlur={commit}
        onSubmitEditing={commit}
        keyboardType={decimals > 0 ? 'decimal-pad' : 'number-pad'}
        keyboardAppearance="dark"
        selectTextOnFocus
        caretHidden
        accessible={false}
        accessibilityLabel={label}
        style={styles.hidden}
      />
    </Pressable>
  );

  return (
    <View style={styles.stepper}>
      <StepButton icon="minus" label={decreaseLabel} onPress={() => nudge(-step)} />
      {below === undefined ? (
        number
      ) : (
        <View style={styles.middle}>
          {number}
          {below}
        </View>
      )}
      <StepButton icon="plus" label={increaseLabel} onPress={() => nudge(step)} />
    </View>
  );
}

function StepButton({ icon, label, onPress }: { icon: 'minus' | 'plus'; label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={styles.stepButton}
    >
      <Icon name={icon} color={colors.accentInk} size={size.icon} />
    </Pressable>
  );
}

type CodeFieldProps = {
  value: string;
  onChangeText: (code: string) => void;
  /** "6 haneli doğrulama kodu" */
  accessibilityLabel: string;
  autoFocus?: boolean;
};

/** Six boxes for the e-mail code; the next empty box has the lime border (board 72). */
export function CodeField({ value, onChangeText, accessibilityLabel, autoFocus }: CodeFieldProps) {
  const input = useRef<TextInputInstance>(null);
  return (
    <Pressable
      onPress={() => input.current?.focus()}
      accessible
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ text: value.split('').join(' ') }}
      accessibilityActions={[{ name: 'activate' }]}
      onAccessibilityAction={() => input.current?.focus()}
      style={styles.code}
    >
      {Array.from({ length: CODE_LENGTH }, (_, i) => (
        <View key={i} style={[styles.codeBox, i === value.length && styles.codeBoxActive]}>
          <Text style={styles.codeDigit} maxFontSizeMultiplier={1.5}>
            {value[i] ?? ''}
          </Text>
        </View>
      ))}
      <TextInput
        ref={input}
        value={value}
        onChangeText={(text) => onChangeText(text.replace(/\D/g, '').slice(0, CODE_LENGTH))}
        maxLength={CODE_LENGTH}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="one-time-code"
        keyboardAppearance="dark"
        autoFocus={autoFocus}
        caretHidden
        accessible={false}
        accessibilityLabel={accessibilityLabel}
        style={styles.hidden}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  field: { gap: space.md },
  label: { ...typography.noteStrong, color: colors.textMuted },
  input: {
    ...inputText,
    minHeight: INPUT_HEIGHT,
    paddingHorizontal: space.xxl,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.control,
    backgroundColor: colors.card,
    color: colors.text,
  },
  inputSmall: { ...inputTextSmall, minHeight: INPUT_HEIGHT_SMALL },
  focused: { borderWidth: size.borderSelected, borderColor: colors.selectedLine },
  select: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.xs,
    minHeight: BOX_HEIGHT,
    paddingHorizontal: space.lg,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.control,
    backgroundColor: colors.card,
  },
  selectValue: { ...selectText, flexShrink: 1, color: colors.text },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.lg },
  stepButton: {
    width: size.button,
    height: size.button,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
  },
  middle: { flexShrink: 1, alignItems: 'center', gap: space.md },
  number: { flexShrink: 1, flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', gap: space.md },
  numberField: {
    flex: 1,
    padding: space.lg,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.control,
    backgroundColor: colors.card,
  },
  bigNumber: { ...bigNumber, flexShrink: 1, color: colors.text },
  bigUnit: { ...bigUnit, color: colors.textMuted },
  // Receives the keyboard only; the Text beside it shows what is typed. Not hit-tested: the
  // Pressable around it focuses it.
  hidden: { position: 'absolute', width: 1, height: 1, opacity: 0, pointerEvents: 'none' },
  code: { flexDirection: 'row', gap: space.md },
  codeBox: {
    flex: 1,
    minHeight: BOX_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.controlSmall,
    backgroundColor: colors.card,
  },
  codeBoxActive: { borderWidth: size.borderSelected, borderColor: colors.selectedLine },
  codeDigit: { ...codeDigit, color: colors.text },
});
