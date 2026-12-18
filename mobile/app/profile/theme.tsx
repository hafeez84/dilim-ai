// Board 31 Tema (T142, FR-100 to FR-102): automatic or a season picked by hand, the city of the
// weather, and whether snow and rain move. Each is a settings column the user's session writes at
// once (D17); a change that is not saved goes back. "Konumumu kullan" opens the system's location
// popup (board 76) and keeps only the nearest province (D72); refused, the list still works.
// Development only: `?preset=board`.
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, PanResponder, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Card } from '@/components/Card';
import { Icon } from '@/components/Icon';
import { ListGroup, ListRow } from '@/components/ListRow';
import { OptionRow } from '@/components/OptionRow';
import { Screen } from '@/components/Screen';
import { Sheet } from '@/components/Sheet';
import { Toggle } from '@/components/Toggle';
import { localToday } from '@/lib/day';
import { formatNumber } from '@/lib/format';
import { useLang } from '@/lib/onboardingStore';
import { useFocused } from '@/lib/profile';
import { season as seasonOf, type Season } from '@/lib/rules';
import { useSession } from '@/lib/session';
import { cityFromLocation, loadLook, provinceNames, saveLook, type Look, type LookPatch } from '@/lib/weather';
import { seasonArt } from '@/theme/seasons';
import { colors, radius, size, space, typography } from '@/theme/tokens';

/** Board 31: blocks 14 apart, tiles 10 apart, the motion row 54 high. */
const GAP = 14;
const TILE_GAP = 10;
const CHECK = 22;
/** The city list in its sheet: compact option rows 56 high, 10 apart (as the birth-date sheet). */
const ROW = 66;
const LIST_HEIGHT = 5.5 * ROW;
/** Points of vertical movement before a touch on the list is a scroll, not a tap. */
const LIST_DRAG = 8;
const SEASONS: readonly Season[] = ['spring', 'summer', 'autumn', 'winter'];

const board: Look | null = __DEV__ ? { theme: 'auto', weather_motion: true, city: 'İstanbul', weather: { temp_c: 2, high_c: 4, condition: 'snow' } } : null;

export default function ThemeScreen() {
  const { t } = useTranslation('theme');
  const preset = useLocalSearchParams<{ preset?: string }>().preset === 'board';
  const [look, setLook] = useFocused(loadLook, preset ? board : null);
  const { session, timeZone } = useSession();
  const userId = session?.user.id;
  const back = { label: t('common:actions.back'), onPress: () => (router.canGoBack() ? router.back() : router.replace('/profile')) };
  if (!look) return <Screen back={back} title={t('title')} headerGap={GAP}>{null}</Screen>;

  const change = async (patch: LookPatch) => {
    setLook({ ...look, ...patch });
    if (preset || !userId) return;
    if (!(await saveLook(userId, look, patch))) return setLook(look); // not saved: the control goes back
    if (patch.city !== undefined) setLook(await loadLook(userId).catch(() => ({ ...look, ...patch, weather: null }))); // the new city's weather
  };

  const locate = async () => {
    const found = await cityFromLocation().catch(() => 'denied' as const);
    if (found === 'blocked') return void Linking.openSettings(); // the phone will not ask again
    if (found !== 'denied' && found.city !== look.city) await change({ city: found.city });
  };

  return (
    <ThemeView
      look={look}
      today={seasonOf(localToday(timeZone ?? 'Europe/Istanbul'))}
      back={back}
      change={(patch) => void change(patch)}
      locate={() => void locate()}
    />
  );
}

type ThemeViewProps = {
  look: Look;
  /** The season of the user's date: what automatic shows. */
  today: Season;
  back: { label: string; onPress: () => void };
  change: (patch: LookPatch) => void;
  locate: () => void;
};

