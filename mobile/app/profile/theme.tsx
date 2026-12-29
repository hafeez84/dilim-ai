// Board 31 Tema (T142, FR-100 to FR-102): automatic or a season picked by hand, the city of the
// weather, and whether snow and rain move. Each is a settings column the user's session writes at
// once (D17); a change that is not saved goes back. "Konumumu kullan" opens the system's location
// popup (board 76) and keeps only the nearest province (D72); refused, the list still works.
// "Renk" (D148): the accent, saved with the profile; a change reloads the app (src/theme/accent.ts),
// which reopens this screen. "Uygulama simgesi" (D150): the alternate icons; iOS shows its own
// notice when the icon changes (board 167). Development only: `?preset=board`.
import { getAppIconName, setAlternateAppIcon, supportsAlternateIcons } from 'expo-alternate-app-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, Linking, ScrollView, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';

import { Pressable } from '@/components/Motion';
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
import { chooseAccent, currentAccent } from '@/theme/accent';
import { APP_ICONS, type AppIcon } from '@/theme/appIcons';
import { seasonArt } from '@/theme/seasons';
import { accents, cardShadow, colors, radius, size, space, typography, type Accent } from '@/theme/tokens';

/** Board 31: blocks 14 apart, tiles 10 apart, the motion row 54 high. */
const GAP = 14;
const TILE_GAP = 10;
const CHECK = 22;
/** The city list in its sheet: compact option rows 56 high, 10 apart (as the birth-date sheet). */
const ROW = 66;
const LIST_HEIGHT = 5.5 * ROW;
const SEASONS: readonly Season[] = ['spring', 'summer', 'autumn', 'winter'];
const ACCENTS: readonly Accent[] = ['lime', 'pink'];
/** Board 31's "Renk" rows: 48 high, radius 14, a 24-point swatch. */
const ACCENT_ROW = 48;
const SWATCH = 24;
/** Board 31's icons: 38 points, radius 9, the chosen one ringed 2 points out by 1.5. */
const ICON = 38;
const ICON_RADIUS = 9;
const RING_GAP = 2;
const ICON_ART: Record<AppIcon | 'Default', ImageSourcePropType> = {
  Default: require('../../assets/icons/default.png'),
  Yilbasi: require('../../assets/icons/yilbasi.png'),
  Ramazan: require('../../assets/icons/ramazan.png'),
  Ilkbahar: require('../../assets/icons/ilkbahar.png'),
  Yaz: require('../../assets/icons/yaz.png'),
  Sonbahar: require('../../assets/icons/sonbahar.png'),
  Kis: require('../../assets/icons/kis.png'),
};
const ICONS = ['Default', ...APP_ICONS] as const;

const board: Look | null = __DEV__ ? { theme: 'auto', weather_motion: true, city: 'İstanbul', weather: { temp_c: 2, high_c: 4, condition: 'snow' } } : null;

export default function ThemeScreen() {
  const { t } = useTranslation('theme');
  const preset = useLocalSearchParams<{ preset?: string }>().preset === 'board';
  const [look, setLook] = useFocused(loadLook, preset ? board : null);
  const { session, timeZone } = useSession();
  const userId = session?.user.id;
  const back = { label: t('common:actions.back'), onPress: () => (router.canGoBack() ? router.back() : router.replace('/profile')) };
  const [accent, setAccent] = useState(currentAccent);
  const [icon, setIcon] = useState<AppIcon | 'Default'>(() => (getAppIconName() as AppIcon | null) ?? 'Default');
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
      accent={accent}
      pickAccent={(next) => {
        if (next === accent || preset || !userId) return setAccent(next);
        setAccent(next);
        // Saved: the app reloads into this screen in the new colour. Not saved: the choice goes back.
        void chooseAccent(userId, next, ['/profile', '/profile/theme']).then((saved) => saved || setAccent(accent));
      }}
      icon={icon}
      pickIcon={(next) => {
        if (next === icon) return;
        setIcon(next);
        void setAlternateAppIcon(next === 'Default' ? null : next).catch(() => setIcon(icon));
      }}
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
  accent: Accent;
  pickAccent: (accent: Accent) => void;
  icon: AppIcon | 'Default';
  pickIcon: (icon: AppIcon | 'Default') => void;
};

