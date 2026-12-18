// Board 55 Profil: everything the user told the app, the settings and the account, one row each.
// Rows whose screens belong to later stories are drawn and inert, with the task that wires them
// (D33). Development only: `?preset=board`.
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { ListGroup, ListRow, ROW_HEIGHT_PROFILE } from '@/components/ListRow';
import { Screen } from '@/components/Screen';
import { Toast } from '@/components/Toast';
import { config } from '@/lib/config';
import { formatHeight, formatNumber, formatWeight } from '@/lib/format';
import { useLang } from '@/lib/onboardingStore';
import { boardAccount, boardProfile, loadAccount, loadProfile, useFocused, useReturnToast, type Account, type ProfileData } from '@/lib/profile';
import { ageOn, subscriptionLine } from '@/lib/profileView';
import { loadStreak } from '@/lib/progress';
import { paceForDeficit, season } from '@/lib/rules';
import { colors, fontFamily, radius, size, space, typography } from '@/theme/tokens';

// Board 55's sizes that the tokens do not have.
const AVATAR = 52;
const avatarText = { fontFamily: fontFamily[700], fontSize: 20, lineHeight: 24 };
const SECTION_GAP = 14;
/** profiles.meal_times always holds four meals (a rule of the database). */
const MEAL_COUNT = 4;

type Data = { profile: ProfileData; account: Account; streak: number };

async function load(userId: string): Promise<Data> {
  const [profile, account] = await Promise.all([loadProfile(userId), loadAccount()]);
  return { profile, account, streak: await loadStreak(profile.today).catch(() => 0) };
}

const board: Data | null = boardProfile && boardAccount ? { profile: boardProfile, account: boardAccount, streak: 11 } : null;

export default function ProfileScreen() {
  const { t } = useTranslation('profile');
  const preset = useLocalSearchParams<{ preset?: string }>().preset === 'board';
  const [data] = useFocused(load, preset ? board : null);
  const back = { label: t('common:actions.back'), onPress: () => (router.canGoBack() ? router.back() : router.replace('/')) };
  if (!data) return <Screen back={back} title={t('title')} largeTitle headerGap={SECTION_GAP}>{null}</Screen>;
  return <Profile data={data} back={back} />;
}

