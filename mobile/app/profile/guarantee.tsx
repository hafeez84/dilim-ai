// The result guarantee's standing (FR-184) from the user's own records through rules.ts
// `guarantee`: board 110 GarantiDurum (running), 112 GarantiHak (the refund can be claimed), 114
// GarantiTamam (the plan worked), 115 GarantiKosul (conditions not met), the claim popup of board
// 111 and board 113 GarantiIstendi once `guarantee_claims` has the user's claim (FR-185).
import { router, useIsFocused } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { Icon, type IconName } from '@/components/Icon';
import { Screen } from '@/components/Screen';
import { formatWeight } from '@/lib/format';
import { online } from '@/lib/offlineQueue';
import { useLang } from '@/lib/onboardingStore';
import { claimGuarantee, loadGuarantee, manageInStore, priceOf, type GuaranteeView } from '@/lib/purchases';
import { PARAMS } from '@/lib/rules';
import { backToToday } from '@/lib/scanFlow';
import { useSession } from '@/lib/session';
import { colors, fontFamily, radius, size, space, typography } from '@/theme/tokens';

const BAR = 6;
const ROW = 48;
const STEP = 24;
const small = { ...typography.note, lineHeight: 19.5 };

const back = () => (router.canGoBack() ? router.back() : router.replace('/profile/subscription'));
const terms = () => router.push('/guarantee');

export default function GuaranteeScreen() {
  const { t } = useTranslation('guarantee');
  const focused = useIsFocused();
  const zone = useSession().timeZone ?? 'Europe/Istanbul';
  const [view, setView] = useState<GuaranteeView | null | undefined>(undefined);
  const [failed, setFailed] = useState<'offline' | 'unknown' | null>(null);

  const load = useCallback(() => {
    loadGuarantee(zone).then(setView, async () => setFailed((await online()) ? 'unknown' : 'offline'));
  }, [zone]);
  useEffect(() => {
    if (focused) load();
  }, [focused, load]);

  return (
    <Screen back={{ label: t('common:actions.back'), onPress: back }} title={t('status.title')} headerGap={space.xxl} footer={view ? <Footer view={view} reload={load} /> : undefined}>
      {view ? (
        view.claim ? <Requested view={view} /> : <Standing view={view} />
      ) : (
        failed && <Text style={styles.error}>{t(`subscription:error.${failed}`)}</Text>
      )}
    </Screen>
  );
}

