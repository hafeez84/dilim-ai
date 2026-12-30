// Board 20 Deneme: the trial screen, shown once by itself after the first advice, then after every
// refused AI call, from Today's locked card (board 102) and from "Planı değiştir" (board 62). Each
// plan's full amount and period and the dates come from the store's product data (FR-163); one
// subscription has everything (FR-164). Above the button (D160 (2), MSY art. 15(1)(ğ)): the price
// and period, the automatic renewal and how to cancel, the withdrawal exception, and the legal texts.
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { ActivityIndicator, Platform, StyleSheet, Text, View } from 'react-native';

import { Pressable } from '@/components/Motion';
import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { LegalLink } from '@/components/LegalLink';
import { Screen } from '@/components/Screen';
import { Toast } from '@/components/Toast';
import { config } from '@/lib/config';
import { localToday } from '@/lib/day';
import { formatLongDate } from '@/lib/format';
import { permissionAnswered } from '@/lib/notifications';
import { online } from '@/lib/offlineQueue';
import { useLang } from '@/lib/onboardingStore';
import { REMINDER_DAYS_BEFORE, trialDates } from '@/lib/purchaseState';
import { getPlans, isOpen, priceOf, purchase, restore, useSubscription, type Plan } from '@/lib/purchases';
import { PARAMS } from '@/lib/rules';
import { useSession } from '@/lib/session';
import { colors, fontFamily, radius, size, space, typography } from '@/theme/tokens';

// From board 20; not in the tokens. The board is 47 points taller than the phone's space under the
// status bar (D25), and what is charged when (FR-163) and the guarantee must show without scrolling
// above the pinned button: the vertical spacing is tighter than the board's, the type is the board's.
const TITLE = { ...typography.title, fontSize: 30, lineHeight: 32, letterSpacing: -0.6 };
const PLAN_HEIGHT = 50;
const DOT = 10;
const LINK_HEIGHT = 22;
const timelineNote = { ...typography.note, lineHeight: 18.2 };
/** "30 ve 7 gün önce hatırlatırız" (D160 (1)). */
const RENEWAL_DAYS = config.renewalReminderDays;

const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));