function ThemeView({ look, today, back, change, locate }: ThemeViewProps) {
  const { t } = useTranslation('theme');
  const lang = useLang();
  const [listOpen, setListOpen] = useState(false);
  const auto = look.theme === 'auto';
  const shown = auto ? today : look.theme;
  const seasonName = t(`profile:values.seasons.${today}`);
  const weather = look.weather;
  const selectedIndex = Math.max(0, provinceNames.indexOf(look.city ?? ''));
  // A vertical drag on the list scrolls it: it is claimed here, before the sheet's drag-to-close
  // (Sheet.tsx) takes every downward move; closing stays with the grabber, the title and the X.
  const listDrag = useMemo(() => PanResponder.create({ onMoveShouldSetPanResponderCapture: (_, g) => Math.abs(g.dy) > LIST_DRAG, onPanResponderTerminationRequest: () => false, onShouldBlockNativeResponder: () => false }), []);

  return (
    <Screen back={back} title={t('title')} headerGap={GAP}>
      <View style={styles.blocks}>
        <Card style={styles.auto}>
          <Toggle
            variant="setting"
            checked={auto}
            onChange={(on) => change({ theme: on ? 'auto' : today })}
            label={t('auto')}
            description={
              weather
                ? t('todayWeather', { season: seasonName, weather: t('weather', { temp: formatNumber(weather.temp_c, lang), condition: t(`conditions.${weather.condition}`) }) })
                : t('today', { season: seasonName })
            }
          />
        </Card>

        <View style={styles.tiles}>
          {SEASONS.map((s) => {
            const Art = seasonArt[s];
            const selected = s === shown;
            return (
              <Pressable
                key={s}
                onPress={() => change({ theme: s })}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                style={({ pressed }) => [styles.tile, selected && styles.tileOn, pressed && styles.pressed]}
              >
                <Art part="thumb" />
                <View style={styles.tileText}>
                  <View style={styles.tileNames}>
                    <Text style={styles.tileName}>{t(`seasons.${s}.name`)}</Text>
                    <Text style={styles.tileDetail}>{t(`seasons.${s}.detail`)}</Text>
                  </View>
                  {selected && (
                    <View style={styles.check}>
                      <Icon name="check" color={colors.onAccent} size={14} strokeWidth={3} />
                    </View>
                  )}
                </View>
              </Pressable>
            );
          })}
        </View>

        <ListGroup cornerRadius={radius.panel}>
          <Pressable onPress={() => setListOpen(true)} accessibilityRole="button" style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
            <Text style={styles.rowLabel}>{t('city')}</Text>
            <View style={styles.city}>
              <Text style={styles.cityName} numberOfLines={1}>
                {look.city ?? ''}
              </Text>
              <Icon name="chevronDown" color={colors.textMuted} size={size.iconSmall} />
            </View>
          </Pressable>
          <ListRow label={t('useLocation')} onPress={locate} />
          <View style={styles.motion}>
            <Toggle variant="setting" checked={look.weather_motion} onChange={(on) => change({ weather_motion: on })} label={t('motion')} />
          </View>
        </ListGroup>

        <Text style={styles.note}>{t('note')}</Text>
      </View>

      <Sheet visible={listOpen} onClose={() => setListOpen(false)} title={t('city')} closeLabel={t('close')}>
        <View {...listDrag.panHandlers}>
        <ScrollView
          style={styles.list}
          contentContainerStyle={styles.listContent}
          contentOffset={{ x: 0, y: Math.max(0, selectedIndex * ROW - LIST_HEIGHT / 2 + ROW / 2) }}
          showsVerticalScrollIndicator={false}
        >
          {provinceNames.map((name) => (
            <OptionRow
              key={name}
              label={name}
              selected={name === look.city}
              onPress={() => {
                setListOpen(false);
                if (name !== look.city) change({ city: name });
              }}
              compact
            />
          ))}
        </ScrollView>
        </View>
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  blocks: { gap: GAP },
  // Board 31: 14 by 16 around a 64-point setting row would be 92 high; the board's row is 68.
  auto: { paddingVertical: space.xxs, borderRadius: radius.panel },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: TILE_GAP },
  tile: {
    width: '48.5%',
    flexGrow: 1,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.panel,
    backgroundColor: colors.card,
  },
  tileOn: { borderWidth: size.borderSelected, borderColor: colors.accent },
  tileText: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md, paddingVertical: space.ml, paddingHorizontal: space.lg },
  tileNames: { flexShrink: 1, gap: space.xxs },
  // The board's spans keep the browser's normal line height (about 1.2).
  tileName: { ...typography.itemTitle, lineHeight: 17, color: colors.text },
  tileDetail: { ...typography.fine, lineHeight: 14.5, color: colors.textMuted },
  check: { width: CHECK, height: CHECK, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: colors.accent },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.lg, minHeight: size.listRow },
  motion: { minHeight: size.listRow, justifyContent: 'center' },
  rowLabel: { ...typography.row, flexShrink: 1, color: colors.text },
  city: { flexDirection: 'row', alignItems: 'center', gap: space.xs, flexShrink: 1 },
  cityName: { ...typography.row, flexShrink: 1, color: colors.textMuted },
  note: { ...typography.note, lineHeight: 19.5, paddingHorizontal: space.xs, color: colors.textMuted },
  list: { height: LIST_HEIGHT },
  listContent: { gap: space.ml },
  pressed: { opacity: 0.8 },
});