/** The day, the three conditions against their targets and what they mean (boards 110, 112, 114, 115). */
function Standing({ view: { standing: g, goal, units, firstPayment } }: { view: GuaranteeView }) {
  const { t } = useTranslation('guarantee');
  const lang = useLang();
  const p = PARAMS.guarantee;
  const kg = (n: number) => formatWeight(Math.round(n * 10), units, lang); // board 59's units
  const final = g.status !== 'running';
  const loggedOk = g.loggedDays >= p.minLoggedDays;
  const weighedOk = g.weeksWeighed === p.weeks.length;
  const changed = t(`changed.${goal}`, { days: p.days, change: kg(g.changeKg) });

  // Lime while running and for what was met, amber for what was missed (boards 112, 115); the
  // change is grey when the user's part was not done, as it no longer counts (board 115).
  const tone = (ok: boolean) => (!final || ok ? colors.accentInk : colors.carbsInk);
  const changeTone = g.status === 'not_eligible' || g.status === 'closed' ? colors.textMuted : g.onTrack ? colors.accentInk : g.status === 'running' ? colors.textMuted : colors.carbsInk;

  const missing = [
    !loggedOk && t('status.notEligible.loggedMissing', { need: p.minLoggedDays, count: g.loggedDays }),
    !weighedOk && t('status.notEligible.weighedMissing', { need: p.weeks.length, count: g.weeksWeighed }),
  ].filter((x) => x !== false);

  const box: { icon: IconName; color: string; background: string; text: string } | null =
    g.status === 'running'
      ? { icon: 'check', color: colors.accentInkOnSelected, background: colors.selected, text: t(g.onTrack ? 'status.running.note' : 'status.running.behind') }
      : g.status === 'claimable'
        ? { icon: 'alert', color: colors.carbsInk, background: colors.carbsTint, text: t('status.claimable.note') }
        : g.status === 'met'
          ? { icon: 'check', color: colors.accentInkOnSelected, background: colors.selected, text: t('status.met.note', { changed }) }
          : g.status === 'not_eligible'
            ? { icon: 'alert', color: colors.textMuted, background: colors.card, text: t('status.notEligible.note', { missing: missing.join(t('status.notEligible.and')) }) }
            : null;

  const text =
    g.status === 'running'
      ? t('status.running.text', { days: p.days })
      : g.status === 'claimable'
        ? firstPayment
          ? t('status.claimable.text', { until: p.claimUntilDay, count: g.claimDaysLeft })
          : t('status.claimable.noPayment')
        : g.status === 'met'
          ? t('status.met.text')
          : t('status.notEligible.text');

  const day = Math.min(g.day, p.days);
  return (
    <View style={styles.top}>
      <View style={styles.dayCard}>
        <View style={styles.dayHead}>
          <Text style={styles.day}>{t('status.day', { day })}</Text>
          <Text style={styles.ofDays}>{t('status.ofDays', { days: p.days })}</Text>
        </View>
        <View style={styles.bar} accessible accessibilityRole="image" accessibilityLabel={t('status.progress', { days: p.days, day })}>
          <View style={[styles.fill, { width: `${(day / p.days) * 100}%` }]} />
        </View>
      </View>
      <View style={styles.list}>
        <Figure label={t('status.logged')} value={t('status.loggedValue', { count: g.loggedDays, need: p.minLoggedDays })} color={tone(loggedOk)} />
        <Figure label={t('status.weighed')} value={t('status.weighedValue', { count: g.weeksWeighed, need: p.weeks.length })} color={tone(weighedOk)} />
        <Figure label={t(`status.change.${goal}`)} value={t('status.changeValue', { change: kg(g.changeKg), threshold: kg(g.thresholdKg) })} color={changeTone} last />
      </View>
      {box && (
        <View style={[styles.box, { backgroundColor: box.background }]}>
          <Icon name={box.icon} color={box.color} size={size.icon} />
          <Text style={styles.boxText}>{box.text}</Text>
        </View>
      )}
      <Text style={styles.text}>{text}</Text>
    </View>
  );
}

function Figure({ label, value, color, last = false }: { label: string; value: string; color: string; last?: boolean }) {
  return (
    <View style={[styles.figure, !last && styles.divider]}>
      <Text style={styles.figureLabel}>{label}</Text>
      <Text style={[styles.figureValue, { color }]}>{value}</Text>
    </View>
  );
}

/** Board 113: the claim was made; what happens next (FR-185). */
function Requested({ view }: { view: GuaranteeView }) {
  const { t } = useTranslation('guarantee');
  const lang = useLang();
  const claim = view.claim!;
  return (
    <View style={styles.top}>
      <View style={styles.claimCard}>
        <View style={styles.claimHead}>
          <Icon name="check" color={colors.accentInk} size={22} />
          <Text style={styles.day}>{t('requested.title')}</Text>
        </View>
        <Text style={styles.claimAmount}>{t('requested.amount', { price: priceOf(claim, lang) })}</Text>
      </View>
      <View style={styles.nextCard}>
        <Text style={styles.heading}>{t('requested.next')}</Text>
        {(['one', 'two', 'three'] as const).map((step, i) => (
          <View key={step} style={styles.step}>
            <View style={styles.stepNumber}>
              <Text style={styles.stepNumberText}>{i + 1}</Text>
            </View>
            <Text style={styles.stepText}>{t(`requested.steps.${step}`)}</Text>
          </View>
        ))}
      </View>
      <Text style={styles.text}>{t('requested.locked')}</Text>
    </View>
  );
}

