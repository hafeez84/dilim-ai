// Board 39 Ekle: the add sheet over Today. The section "Bu saatte sık yediklerin" needs the
// frequent foods of story 6 and is left out until then (T110).
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon, type IconName } from '@/components/Icon';
import { Sheet } from '@/components/Sheet';
import { colors, fontFamily, radius, space, typography } from '@/theme/tokens';

const SNAP_HEIGHT = 72;
const SNAP_PADDING = 18;
const TILE_HEIGHT = 84;

// Story 6 builds where these go: barcode T108 (app/scan/barcode.tsx), food search T109
// (app/food/search.tsx), exercise and water T112 (app/exercise.tsx, app/water.tsx). Until then
// they are drawn and do nothing (D33).
const tiles: readonly { icon: IconName; color: string; label: string }[] = [
  { icon: 'barcode', color: colors.accent, label: 'barcode' },
  { icon: 'search', color: colors.accent, label: 'search' },
  { icon: 'dumbbell', color: colors.accent, label: 'exercise' },
  { icon: 'drop', color: colors.protein, label: 'water' },
];

export default function AddSheet() {
  const { t } = useTranslation('add');
  return (
    <Sheet visible onClose={() => router.back()} title={t('title')} closeLabel={t('close')} gap={space.xl}>
      <Pressable
        onPress={() => router.replace('/scan')}
        accessibilityRole="button"
        style={({ pressed }) => [styles.snap, pressed && styles.pressed]}
      >
        <Icon name="camera" color={colors.onAccent} size={26} />
        <View style={styles.snapText}>
          <Text style={styles.snapTitle}>{t('snap')}</Text>
          <Text style={styles.snapSubtitle}>{t('snapHint')}</Text>
        </View>
      </Pressable>
      <View style={styles.tiles}>
        {tiles.map((tile) => (
          <View key={tile.label} style={styles.tile} accessible accessibilityLabel={t(tile.label)}>
            <Icon name={tile.icon} color={tile.color} size={22} />
            <Text style={styles.tileText}>{t(tile.label)}</Text>
          </View>
        ))}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  snap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xl,
    minHeight: SNAP_HEIGHT,
    paddingHorizontal: SNAP_PADDING,
    borderRadius: radius.panel,
    backgroundColor: colors.accent,
  },
  pressed: { opacity: 0.8 },
  snapText: { flexShrink: 1, gap: space.xxs },
  snapTitle: { fontFamily: fontFamily[700], fontSize: 17, lineHeight: 20.4, color: colors.onAccent },
  snapSubtitle: { ...typography.caption, fontSize: 13, lineHeight: 16.9, color: colors.onAccent },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: space.ml },
  tile: {
    flexBasis: '40%',
    flexGrow: 1,
    justifyContent: 'center',
    gap: space.md,
    minHeight: TILE_HEIGHT,
    paddingHorizontal: space.xxl,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.panel,
    backgroundColor: colors.canvas,
  },
  tileText: { ...typography.buttonSecondary, color: colors.text },
});