function Profile({ data: { profile: p, account, streak }, back }: { data: Data; back: { label: string; onPress: () => void } }) {
  const { t } = useTranslation('profile');
  const lang = useLang();
  const go = (href: Href) => () => router.push(href);
  const name = p.display_name ?? '';
  const pace = paceForDeficit(p.plan.deficitKcal);
  const subscription = subscriptionLine(account.subscription, new Date());
  const remindersOn = Object.values(p.reminders).some(Boolean);
  const [toast, hideToast] = useReturnToast();

  return (
    <View style={styles.fill}>
    <Screen back={back} title={t('title')} largeTitle headerGap={SECTION_GAP}>
      <View style={styles.sections}>
        <Pressable onPress={go('/profile/personal')} accessibilityRole="button" style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{(name[0] ?? p.email[0] ?? '').toLocaleUpperCase(lang)}</Text>
          </View>
          <View style={styles.cardText}>
            {name !== '' && (
              <Text style={styles.name} numberOfLines={1}>
                {name}
              </Text>
            )}
            <Text style={styles.summary}>
              {t('summary', { age: ageOn(p.birthDate, p.today), height: formatHeight(p.heightCm, p.units), weight: formatWeight(p.weightKg10, p.units, lang) })}
            </Text>
          </View>
          <Icon name="chevronRight" color={colors.textMuted} size={size.iconSmall} />
        </Pressable>

        <ListGroup heading={t('sections.plan')} cornerRadius={radius.panel}>
          <ListRow label={t('rows.goals')} value={t('values.kcal', { kcal: formatNumber(p.plan.targetKcal, lang) })} height={ROW_HEIGHT_PROFILE} onPress={go('/profile/nutrition-goals')} />
          <ListRow
            label={t('rows.target')}
            value={p.targetKg10 === null ? t('values.keep') : formatWeight(p.targetKg10, p.units, lang, true)}
            height={ROW_HEIGHT_PROFILE}
            onPress={go('/profile/personal?edit=target')}
          />
          <ListRow
            label={t('rows.pace')}
            value={pace === 'keep' ? t('values.keepPace') : t(`onboarding:pace.names.${pace}`)}
            height={ROW_HEIGHT_PROFILE}
            onPress={pace === 'keep' ? undefined : go('/profile/personal?edit=pace')}
          />
          <ListRow label={t('rows.mealTimes')} value={t('values.meals', { count: MEAL_COUNT })} height={ROW_HEIGHT_PROFILE} onPress={go('/setup/meal-times')} />
          <ListRow
            label={t('rows.exclusions')}
            value={p.exclusions.length === 0 ? t('menu:exclusions.everything') : p.exclusions.map((e) => t(`menu:exclusions.options.${e}`)).join(', ')}
            height={ROW_HEIGHT_PROFILE}
            onPress={go('/setup/exclusions')}
          />
          {/* Board 61 belongs to story 10 (T145), D33. */}
          <ListRow label={t('rows.ramadan')} value={t(p.ramadanMode ? 'values.on' : 'values.off')} height={ROW_HEIGHT_PROFILE} />
        </ListGroup>

        <ListGroup heading={t('sections.tracking')} cornerRadius={radius.panel}>
          <ListRow
            label={t('rows.reminders')}
            value={t(remindersOn ? 'values.on' : 'values.off')}
            valueTone={remindersOn ? 'accent' : 'muted'}
            height={ROW_HEIGHT_PROFILE}
            onPress={go('/profile/reminders')}
          />
          {/* Board 14 belongs to story 11 (T149), D33; nothing is connected before it. */}
          <ListRow label={t('rows.health')} height={ROW_HEIGHT_PROFILE} />
          <ListRow label={t('rows.history')} height={ROW_HEIGHT_PROFILE} onPress={go('/weight-history')} />
          <ListRow label={t('rows.badges')} value={t(streak === 1 ? 'values.daysOne' : 'values.days', { count: streak })} height={ROW_HEIGHT_PROFILE} onPress={go('/badges')} />
          {/* Boards 67 and 66 belong to stories 12 (T152) and 13 (T156), D33. */}
          <ListRow label={t('rows.groups')} height={ROW_HEIGHT_PROFILE} />
          <ListRow label={t('rows.widgets')} height={ROW_HEIGHT_PROFILE} />
        </ListGroup>

        <ListGroup heading={t('sections.app')} cornerRadius={radius.panel}>
          {/* Board 31 belongs to story 9 (T142), D33. */}
          <ListRow
            label={t('rows.theme')}
            value={p.theme === 'auto' ? t('values.themeAuto', { season: t(`values.seasons.${season(p.today)}`) }) : t(`values.themes.${p.theme}`)}
            height={ROW_HEIGHT_PROFILE}
          />
          <ListRow label={t('rows.preferences')} value={t(`values.units.${p.units}`)} height={ROW_HEIGHT_PROFILE} onPress={go('/profile/preferences')} />
          <ListRow label={t('rows.language')} value={t(`languages.${p.language}`)} height={ROW_HEIGHT_PROFILE} onPress={go('/profile/language')} />
        </ListGroup>

        <ListGroup heading={t('sections.account')} cornerRadius={radius.panel}>
          <ListRow
            label={t('rows.subscription')}
            value={subscription === 'none' ? undefined : t(`values.subscription.${subscription}`)}
            height={ROW_HEIGHT_PROFILE}
            onPress={go('/profile/subscription')}
          />
          {/* Board 63 belongs to story 13 (T157), D33. */}
          <ListRow label={t('rows.invite')} height={ROW_HEIGHT_PROFILE} />
          <ListRow label={t('rows.support')} height={ROW_HEIGHT_PROFILE} onPress={go('/profile/support')} />
          <ListRow label={t('rows.privacy')} height={ROW_HEIGHT_PROFILE} onPress={go('/profile/privacy')} />
        </ListGroup>

        <Text style={styles.disclaimer}>{t('disclaimer', { product: config.productName })}</Text>
      </View>
    </Screen>
    <Toast message={toast} onHide={hideToast} />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  sections: { gap: SECTION_GAP },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xl,
    padding: space.xxl,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.card,
    backgroundColor: colors.card,
  },
  avatar: { width: AVATAR, height: AVATAR, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: colors.accent },
  avatarText: { ...avatarText, color: colors.onAccent },
  cardText: { flex: 1, gap: 3 },
  name: { ...typography.heading, color: colors.text },
  summary: { ...typography.note, lineHeight: 18.2, color: colors.textMuted },
  disclaimer: { ...typography.fine, textAlign: 'center', color: colors.textMuted },
  pressed: { opacity: 0.8 },
});