function Footer({ view, reload }: { view: GuaranteeView; reload: () => void }) {
  const { t } = useTranslation('guarantee');
  const lang = useLang();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const g = view.standing;
  const p = PARAMS.guarantee;

  if (view.claim) {
    return (
      <View style={styles.footer}>
        <Button label={t('requested.store')} onPress={() => void manageInStore('cancel')} />
        <Button variant="text" label={t('requested.ok')} onPress={backToToday} />
      </View>
    );
  }

  const claim = async () => {
    setBusy(true);
    const ok = await claimGuarantee();
    setBusy(false);
    setAsking(false);
    setFailed(!ok);
    reload(); // board 113 once the claim is stored
  };
  const kg = (n: number) => formatWeight(Math.round(n * 10), view.units, lang); // board 59's units
  const changed = t(`changed.${view.goal}`, { days: p.days, change: kg(g.changeKg) });
  const threshold = kg(g.thresholdKg);

  const main =
    g.status === 'running' ? (
      <Button label={t('status.running.claimIn', { count: g.claimOpensInDays })} onPress={() => undefined} disabled />
    ) : g.status === 'claimable' ? (
      // A trial that was never paid has nothing to refund (the server answers `no_payment`).
      <Button label={t('status.claimable.claim')} onPress={() => setAsking(true)} loading={busy} disabled={!view.firstPayment} />
    ) : g.status === 'met' ? (
      <Button label={t('status.met.progress')} onPress={() => router.navigate('/progress')} />
    ) : (
      <Button label={t('status.notEligible.back')} onPress={back} />
    );

  return (
    <View style={styles.footer}>
      {failed && <Text style={styles.error}>{t('subscription:error.unknown')}</Text>}
      {main}
      <Button variant="text" label={t('status.terms')} onPress={terms} />
      {/* Board 111. */}
      <ConfirmDialog
        visible={asking}
        title={t('claim.title')}
        message={[t('claim.text', { changed, threshold, price: view.firstPayment ? priceOf(view.firstPayment, lang) : '' }), t('claim.store')]}
        layout="stack"
        actions={[
          { label: t('claim.confirm'), tone: 'accent', onPress: () => void claim() },
          { label: t('claim.keep'), preferred: true, onPress: () => setAsking(false) },
        ]}
        onDismiss={() => setAsking(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  top: { gap: space.xxl },
  error: { ...typography.note, textAlign: 'center', color: colors.carbsInk },
  dayCard: { gap: space.ml, padding: 18, borderWidth: 1, borderColor: colors.line, borderRadius: radius.card, backgroundColor: colors.card },
  dayHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  day: { ...typography.cardTitle, color: colors.text },
  ofDays: { ...typography.bodySmallStrong, color: colors.textMuted },
  bar: { height: BAR, borderRadius: radius.pill, backgroundColor: colors.line, overflow: 'hidden' },
  fill: { height: BAR, borderRadius: radius.pill, backgroundColor: colors.accent },
  list: { paddingHorizontal: space.xxl, borderWidth: 1, borderColor: colors.line, borderRadius: radius.card, backgroundColor: colors.card },
  figure: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.lg, minHeight: ROW },
  divider: { borderBottomWidth: 1, borderBottomColor: colors.line },
  figureLabel: { ...typography.row, color: colors.text },
  figureValue: { ...typography.itemTitle },
  box: { flexDirection: 'row', alignItems: 'flex-start', gap: space.ml, paddingVertical: space.xl, paddingHorizontal: space.xxl, borderRadius: radius.panel },
  boxText: { ...typography.bodySmallStrong, flexShrink: 1, color: colors.text },
  text: { ...small, color: colors.textMuted },
  claimCard: { gap: space.sm, padding: 18, borderWidth: 1, borderColor: colors.line, borderRadius: radius.card, backgroundColor: colors.card },
  claimHead: { flexDirection: 'row', alignItems: 'center', gap: space.ml },
  claimAmount: { ...typography.bodySmallStrong, lineHeight: 19.6, color: colors.textMuted },
  nextCard: { gap: space.xl, padding: space.xxl, borderWidth: 1, borderColor: colors.line, borderRadius: radius.card, backgroundColor: colors.card },
  heading: { ...typography.noteStrong, color: colors.textMuted },
  step: { flexDirection: 'row', alignItems: 'flex-start', gap: space.lg },
  stepNumber: { width: STEP, height: STEP, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: colors.line },
  stepNumberText: { ...typography.noteStrong, fontFamily: fontFamily[600], color: colors.text },
  stepText: { ...typography.bodyStrong, lineHeight: 21.75, flexShrink: 1, color: colors.text },
  footer: { gap: space.xs },
});