function ThemeView({ look, today, back, change, locate, accent, pickAccent, icon, pickIcon }: ThemeViewProps) {
  const { t } = useTranslation('theme');
  const lang = useLang();
  const [listOpen, setListOpen] = useState(false);
  const auto = look.theme === 'auto';
  const shown = auto ? today : look.theme;
  const seasonName = t(`profile:values.seasons.${today}`);
  const weather = look.weather;
  const selectedIndex = Math.max(0, provinceNames.indexOf(look.city ?? ''));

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
                style={[styles.tile, selected && styles.tileOn]}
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

        <View style={styles.setting}>
          <View style={styles.settingText}>
            <Text style={styles.settingTitle}>{t('accent.title')}</Text>
            <Text style={styles.settingNote}>{t('accent.text')}</Text>
          </View>
          <View style={styles.accents} accessibilityRole="radiogroup" accessibilityLabel={t('accent.title')}>
            {ACCENTS.map((a) => {
              const selected = a === accent;
              return (
                <Pressable
                  key={a}
                  onPress={() => pickAccent(a)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                  style={[styles.accentRow, selected && styles.accentRowOn]}
                >
                  <View style={[styles.swatch, { backgroundColor: accents[a].accent }]} />
                  <Text style={[styles.accentName, selected && styles.accentNameOn]}>{t(`accent.${a}`)}</Text>
                  {selected ? (
                    <View style={styles.check}>
                      <Icon name="check" color={colors.onAccent} size={14} strokeWidth={3} />
                    </View>
                  ) : (
                    <View style={styles.ring} />
                  )}
                </Pressable>
              );
            })}
          </View>
        </View>

        {supportsAlternateIcons && (
          <View style={[styles.setting, styles.iconSetting]}>
            <View style={styles.settingText}>
              <Text style={styles.settingTitle}>{t('icon.title')}</Text>
              <Text style={styles.settingNote}>{t('icon.text')}</Text>
            </View>
            <View style={styles.icons} accessibilityRole="radiogroup" accessibilityLabel={t('icon.title')}>
              {ICONS.map((name) => {
                const selected = name === icon;
                return (
                  <Pressable
                    key={name}
                    onPress={() => pickIcon(name)}
                    accessibilityRole="radio"
                    accessibilityLabel={t(`icon.names.${name}`)}
                    accessibilityState={{ checked: selected }}
                    style={styles.iconCell}
                  >
                    <View>
                      {selected && <View style={styles.iconRing} />}
                      <Image source={ICON_ART[name]} style={styles.icon} accessible={false} />
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}

        <ListGroup cornerRadius={radius.panel}>
          <Pressable onPress={() => setListOpen(true)} accessibilityRole="button" style={styles.row}>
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
        <Text style={styles.credit}>{t('credit')}</Text>
      </View>

      <Sheet visible={listOpen} onClose={() => setListOpen(false)} title={t('city')} closeLabel={t('close')} list>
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
  tileOn: { borderWidth: size.borderSelected, borderColor: colors.selectedLine },
  tileText: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md, paddingVertical: space.ml, paddingHorizontal: space.lg },
  tileNames: { flexShrink: 1, gap: space.xxs },
  // The board's spans keep the browser's normal line height (about 1.2).
  tileName: { ...typography.itemTitle, lineHeight: 17, color: colors.text },
  tileDetail: { ...typography.fine, lineHeight: 14.5, color: colors.textMuted },
  check: { width: CHECK, height: CHECK, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: colors.accent },
  // Board 31's "Renk" and "Uygulama simgesi" cards: 14 by 16, radius 20, the card shadow.
  setting: { gap: space.ml, paddingVertical: GAP, paddingHorizontal: space.xxl, borderRadius: radius.panel, backgroundColor: colors.card, ...cardShadow },
  iconSetting: { gap: space.lg },
  settingText: { gap: 3 },
  settingTitle: { ...typography.buttonSecondary, lineHeight: 18, color: colors.text },
  settingNote: { ...typography.note, lineHeight: 18.2, color: colors.textMuted },
  accents: { flexDirection: 'row', gap: TILE_GAP },
  accentRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.ml,
    height: ACCENT_ROW,
    paddingHorizontal: space.lg,
    borderWidth: size.borderSelected,
    borderColor: colors.line,
    borderRadius: radius.controlSmall,
    backgroundColor: colors.card,
  },
  accentRowOn: { borderColor: colors.selectedLine, backgroundColor: colors.selected },
  swatch: { width: SWATCH, height: SWATCH, borderRadius: radius.pill },
  accentName: { ...typography.bodySmallStrong, lineHeight: 17, flexGrow: 1, flexShrink: 1, color: colors.text },
  accentNameOn: { fontFamily: typography.itemTitle.fontFamily },
  ring: { width: CHECK, height: CHECK, borderWidth: size.borderSelected, borderColor: colors.lineStrong, borderRadius: radius.pill },
  icons: { flexDirection: 'row', gap: space.xs, paddingTop: space.xxs, paddingBottom: space.xs },
  iconCell: { flex: 1, alignItems: 'center' },
  icon: { width: ICON, height: ICON, borderRadius: ICON_RADIUS },
  iconRing: {
    position: 'absolute',
    top: -(RING_GAP + size.borderSelected),
    left: -(RING_GAP + size.borderSelected),
    width: ICON + 2 * (RING_GAP + size.borderSelected),
    height: ICON + 2 * (RING_GAP + size.borderSelected),
    borderWidth: size.borderSelected,
    borderColor: colors.selectedLine,
    borderRadius: ICON_RADIUS + RING_GAP + size.borderSelected,
  },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.lg, minHeight: size.listRow },
  motion: { minHeight: size.listRow, justifyContent: 'center' },
  rowLabel: { ...typography.row, flexShrink: 1, color: colors.text },
  city: { flexDirection: 'row', alignItems: 'center', gap: space.xs, flexShrink: 1 },
  cityName: { ...typography.row, flexShrink: 1, color: colors.textMuted },
  note: { ...typography.note, lineHeight: 19.5, paddingHorizontal: space.xs, color: colors.textMuted },
  credit: { ...typography.caption, paddingHorizontal: space.xs, color: colors.textMuted },
  list: { height: LIST_HEIGHT },
  listContent: { gap: space.ml },
});