export default function PaywallScreen() {
  const { t } = useTranslation('subscription');
  const lang = useLang();
  const { timeZone } = useSession();
  const { loaded, access, row } = useSubscription();
  const [plans, setPlans] = useState<Plan[] | null>(null);
  const [chosen, setChosen] = useState<Plan['kind']>('yearly');
  const [busy, setBusy] = useState<'buy' | 'restore' | null>(null);
  const [error, setError] = useState<'offline' | 'unknown' | 'unavailable' | null>(null);
  const [toast, setToast] = useState<{ text: string; neutral: boolean } | null>(null);

  // The plans wait for the user's subscription state, which decides whether a trial is offered; the
  // button cannot be pressed before (FR-163).
  useEffect(() => {
    if (!loaded) return;
    let current = true;
    getPlans(row).then(
      (got) => current && setPlans(got),
      () => current && setPlans([]),
    );
    return () => {
      current = false;
    };
  }, [loaded, row]);
  // A guarantee claim ended the paid features for good (D70): nothing is sold again; board 113 says why.
  useEffect(() => {
    if (loaded && access === 'claimed') router.replace('/profile/guarantee');
  }, [loaded, access]);

  const plan = plans?.find((p) => p.kind === chosen) ?? plans?.[0];
  const today = localToday(timeZone ?? 'Europe/Istanbul');
  const dates = plan?.trial ? trialDates(today, plan.trial) : null;
  const price = plan ? priceOf(plan, lang) : '';

  // When the trial starts, the notification question follows (board 15, then board 13) unless the
  // onboarding already got an answer to the system's dialog. A purchase without a trial (the
  // stores give one) or a restore goes back.
  const done = async (trialStarted: boolean) => {
    if (trialStarted && !(await permissionAnswered().catch(() => true))) router.replace('/setup/notifications');
    else leave();
  };
  const failed = async () => setError((await online()) ? 'unknown' : 'offline');

  const buy = async () => {
    if (!plan) return;
    const trialStarts = plan.trial !== null && !isOpen(access);
    setBusy('buy');
    setError(null);
    const outcome = await purchase(plan);
    setBusy(null);
    if (outcome === 'done') await done(trialStarts);
    else if (outcome === 'unavailable') setError('unavailable');
    else if (outcome === 'failed') await failed();
  };

  const restorePurchase = async () => {
    setBusy('restore');
    setError(null);
    const outcome = await restore();
    setBusy(null);
    if (outcome === 'done') await done(false);
    else if (outcome === 'nothing') setToast({ text: t('nothingToRestore'), neutral: true });
    else if (outcome === 'unavailable') setError('unavailable');
    else await failed();
  };

  return (
    <View style={styles.root}>
      <Screen
        footer={
          <View style={styles.footer}>
            {error && <Text style={styles.error}>{t(`error.${error}`)}</Text>}
            {plan && (
              <Text style={styles.terms}>
                {[
                  plan.kind === 'yearly' ? t('paywall.renewsYearly', { price, first: RENEWAL_DAYS[0], second: RENEWAL_DAYS[1] }) : t('paywall.renewsMonthly', { price }),
                  t(Platform.OS === 'android' ? 'paywall.cancelAndroid' : 'paywall.cancelIos'),
                  t('paywall.withdrawal'),
                ].join(' ')}
              </Text>
            )}
            <Text style={[styles.terms, styles.links]}>
              <Trans
                t={t}
                i18nKey="paywall.links"
                components={{ sub: <LegalLink doc="subscription-terms" />, terms: <LegalLink doc="terms" />, notice: <LegalLink doc="privacy-notice" /> }}
              />
            </Text>
            <Button
              label={dates ? t('paywall.start', { days: dates.days }) : t('paywall.subscribe')}
              onPress={() => void buy()}
              loading={busy === 'buy'}
              disabled={!plan || busy !== null}
            />
            <Button variant="quiet" label={t('paywall.restore')} onPress={() => void restorePurchase()} loading={busy === 'restore'} disabled={busy !== null} />
          </View>
        }
      >
        <View style={styles.top}>
          <View style={styles.head}>
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{t('paywall.badge')}</Text>
            </View>
            <Pressable onPress={leave} accessibilityRole="button" style={styles.notNow}>
              <Text style={styles.notNowText}>{t('paywall.notNow')}</Text>
            </Pressable>
          </View>
          <Text style={styles.title} accessibilityRole="header">
            {t('paywall.title')} <Text style={styles.accent}>{t('paywall.titleAccent')}</Text>
          </Text>
          <View style={styles.features}>
            {(['portions', 'menu', 'reminders'] as const).map((key) => (
              <View key={key} style={styles.feature}>
                <Icon name="check" color={colors.accentInk} size={size.icon} />
                <Text style={styles.featureText}>{t(`paywall.features.${key}`)}</Text>
              </View>
            ))}
          </View>
          <Pressable onPress={() => router.push('/why')} accessibilityRole="link" style={styles.why}>
            <Text style={styles.whyText}>{t('paywall.why')}</Text>
          </Pressable>

          {plans === null ? (
            <ActivityIndicator color={colors.accentInk} />
          ) : plans.length === 0 ? (
            <Text style={styles.error}>{t('paywall.unavailable')}</Text>
          ) : (
            <>
              <View style={styles.plans} accessibilityRole="radiogroup">
                {plans.map((p) => (
                  <PlanButton
                    key={p.kind}
                    title={t(`paywall.plans.${p.kind}`)}
                    note={t(`paywall.plans.${p.kind}Note`)}
                    price={priceOf(p, lang)}
                    selected={p.kind === plan?.kind}
                    onPress={() => setChosen(p.kind)}
                  />
                ))}
              </View>
              <View style={styles.timeline}>
                {dates ? (
                  <>
                    <Step dot={colors.accent} title={t('paywall.today')} note={t('paywall.todayNote')} />
                    <Step dot={colors.accent} title={formatLongDate(dates.reminder, lang)} note={t('paywall.reminderNote', { days: REMINDER_DAYS_BEFORE })} />
                    <Step dot={colors.text} title={formatLongDate(dates.firstCharge, lang)} note={t('paywall.chargeNote', { price })} />
                  </>
                ) : (
                  <Step dot={colors.text} title={t('paywall.today')} note={t('paywall.todayCharge', { price })} />
                )}
              </View>
            </>
          )}
          {/* Inside the scrolling part, so that the dates above it stay in view on a phone
              shorter than the board (D25). */}
          <Pressable onPress={() => router.push('/guarantee')} accessibilityRole="button" style={styles.guarantee}>
            <Icon name="shield" color={colors.accentInk} size={size.icon} />
            {/* The conditions sit beside the promise (Reklam Yönetmeliği 7(5)(e), f106). */}
            <View style={styles.guaranteeLines}>
              <Text style={styles.guaranteeText}>{t('paywall.guarantee', { days: PARAMS.guarantee.days })}</Text>
              <Text style={styles.guaranteeCondition}>
                {t('paywall.guaranteeCondition', { days: PARAMS.guarantee.days, logged: PARAMS.guarantee.minLoggedDays })}
              </Text>
            </View>
            <Icon name="chevronRight" color={colors.textMuted} size={size.iconSmall} />
          </Pressable>
        </View>
      </Screen>
      <Toast message={toast?.text ?? null} neutral={toast?.neutral} onHide={() => setToast(null)} />
    </View>
  );
}

