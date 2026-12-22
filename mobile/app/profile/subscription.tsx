// Board 62 Abonelik (trial or paid, with the date and amount of the next charge), board 104
// AbonelikIptalEdildi (renewal off: open until the end date, FR-165), the cancel sheet of board 81
// and the refund sheet of board 105 (FR-167). Without a trial or subscription the card of board 102.
import { router, useIsFocused } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { Screen } from '@/components/Screen';
import { Sheet } from '@/components/Sheet';
import { Toast } from '@/components/Toast';
import { wallClock } from '@/lib/day';
import { formatLongDate } from '@/lib/format';
import { online } from '@/lib/offlineQueue';
import { useLang } from '@/lib/onboardingStore';
import {
  getPlans,
  isOpen,
  loadGuarantee,
  manageInStore,
  openRefundPage,
  priceOf,
  refreshSubscription,
  restore,
  useSubscription,
  type GuaranteeView,
  type Plan,
} from '@/lib/purchases';
import { guaranteeRowShown } from '@/lib/purchaseState';
import { useSession } from '@/lib/session';
import { colors, fontFamily, radius, size, space, typography } from '@/theme/tokens';

const CANCELLED_PILL = 'rgba(244, 114, 182, 0.16)';
const STEP = 28;
/** i18next context: the texts name Google Play on Android (key_android), the App Store otherwise. */
const store = Platform.OS === 'android' ? 'android' : undefined;

const back = () => (router.canGoBack() ? router.back() : router.replace('/'));

