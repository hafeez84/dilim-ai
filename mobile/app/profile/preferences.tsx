// Board 59 Tercihler (FR-092, FR-174): units, how the dietitian speaks, and three switches. Each is
// a settings column the user's session writes at once (D17); a change that is not saved goes
// back. The health score's switch is left out for a history of eating disorders, whose score is
// always hidden (FR-182). Development only: `?preset=board`.
import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Card } from '@/components/Card';
import { Icon } from '@/components/Icon';
import { Screen } from '@/components/Screen';
import { Toggle } from '@/components/Toggle';
import { boardProfile, loadProfile, saveSettings, useFocused, type ProfileData, type Settings } from '@/lib/profile';
import { season } from '@/lib/rules';
import { useSession } from '@/lib/session';
import { colors, fontFamily, radius, size, space, typography } from '@/theme/tokens';

/** Board 59: the theme row is 56 high, the blocks 18 apart. */
const THEME_ROW = 56;
const GAP = 18;
const segmentText = { fontSize: 14, lineHeight: 18.2 };

export default function PreferencesScreen() {
  const { t } = useTranslation('profile');
  const preset = useLocalSearchParams<{ preset?: string }>().preset === 'board';
  const [profile, setProfile] = useFocused(loadProfile, preset ? boardProfile : null);
  const userId = useSession().session?.user.id;
  const back = { label: t('common:actions.back'), onPress: () => (router.canGoBack() ? router.back() : router.replace('/profile')) };
  if (!profile) return <Screen back={back} title={t('preferences.title')} headerGap={GAP}>{null}</Screen>;

  const change = async (patch: Partial<Settings>) => {
    setProfile({ ...profile, ...patch });
    if (preset || !userId) return;
    if (!(await saveSettings(userId, patch))) setProfile(profile); // not saved: the control goes back
  };
  return <Preferences profile={profile} back={back} change={(patch) => void change(patch)} />;
}

type PreferencesProps = { profile: ProfileData; back: { label: string; onPress: () => void }; change: (patch: Partial<Settings>) => void };

function Preferences({ profile: p, back, change }: PreferencesProps) {
  const { t } = useTranslation('profile');
  const scoreHidden = p.healthConditions.includes('eating_disorder_history');
  return (
    <Screen back={back} title={t('preferences.title')} headerGap={GAP}>
      <View style={styles.blocks}>
        <Pressable onPress={() => router.push('/profile/theme')} accessibilityRole="button" style={({ pressed }) => [styles.themeRow, pressed && styles.pressed]}>
          <Text style={styles.themeLabel}>{t('rows.theme')}</Text>
          <View style={styles.themeValue}>
            <Text style={styles.value}>
              {p.theme === 'auto' ? t('values.themeAuto', { season: t(`values.seasons.${season(p.today)}`) }) : t(`values.themes.${p.theme}`)}
            </Text>
            <Icon name="chevronRight" color={colors.textMuted} size={size.iconSmall} />
          </View>
        </Pressable>

        <View style={styles.group}>
          <Text style={styles.heading}>{t('preferences.units')}</Text>
          <Segments
            value={p.units}
            options={[
              { value: 'metric', label: t('values.units.metric') },
              { value: 'imperial', label: t('values.units.imperial') },
            ]}
            onChange={(units) => change({ units })}
          />
        </View>

        <View style={styles.group}>
          <Text style={styles.heading}>{t('preferences.toneTitle')}</Text>
          <Segments
            value={p.tone}
            options={[
              { value: 'gentle', label: t('preferences.gentle') },
              { value: 'direct', label: t('preferences.direct') },
            ]}
            onChange={(tone) => change({ tone })}
          />
        </View>

        <Card style={styles.switches}>
          <View style={styles.divider}>
            <Toggle
              variant="setting"
              checked={p.add_burned}
              onChange={(on) => change({ add_burned: on })}
              label={t('preferences.addBurned')}
              description={t('preferences.addBurnedDetail')}
            />
          </View>
          <View style={!scoreHidden && styles.divider}>
            <Toggle
              variant="setting"
              checked={p.keep_photos}
              onChange={(on) => change({ keep_photos: on })}
              label={t('preferences.keepPhotos')}
              description={t('preferences.keepPhotosDetail')}
            />
          </View>
          {!scoreHidden && (
            <Toggle
              variant="setting"
              checked={p.show_health_score}
              onChange={(on) => change({ show_health_score: on })}
              label={t('preferences.healthScore')}
              description={t('preferences.healthScoreDetail')}
            />
          )}
        </Card>
      </View>
    </Screen>
  );
}

type SegmentsProps<T extends string> = { value: T; options: readonly { value: T; label: string }[]; onChange: (value: T) => void };

/** Two choices in a pill, the chosen one white (board 59). */
function Segments<T extends string>({ value, options, onChange }: SegmentsProps<T>) {
  return (
    <View style={styles.segments} accessibilityRole="radiogroup">
      {options.map((o) => (
        <Pressable
          key={o.value}
          onPress={() => o.value !== value && onChange(o.value)}
          accessibilityRole="radio"
          accessibilityState={{ selected: o.value === value }}
          style={[styles.segment, o.value === value && styles.segmentOn]}
        >
          <Text style={[styles.segmentText, o.value === value && styles.segmentTextOn]}>{o.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  blocks: { gap: GAP },
  themeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.lg,
    minHeight: THEME_ROW,
    paddingHorizontal: space.xxl,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.panel,
    backgroundColor: colors.card,
  },
  themeLabel: { ...typography.buttonSecondary, color: colors.text },
  themeValue: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  value: { ...typography.bodySmall, color: colors.textMuted },
  group: { gap: space.md },
  heading: { ...typography.noteStrong, color: colors.textMuted },
  segments: {
    flexDirection: 'row',
    gap: space.xs,
    padding: space.xs,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
  },
  segment: { flex: 1, height: size.touch, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill },
  segmentOn: { backgroundColor: colors.text },
  segmentText: { ...segmentText, fontFamily: fontFamily[500], color: colors.text },
  segmentTextOn: { fontFamily: fontFamily[600], color: colors.canvas },
  switches: { paddingVertical: 0 },
  divider: { borderBottomWidth: 1, borderBottomColor: colors.line },
  pressed: { opacity: 0.8 },
});
