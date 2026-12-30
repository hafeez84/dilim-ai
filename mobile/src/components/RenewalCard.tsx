import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Pressable } from '@/components/Motion';
import { config } from '@/lib/config';
import { localToday, wallClock } from '@/lib/day';
import { formatLongDate } from '@/lib/format';
import { useLang } from '@/lib/onboardingStore';
import { setConsent } from '@/lib/profile';
import { renewalCardDue } from '@/lib/purchaseState';
import { useSubscription, useYearlyPrice } from '@/lib/purchases';
import { useSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';
import { cardShadow, colors, radius, size, space, typography } from '@/theme/tokens';

const DAYS = Math.max(...config.renewalReminderDays);

/**
 * Board 183 (D160 (1), legal/tr/subscription-terms.md 4): from 30 days before a yearly renewal, the
 * date, the amount and the refund of a renewal not confirmed. "Yenilemeyi onayla" records a
 * `renewal` consent and the card goes; "Aboneliği yönet" opens board 62, where the store's cancel is.
 * The same text comes as a push and in the chat (push-jobs). Shown once the store's price is known.
 */
export function RenewalCard() {
  const { t } = useTranslation('subscription');
  const lang = useLang();
  const { session, timeZone } = useSession();
  const { row } = useSubscription();
  const userId = session?.user.id;
  const zone = timeZone ?? 'Europe/Istanbul';
  /** The local date of the newest confirmation; undefined until read. */
  const [confirmedOn, setConfirmedOn] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    if (!userId) return;
    let current = true;
    void supabase
      .from('consents')
      .select('created_at')
      .eq('kind', 'renewal')
      .eq('granted', true)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle<{ created_at: string }>()
      .then(({ data, error }) => {
        if (current && !error) setConfirmedOn(data ? wallClock(new Date(data.created_at), zone).date : null);
      });
    return () => {
      current = false;
    };
  }, [userId, zone]);

  const today = localToday(zone);
  const renewsOn = row?.expires_at ? wallClock(new Date(row.expires_at), zone).date : null;
  const due = row !== null && confirmedOn !== undefined && renewalCardDue(row, renewsOn, today, confirmedOn, DAYS);
  const price = useYearlyPrice(lang, due);
  if (!due || !renewsOn || !price || !userId) return null;

  const confirm = async () => {
    setConfirmedOn(today);
    if (!(await setConsent(userId, 'renewal', true))) setConfirmedOn(null); // not saved: the card stays
  };

  return (
    <View style={styles.card}>
      <View style={styles.text}>
        <Text style={styles.title}>{t('renewal.title', { date: formatLongDate(renewsOn, lang) })}</Text>
        <Text style={styles.body}>{t('renewal.body', { price, days: config.renewalRefundDays })}</Text>
      </View>
      <View style={styles.buttons}>
        <Pressable onPress={() => void confirm()} accessibilityRole="button" style={[styles.button, styles.confirm]}>
          <Text style={styles.buttonText}>{t('renewal.confirm')}</Text>
        </Pressable>
        <Pressable onPress={() => router.push('/profile/subscription')} accessibilityRole="button" style={[styles.button, styles.manage]}>
          <Text style={styles.buttonText}>{t('renewal.manage')}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.lg, padding: space.xxl, borderRadius: radius.card, backgroundColor: colors.card, ...cardShadow },
  text: { gap: space.xs },
  title: { ...typography.heading, letterSpacing: -0.18, color: colors.text },
  body: { ...typography.bodySmall, color: colors.textSoft },
  buttons: { flexDirection: 'row', gap: space.sm },
  button: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: size.touch, borderRadius: radius.controlSmall },
  confirm: { backgroundColor: colors.accent },
  manage: { borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card },
  buttonText: { ...typography.buttonSecondary, color: colors.onAccent },
});