export default function SubscriptionScreen() {
  const { t } = useTranslation('subscription');
  const lang = useLang();
  const focused = useIsFocused();
  const zone = useSession().timeZone ?? 'Europe/Istanbul';
  const { loaded, row, access } = useSubscription();
  const [plans, setPlans] = useState<Plan[]>([]);
  const [guarantee, setGuarantee] = useState<GuaranteeView | null>(null);
  const [sheet, setSheet] = useState<'cancel' | 'refund' | null>(null);
  const [busy, setBusy] = useState<'cancel' | 'resume' | 'restore' | null>(null);
  const [toast, setToast] = useState<{ text: string; neutral: boolean } | null>(null);
  const [error, setError] = useState<'offline' | 'unknown' | 'unavailable' | null>(null);

  useEffect(() => {
    getPlans(null).then(setPlans, () => undefined); // only the plans' prices are read here
  }, []);
  useEffect(() => {
    if (!focused) return;
    void refreshSubscription();
    loadGuarantee(zone).then(setGuarantee, () => setGuarantee(null));
  }, [focused, zone]);

  if (!loaded) return <View style={styles.blank} />;

  const plan = plans.find((p) => p.product === row?.product);
  const price = plan ? priceOf(plan, lang) : row?.first_amount && row.currency ? priceOf({ amount: row.first_amount, currency: row.currency }, lang) : '';
  const endDate = row?.expires_at ? formatLongDate(wallClock(new Date(row.expires_at), zone).date, lang) : '';
  const state = !row || !isOpen(access) ? 'none' : row.cancelled ? 'cancelled' : row.status === 'trial' ? 'trial' : 'active';
  // Board 102's card, or board 123's once a trial or subscription has run (the stores give one trial).
  const noneKey = row?.started_at ? 'renew' : 'locked';
  const yearlyPlan = plans.find((p) => p.kind === 'yearly');
  const yearlyPrice = yearlyPlan ? priceOf(yearlyPlan, lang) : null;

  // The guarantee's row (purchaseState.ts `guaranteeRowShown`); it leaves after day 45 (rules.md).
  const standing = guarantee?.standing;
  const claimed = guarantee?.claim != null;
  const guaranteeRow =
    standing &&
    guaranteeRowShown({ status: standing.status, claimed, running: isOpen(access), paid: guarantee?.firstPayment != null, renewalOff: state === 'cancelled' }) ? (
      <Row
        label={t('screen.guarantee')}
        value={claimed ? undefined : t('screen.guaranteeDay', { day: standing.day })}
        onPress={() => router.push('/profile/guarantee')}
      />
    ) : null;

  const act = async (kind: 'cancel' | 'resume' | 'restore') => {
    setBusy(kind);
    setError(null);
    const outcome = kind === 'restore' ? await restore() : await manageInStore(kind);
    setBusy(null);
    setSheet(null);
    if (outcome === 'failed') setError((await online()) ? 'unknown' : 'offline');
    else if (outcome === 'unavailable') setError('unavailable');
    else if (kind === 'restore') setToast({ text: t(outcome === 'done' ? 'restored' : 'nothingToRestore'), neutral: outcome !== 'done' });
  };

  const rows: ReactNode[] =
    state === 'cancelled'
      ? [guaranteeRow, <Row key="refund" label={t('screen.refund')} onPress={() => setSheet('refund')} />]
      : state === 'none'
        ? [<Row key="restore" label={t('screen.restore')} onPress={() => void act('restore')} />, guaranteeRow]
        : [
            <Row key="change" label={t('screen.change')} onPress={() => router.push('/paywall')} />,
            <Row key="restore" label={t('screen.restore')} onPress={() => void act('restore')} />,
            guaranteeRow,
            <Row key="refund" label={t('screen.refund')} onPress={() => setSheet('refund')} />,
            <Row key="cancel" label={t('screen.cancel')} destructive onPress={() => setSheet('cancel')} />,
          ];

  return (
    <View style={styles.blank}>
      <Screen
        back={{ label: t('common:actions.back'), onPress: back }}
        title={t('screen.title')}
        headerGap={space.xxl}
        footer={state === 'cancelled' ? <Button label={t('screen.resume')} onPress={() => void act('resume')} loading={busy === 'resume'} /> : undefined}
      >
        <View style={styles.top}>
          {state === 'none' && access === 'claimed' ? null : state === 'none' ? (
            <View style={[styles.card, styles.cardOn]}>
              <Text style={styles.cardTitle}>{t(`${noneKey}.title`)}</Text>
              {(noneKey === 'locked' || yearlyPrice) && <Text style={styles.cardText}>{t(`${noneKey}.body`, { price: yearlyPrice })}</Text>}
              <Button label={t(`${noneKey}.start`)} onPress={() => router.push('/paywall')} />
            </View>
          ) : state === 'cancelled' ? (
            <View style={[styles.card, styles.cardOff]}>
              <Pill label={t('screen.status.cancelled')} color={colors.fat} background={CANCELLED_PILL} />
              <Text style={styles.cardTitle}>{t('screen.cancelledTitle', { date: endDate })}</Text>
              <Text style={styles.cardText}>{t('screen.cancelledText')}</Text>
            </View>
          ) : (
            <View style={[styles.card, styles.cardOn]}>
              <Pill label={t(`screen.status.${state}`)} color={colors.onAccent} background={colors.accent} />
              {plan && <Text style={styles.cardTitle}>{t(`screen.plan.${plan.kind}`, { price })}</Text>}
              <Text style={styles.cardText}>{t(state === 'trial' ? 'screen.trialText' : 'screen.activeText', { date: endDate, price })}</Text>
            </View>
          )}
          <View style={styles.list}>
            {rows
              .filter((r) => r !== null)
              .map((r, i, shown) => (
                <View key={i} style={i < shown.length - 1 && styles.divider}>
                  {r}
                </View>
              ))}
          </View>
          {(state === 'trial' || state === 'active') && <Text style={styles.note}>{t('screen.cancelNote', { context: store })}</Text>}
          {error && <Text style={styles.error}>{t(`error.${error}`)}</Text>}
        </View>
      </Screen>

      {/* Board 81: renewal is switched off in the store; access stays until the end date. */}
      <Sheet visible={sheet === 'cancel'} onClose={() => setSheet(null)} title={t('cancel.title')} message={t('cancel.text', { date: endDate })} gap={18}>
        <Text style={styles.storeNote}>{t('cancel.store', { context: store })}</Text>
        <View style={styles.sheetButtons}>
          <Button variant="danger" label={t('cancel.confirm', { context: store })} onPress={() => void act('cancel')} loading={busy === 'cancel'} />
          <Button label={t('cancel.keep')} onPress={() => setSheet(null)} />
        </View>
      </Sheet>

      {/* Board 105: the store decides; nothing is promised outside the guarantee (FR-167). */}
      <Sheet visible={sheet === 'refund'} onClose={() => setSheet(null)} title={t('refund.title')} message={t('refund.text')}>
        <View style={styles.steps}>
          {(['one', 'two', 'three'] as const).map((step, i) => (
            <View key={step} style={styles.step}>
              <View style={styles.stepNumber}>
                <Text style={styles.stepNumberText}>{i + 1}</Text>
              </View>
              <Text style={styles.stepText}>{t(`refund.steps.${step}`)}</Text>
            </View>
          ))}
        </View>
        <View style={styles.refundButtons}>
          <Button label={t('refund.open')} onPress={() => void openRefundPage()} />
          <Button variant="text" label={t('refund.close')} onPress={() => setSheet(null)} />
        </View>
      </Sheet>
      <Toast message={toast?.text ?? null} neutral={toast?.neutral} onHide={() => setToast(null)} />
    </View>
  );
}

