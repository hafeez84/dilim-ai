import { Image, Pressable, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';

import { Icon } from '@/components/Icon';
import { colors, radius, space, typography } from '@/theme/tokens';

// Board 21: rows 50 high with a 40-point thumbnail.
const ROW_HEIGHT = 50;
const THUMB = 40;

type MealRowProps = {
  /** "Menemen, peynir, ekmek" (one line, cut with an ellipsis) */
  title: string;
  /** "Kahvaltı · 08:20" */
  subtitle: string;
  /** "480 kcal" */
  trailing: string;
  onPress: () => void;
  /** The kept plate photo; without one a bowl is drawn on a dark tile, as on board 49. */
  image?: ImageSourcePropType;
};

/** One of today's meals (board 21). */
export function MealRow({ title, subtitle, trailing, onPress, image }: MealRowProps) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      {image ? (
        <Image source={image} style={styles.thumb} accessible={false} />
      ) : (
        <View style={[styles.thumb, styles.placeholder]}>
          <Icon name="bowl" color={colors.textMuted} size={20} />
        </View>
      )}
      <View style={styles.text}>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        <Text style={styles.subtitle}>{subtitle}</Text>
      </View>
      <Text style={styles.trailing}>{trailing}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.lg, minHeight: ROW_HEIGHT },
  pressed: { opacity: 0.8 },
  thumb: { width: THUMB, height: THUMB, flexShrink: 0, borderRadius: radius.thumb },
  placeholder: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.dialog },
  text: { flex: 1, minWidth: 0, gap: space.hair },
  title: { ...typography.itemTitle, color: colors.text },
  subtitle: { ...typography.caption, color: colors.textMuted },
  trailing: { ...typography.itemTitle, flexShrink: 0, color: colors.text },
});