type PlanButtonProps = { title: string; note: string; price: string; selected: boolean; onPress: () => void };

/** A plan with its full amount and period (board 20): never a monthly figure for the yearly plan. */
function PlanButton({ title, note, price, selected, onPress }: PlanButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      style={[styles.plan, selected ? styles.planOn : styles.planOff]}
    >
      {selected ? (
        <View style={[styles.radio, styles.radioOn]}>
          <Icon name="check" color={colors.onAccent} size={14} strokeWidth={2} />
        </View>
      ) : (
        <View style={[styles.radio, styles.radioOff]} />
      )}
      <View style={styles.planText}>
        <Text style={styles.planTitle}>{title}</Text>
        <Text style={[styles.planNote, selected && styles.onSelected]}>{note}</Text>
      </View>
      <Text style={styles.planPrice}>{price}</Text>
    </Pressable>
  );
}

function Step({ dot, title, note }: { dot: string; title: string; note: string }) {
  return (
    <View style={styles.step}>
      <View style={[styles.dot, { backgroundColor: dot }]} />
      <View style={styles.stepText}>
        <Text style={styles.stepTitle}>{title}</Text>
        <Text style={styles.stepNote}>{note}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.canvas },
  top: { gap: space.md },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: size.touch },
  badge: { paddingVertical: 3, paddingHorizontal: space.ml, borderRadius: radius.pill, backgroundColor: colors.accent },
  badgeText: { ...typography.label, color: colors.onAccent },
  notNow: { minHeight: size.touch, justifyContent: 'center' },
  notNowText: { ...typography.bodySmallStrong, color: colors.textMuted },
  title: { ...TITLE, color: colors.text },
  accent: { color: colors.accentInk },
  features: { gap: space.xs },
  feature: { flexDirection: 'row', alignItems: 'flex-start', gap: space.lg },
  featureText: { ...typography.bodyStrong, flexShrink: 1, color: colors.text },
  why: { alignSelf: 'flex-start', minHeight: LINK_HEIGHT, justifyContent: 'center' },
  whyText: { ...typography.itemTitle, color: colors.accentInk },
  plans: { gap: space.sm },
  plan: { flexDirection: 'row', alignItems: 'center', gap: space.lg, minHeight: PLAN_HEIGHT, paddingHorizontal: space.xl, borderRadius: radius.tile },
  planOn: { borderWidth: size.borderSelected, borderColor: colors.selectedLine, backgroundColor: colors.selected },
  planOff: { borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card },
  radio: { width: size.radio, height: size.radio, borderRadius: radius.pill },
  radioOn: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accent },
  radioOff: { borderWidth: size.borderSelected, borderColor: colors.lineStrong },
  planText: { flexGrow: 1, flexShrink: 1, gap: 1 },
  planTitle: { ...typography.buttonSecondary, color: colors.text },
  onSelected: { color: colors.textMutedOnSelected },
  planNote: { ...typography.fine, lineHeight: 15.6, color: colors.textMuted },
  planPrice: { ...typography.buttonSecondary, fontFamily: fontFamily[700], color: colors.text },
  timeline: {
    gap: space.sm,
    paddingVertical: space.ml,
    paddingHorizontal: space.xxl,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.panel,
    backgroundColor: colors.card,
  },
  step: { flexDirection: 'row', alignItems: 'flex-start', gap: space.lg },
  dot: { width: DOT, height: DOT, marginTop: 5, borderRadius: radius.pill },
  stepText: { flexShrink: 1, gap: 1 },
  stepTitle: { ...typography.itemTitle, color: colors.text },
  stepNote: { ...timelineNote, color: colors.textMuted },
  footer: { gap: space.xxs },
  guarantee: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.ml,
    minHeight: size.touch,
    paddingVertical: space.sm,
    paddingHorizontal: space.xl,
    borderWidth: 1,
    borderColor: colors.accentTintLine,
    borderRadius: radius.control,
    backgroundColor: colors.accentTint,
  },
  guaranteeLines: { flexGrow: 1, flexShrink: 1, gap: 1 },
  guaranteeText: { ...typography.noteStrong, fontFamily: fontFamily[500], color: colors.text },
  guaranteeCondition: { ...typography.fine, lineHeight: 16.8, color: colors.textSoft },
  terms: { ...typography.fine, lineHeight: 16.8, color: colors.textMuted },
  links: { marginBottom: space.xs },
  error: { ...typography.note, textAlign: 'center', color: colors.carbsInk },
});