function Pill({ label, color, background }: { label: string; color: string; background: string }) {
  return (
    <View style={[styles.pill, { backgroundColor: background }]}>
      <Text style={[styles.pillText, { color }]}>{label}</Text>
    </View>
  );
}

type RowProps = { label: string; value?: string; destructive?: boolean; onPress: () => void };

/** A row of board 62's list: a label, an optional grey value and the chevron. */
function Row({ label, value, destructive = false, onPress }: RowProps) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <Text style={[styles.rowLabel, destructive && styles.destructive]}>{label}</Text>
      <View style={styles.rowEnd}>
        {value !== undefined && <Text style={styles.rowValue}>{value}</Text>}
        <Icon name="chevronRight" color={destructive ? colors.fat : colors.textMuted} size={size.iconSmall} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  blank: { flex: 1, backgroundColor: colors.canvas },
  top: { gap: space.xxl },
  card: { gap: space.ml, padding: 18, borderRadius: radius.card },
  cardOn: { borderWidth: size.borderSelected, borderColor: colors.accent, backgroundColor: colors.selected },
  cardOff: { borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card },
  pill: { alignSelf: 'flex-start', paddingVertical: 3, paddingHorizontal: space.ml, borderRadius: radius.pill },
  pillText: { ...typography.label },
  cardTitle: { ...typography.cardTitle, color: colors.text },
  cardText: { ...typography.bodySmall, color: colors.textSoft },
  list: { paddingHorizontal: space.xxl, borderWidth: 1, borderColor: colors.line, borderRadius: radius.card, backgroundColor: colors.card },
  divider: { borderBottomWidth: 1, borderBottomColor: colors.line },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.lg, minHeight: size.listRow },
  rowLabel: { ...typography.row, flexShrink: 1, color: colors.text },
  destructive: { color: colors.fat },
  rowEnd: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  rowValue: { ...typography.bodySmall, color: colors.textMuted },
  note: { ...typography.note, lineHeight: 19.5, paddingHorizontal: space.xs, color: colors.textMuted },
  error: { ...typography.note, textAlign: 'center', color: colors.carbs },
  storeNote: {
    ...typography.bodySmallStrong,
    paddingVertical: space.xl,
    paddingHorizontal: space.xxl,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.panel,
    backgroundColor: colors.canvas,
    color: colors.text,
  },
  sheetButtons: { gap: space.md },
  steps: { gap: space.lg },
  step: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  stepNumber: { width: STEP, height: STEP, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: colors.line },
  stepNumberText: { ...typography.noteStrong, fontFamily: fontFamily[700], color: colors.text },
  stepText: { ...typography.bodyStrong, flexShrink: 1, color: colors.text },
  refundButtons: { gap: space.xs },
  pressed: { opacity: 0.8 },
});
