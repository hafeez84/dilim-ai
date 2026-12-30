// Board 64 Verilerim (FR-094) with its popups: 99 withdrawing the health-data consent, 80 the export
// on its way, 79 deleting the account with the subscription warning (FR-168). Consents are
// appended rows (the newest counts); without the health-data consent the server refuses every
// call to the model (`consent_required`) and this screen is where the app sends the user; a tap
// on the empty box gives it again. Export, delete and sign-out leave the phone through `account`
// and the session. "Kullanım istatistikleri" is the analytics switch of D157, kept on the phone
// (telemetry.ts), off until turned on, and each change is a consents row with its text version
// (D160 (4)). "Metinler" opens the legal texts (board 182). Development only: `?preset=board`, `&show=withdraw|export|delete`, and `?crash=1`,
// a native test crash for Crashlytics.
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { ListGroup, ListRow } from '@/components/ListRow';
import { Screen } from '@/components/Screen';
import { Toggle } from '@/components/Toggle';
import {
  boardAccount,
  boardProfile,
  deleteAccount,
  loadAccount,
  requestExport,
  setConsent,
  signOutHere,
  useFocused,
  type Account,
} from '@/lib/profile';
import { renewsAfterDeletion, type ConsentKind } from '@/lib/profileView';
import { useSession } from '@/lib/session';
import { analyticsEnabled, setAnalytics, testCrash } from '@/lib/telemetry';
import { wallClock } from '@/lib/day';
import { formatLongDate } from '@/lib/format';
import { useLang } from '@/lib/onboardingStore';
import { colors, space, typography } from '@/theme/tokens';

type Dialog = 'withdraw' | 'export' | 'delete';
/** Board 64's "Metinler"; the privacy notice is the row above, with its own screen (board 65). */
const TEXTS = ['health-consent', 'terms', 'subscription-terms', 'guarantee-terms'] as const;
const isDialog = (x: string | undefined): x is Dialog => x === 'withdraw' || x === 'export' || x === 'delete';

export default function PrivacyScreen() {
  const { t } = useTranslation('profile');
  const { t: tt } = useTranslation('telemetry');
  const params = useLocalSearchParams<{ preset?: string; show?: string; crash?: string }>();
  const preset = params.preset === 'board';
  const [account, setAccount] = useFocused(loadAccount, preset ? boardAccount : null);
  const { session, timeZone } = useSession();
  const lang = useLang();
  const userId = session?.user.id;
  const email = preset && boardProfile ? boardProfile.email : (session?.user.email ?? '');
  const [dialog, setDialog] = useState<Dialog | null>(preset && isDialog(params.show) ? params.show : null);
  const [busy, setBusy] = useState<'export' | 'delete' | 'signOut' | null>(null);
  const [failed, setFailed] = useState(false);
  /** The export link's last day (account answers `expires_at`). */
  const [expires, setExpires] = useState<string | null>(null);
  const [usage, setUsage] = useState(false);
  useEffect(() => {
    if (!preset) void analyticsEnabled().then(setUsage);
  }, [preset]);
  useEffect(() => {
    if (__DEV__ && params.crash === '1') testCrash();
  }, [params.crash]);
  const switchUsage = (on: boolean) => {
    setUsage(on);
    if (preset) return;
    void setAnalytics(on);
    if (userId) void setConsent(userId, 'analytics', on);
  };
  const back = { label: t('common:actions.back'), onPress: () => (router.canGoBack() ? router.back() : router.replace('/profile')) };

  const consent = async (kind: ConsentKind, granted: boolean) => {
    if (!account) return;
    setDialog(null);
    const next: Account = { ...account, consents: { ...account.consents, [kind]: granted } };
    setAccount(next);
    if (preset || !userId) return;
    if (!(await setConsent(userId, kind, granted))) setAccount(account); // not saved: the box goes back
  };

  /** Board 80 once the server has taken the request (it mails the link). */
  const exportData = async () => {
    if (preset) return setDialog('export');
    setBusy('export');
    setFailed(false);
    const answer = await requestExport();
    setBusy(null);
    if (!answer.ok) return setFailed(answer.error.code !== 'unauthorized');
    setExpires(wallClock(new Date(answer.data.expires_at), timeZone ?? 'Europe/Istanbul').date);
    setDialog('export');
  };

  /** Board 79's "Hesabı sil": the server removes the files and the user; the phone forgets the
   * session (it no longer exists) and the welcome screen opens. */
  const remove = async () => {
    setDialog(null);
    if (preset) return;
    setBusy('delete');
    setFailed(false);
    const answer = await deleteAccount();
    if (answer.ok) return signOutHere('local');
    setBusy(null);
    setFailed(answer.error.code !== 'unauthorized');
  };

  const signOut = async () => {
    if (preset) return;
    setBusy('signOut');
    await signOutHere();
  };

  if (!account) return <Screen back={back} title={t('privacy.title')} headerGap={space.xxl}>{null}</Screen>;
  const renews = renewsAfterDeletion(account.access, account.subscription);

  return (
    <Screen
      back={back}
      title={t('privacy.title')}
      headerGap={space.xxl}
      footer={<Button variant="secondary" label={t('privacy.signOut')} onPress={() => void signOut()} loading={busy === 'signOut'} />}
    >
      <View style={styles.blocks}>
        <View style={styles.group}>
          <Text style={styles.heading} accessibilityRole="header">
            {t('privacy.consents')}
          </Text>
          <Card style={styles.switches}>
            <View style={styles.divider}>
              <Toggle
                variant="setting"
                checked={account.consents.health_data}
                onChange={(on) => (on ? void consent('health_data', true) : setDialog('withdraw'))}
                label={t('privacy.healthConsent')}
                description={t('privacy.healthConsentDetail')}
              />
            </View>
            <View style={styles.divider}>
              <Toggle
                variant="setting"
                checked={account.consents.marketing}
                onChange={(on) => void consent('marketing', on)}
                label={t('privacy.marketing')}
                description={t('privacy.marketingDetail')}
              />
            </View>
            <Toggle variant="setting" checked={usage} onChange={switchUsage} label={tt('usage')} description={tt('usageDetail')} />
          </Card>
        </View>

        <ListGroup heading={t('privacy.data')}>
          <ListRow label={t('privacy.notice')} onPress={() => router.push('/profile/privacy-notice')} />
          <ListRow label={t('privacy.export')} onPress={busy === null ? () => void exportData() : undefined} />
          <ListRow label={t('privacy.delete')} destructive onPress={busy === null ? () => setDialog('delete') : undefined} />
        </ListGroup>

        <ListGroup heading={t('privacy.texts')}>
          {TEXTS.map((doc) => (
            <ListRow key={doc} label={t(`legal:titles.${doc}`)} onPress={() => router.push({ pathname: '/legal/[doc]', params: { doc } })} />
          ))}
        </ListGroup>
        {failed && (
          <Text style={styles.error} accessibilityLiveRegion="polite">
            {t('error')}
          </Text>
        )}
      </View>

      <ConfirmDialog
        visible={dialog === 'withdraw'}
        title={t('privacy.withdraw.title')}
        message={t('privacy.withdraw.text')}
        actions={[
          { label: t('privacy.withdraw.confirm'), onPress: () => void consent('health_data', false), tone: 'destructive' },
          { label: t('privacy.withdraw.delete'), onPress: () => setDialog('delete') },
          { label: t('privacy.withdraw.cancel'), onPress: () => setDialog(null), preferred: true },
        ]}
        onDismiss={() => setDialog(null)}
      />
      <ConfirmDialog
        visible={dialog === 'export'}
        title={t('privacy.exportDialog.title')}
        message={expires ? [t('privacy.exportDialog.text', { email }), t('privacy.exportDialog.expires', { date: formatLongDate(expires, lang) })] : t('privacy.exportDialog.text', { email })}
        actions={[{ label: t('privacy.exportDialog.ok'), onPress: () => setDialog(null), tone: 'accent', preferred: true }]}
        onDismiss={() => setDialog(null)}
      />
      <ConfirmDialog
        visible={dialog === 'delete'}
        title={t('privacy.deleteDialog.title')}
        message={t('privacy.deleteDialog.text')}
        warning={renews ? t('privacy.deleteDialog.warning') : undefined}
        layout="stack"
        actions={[
          ...(renews
            ? [
                {
                  label: t('privacy.deleteDialog.subscription'),
                  onPress: () => {
                    setDialog(null);
                    router.push('/profile/subscription');
                  },
                  tone: 'accent' as const,
                },
              ]
            : []),
          { label: t('privacy.deleteDialog.confirm'), onPress: () => void remove(), tone: 'destructive' },
          { label: t('privacy.deleteDialog.cancel'), onPress: () => setDialog(null), preferred: true },
        ]}
        onDismiss={() => setDialog(null)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  blocks: { gap: space.xxl },
  group: { gap: space.sm },
  heading: { ...typography.label, paddingHorizontal: space.xs, color: colors.textMuted },
  switches: { paddingVertical: 0 },
  divider: { borderBottomWidth: 1, borderBottomColor: colors.line },
  error: { ...typography.noteStrong, paddingHorizontal: space.xs, color: colors.carbsInk },
});
