// Board 61 RamazanModu (T145, FR-110): "Oruç tutuyorum", the city whose imsak and iftar time the
// fasting day, and the day's split from rules.ts (dayPlan(target, true)). "Kaydet" saves the city
// (a settings column, D17) and the mode through plan-update, which has the server rebuild the menu
// for the new meal pattern (FR-056); then the reminders are planned again and the profile shows.
// Beside the board: today's imsak and iftar when ramadan_times has them, otherwise a line that
// they are missing (D78). Switching on with a health condition asks first (board 124, D80).
// Development only: `?preset=board`.
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { Pressable } from '@/components/Motion';
import { Button } from '@/components/Button';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { Icon } from '@/components/Icon';
import { OptionRow } from '@/components/OptionRow';
import { Screen } from '@/components/Screen';
import { Sheet } from '@/components/Sheet';
import { localToday } from '@/lib/day';
import { formatNumber } from '@/lib/format';
import { rescheduleReminders } from '@/lib/notifications';
import { useLang } from '@/lib/onboardingStore';
import { toastOnReturn, useFocused } from '@/lib/profile';
import { fastTimes, saveRamadanMode } from '@/lib/ramadan';
import { asksDoctorFirst } from '@/lib/ramadanView';
import { dayPlan, type IsoDate, type RamadanSlot, type RamadanTimes } from '@/lib/rules';
import { useSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';
import { provinceNames } from '@/lib/weather';
import { colors, radius, size, space, typography } from '@/theme/tokens';

/** Board 61: blocks 16 apart, label and field 8 apart, split rows 58 high. */
const GAP = 16;
const ROW = 58;
const FIELD = 52;
const CHECK = 22;
/** The native select of the board: text 18 in from the border, a small bold arrow near the edge. */
const SELECT_LEFT = 18;
const ARROW = 15;
/** The board's spans keep the browser's normal line height (about 1.21 for Inter). */
const normal = (fontSize: number) => Math.round(fontSize * 1.21 * 10) / 10;
/** The city list in its sheet, as on the theme screen (board 31). */
const LIST_ROW = 66;
const LIST_HEIGHT = 5.5 * LIST_ROW;
/** Board 61's order of the split. */
const SPLIT: readonly RamadanSlot[] = ['iftar', 'evening_snack', 'sahur'];

type Data = { on: boolean; city: string | null; targetKcal: number; today: IsoDate; times: RamadanTimes | null; conditions: string[] };

async function load(userId: string): Promise<Data> {
  const [profile, plan] = await Promise.all([
    supabase
      .from('profiles')
      .select('ramadan_mode, city, timezone, health_conditions')
      .eq('id', userId)
      .single()
      .overrideTypes<{ ramadan_mode: boolean; city: string | null; timezone: string; health_conditions: string[] }, { merge: false }>(),
    supabase.from('plans').select('target_kcal').eq('active', true).single().overrideTypes<{ target_kcal: number }, { merge: false }>(),
  ]);
  if (profile.error) throw profile.error;
  if (plan.error) throw plan.error;
  const { city, timezone } = profile.data;
  const today = localToday(timezone);
  const times = (await fastTimes(city, today)).get(today) ?? null;
  return { on: profile.data.ramadan_mode, city, targetKcal: plan.data.target_kcal, today, times, conditions: profile.data.health_conditions };
}

const board: Data | null = __DEV__ ? { on: true, city: 'İstanbul', targetKcal: 2050, today: '2026-12-28', times: null, conditions: [] } : null;

export default function RamadanScreen() {
  const { t } = useTranslation('ramadan');
  const preset = useLocalSearchParams<{ preset?: string }>().preset === 'board';
  const [stored] = useFocused(load, preset ? board : null);
  const back = { label: t('common:actions.back'), onPress: () => (router.canGoBack() ? router.back() : router.replace('/profile')) };
  if (!stored) return <Screen back={back} title={t('title')} headerGap={GAP}>{null}</Screen>;
  return <RamadanView stored={stored} preset={preset} back={back} />;
}

function RamadanView({ stored, preset, back }: { stored: Data; preset: boolean; back: { label: string; onPress: () => void } }) {
  const { t } = useTranslation('ramadan');
  const lang = useLang();
  const userId = useSession().session?.user.id;
  const [on, setOn] = useState(stored.on);
  const [city, setCity] = useState(stored.city);
  const [times, setTimes] = useState(stored.times);
  const [listOpen, setListOpen] = useState(false);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const split = dayPlan(stored.targetKcal, true);
  const selectedIndex = Math.max(0, provinceNames.indexOf(city ?? ''));

  const pick = (name: string) => {
    setListOpen(false);
    if (name === city) return;
    setCity(name);
    setTimes(null);
    if (!preset) void fastTimes(name, stored.today).then((found) => setTimes(found.get(stored.today) ?? null)).catch(() => undefined);
  };

  const save = async () => {
    if (preset || !userId || (on === stored.on && city === stored.city)) return back.onPress();
    setBusy(true);
    setFailed(false);
    if (city !== stored.city) {
      const { error } = await supabase.from('profiles').update({ city }).eq('id', userId);
      if (error) {
        setBusy(false);
        return setFailed(true);
      }
    }
    if (on !== stored.on) {
      const answer = await saveRamadanMode(on);
      if (!answer.ok) {
        setBusy(false);
        if (answer.error.code === 'consent_required') router.push('/profile/privacy'); // board 64
        else if (answer.error.code !== 'unauthorized') setFailed(true);
        return;
      }
    }
    void rescheduleReminders().catch(() => undefined);
    toastOnReturn(t('profile:personal.saved'));
    back.onPress();
  };

  return (
    <Screen
      back={back}
      title={t('title')}
      headerGap={GAP}
      footer={
        <View style={styles.footer}>
          {failed && <Text style={styles.error}>{t('profile:error')}</Text>}
          <Button label={t('save')} onPress={() => void save()} loading={busy} />
        </View>
      }
    >
      <View style={styles.blocks}>
        <Pressable
          onPress={() => (asksDoctorFirst(stored.conditions, !on) ? setAsking(true) : setOn(!on))}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: on }}
          style={[styles.fasting, on ? styles.fastingOn : styles.fastingOff]}
        >
          <View style={styles.fastingText}>
            <Text style={styles.fastingLabel}>{t('fasting')}</Text>
            <Text style={[styles.fastingNote, on && styles.onSelected]}>{t('fastingNote')}</Text>
          </View>
          <View style={[styles.check, on ? styles.checkOn : styles.checkOff]}>{on && <Icon name="check" color={colors.onAccent} size={CHECK - 4} strokeWidth={3} />}</View>
        </Pressable>

        <View style={styles.field}>
          <Text style={styles.label}>{t('city')}</Text>
          <Pressable
            onPress={() => setListOpen(true)}
            accessibilityRole="button"
            accessibilityLabel={`${t('city')}, ${city ?? t('cityPick')}`}
            style={styles.select}
          >
            <Text style={[styles.selectText, !city && styles.muted]} numberOfLines={1}>
              {city ?? t('cityPick')}
            </Text>
            <Icon name="chevronDown" color={colors.text} size={ARROW} strokeWidth={2.5} />
          </Pressable>
          <Text style={styles.hint}>{t('cityNote')}</Text>
          {/* Never the stand-ins of rules.ts as the city's times (D78). */}
          {city && <Text style={styles.hint}>{times ? t('todayTimes', { imsak: times.imsak.slice(0, 5), iftar: times.iftar.slice(0, 5) }) : t('noTimes')}</Text>}
        </View>

        <View style={styles.field}>
          <Text style={styles.label} accessibilityRole="header">
            {t('split', { kcal: formatNumber(stored.targetKcal, lang) })}
          </Text>
          <View style={styles.card}>
            {SPLIT.map((slot, i) => (
              <View key={slot} style={[styles.row, i < SPLIT.length - 1 && styles.rowLine]}>
                <View style={styles.rowText}>
                  <Text style={styles.rowName}>{t(`rows.${slot}.name`)}</Text>
                  <Text style={styles.rowNote}>{t(`rows.${slot}.note`)}</Text>
                </View>
                <Text style={styles.rowKcal}>{t('kcal', { value: formatNumber(split[slot] ?? 0, lang) })}</Text>
              </View>
            ))}
          </View>
        </View>
      </View>

      {/* Board 124: both answers come back here, on or still off; nothing is written until "Kaydet". */}
      <ConfirmDialog
        visible={asking}
        title={t('doctor.title')}
        message={t('doctor.text')}
        actions={[
          { label: t('doctor.no'), onPress: () => setAsking(false), preferred: true },
          {
            label: t('doctor.yes'),
            tone: 'accent',
            onPress: () => {
              setAsking(false);
              setOn(true);
            },
          },
        ]}
        onDismiss={() => setAsking(false)}
      />

      <Sheet visible={listOpen} onClose={() => setListOpen(false)} title={t('city')} closeLabel={t('close')} list>
        <ScrollView
          style={styles.list}
          contentContainerStyle={styles.listContent}
          contentOffset={{ x: 0, y: Math.max(0, selectedIndex * LIST_ROW - LIST_HEIGHT / 2 + LIST_ROW / 2) }}
          showsVerticalScrollIndicator={false}
        >
          {provinceNames.map((name) => (
            <OptionRow key={name} label={name} selected={name === city} onPress={() => pick(name)} compact />
          ))}
        </ScrollView>
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  blocks: { gap: GAP },
  fasting: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.lg, padding: space.xxl, borderRadius: radius.panel },
  fastingOn: { borderWidth: size.borderSelected, borderColor: colors.selectedLine, backgroundColor: colors.selected },
  fastingOff: { borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card },
  fastingText: { flexShrink: 1, gap: 3 },
  fastingLabel: { ...typography.button, lineHeight: normal(16), color: colors.text },
  onSelected: { color: colors.textMutedOnSelected },
  fastingNote: { ...typography.note, lineHeight: 18.2, color: colors.textMuted },
  check: { width: CHECK, height: CHECK, alignItems: 'center', justifyContent: 'center', borderRadius: 3 },
  checkOn: { backgroundColor: colors.accent },
  checkOff: { borderWidth: 1, borderColor: colors.textMuted, backgroundColor: colors.dialogLine },
  field: { gap: space.md },
  label: { ...typography.noteStrong, color: colors.textMuted },
  select: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
    height: FIELD,
    paddingLeft: SELECT_LEFT,
    paddingRight: 0,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.control,
    backgroundColor: colors.card,
  },
  selectText: { ...typography.option, flexShrink: 1, color: colors.text },
  muted: { color: colors.textMuted },
  hint: { ...typography.fine, lineHeight: 16.8, color: colors.textMuted },
  card: { paddingVertical: space.xxs, paddingHorizontal: space.xxl, borderWidth: 1, borderColor: colors.line, borderRadius: radius.panel, backgroundColor: colors.card },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.lg, height: ROW },
  rowLine: { borderBottomWidth: 1, borderBottomColor: colors.line },
  rowText: { flexShrink: 1, gap: space.xxs },
  rowName: { ...typography.buttonSecondary, lineHeight: normal(15), color: colors.text },
  rowNote: { ...typography.note, lineHeight: normal(13), color: colors.textMuted },
  rowKcal: { ...typography.itemTitle, lineHeight: normal(14), color: colors.text },
  footer: { gap: space.md },
  error: { ...typography.note, textAlign: 'center', color: colors.carbsInk },
  list: { height: LIST_HEIGHT },
  listContent: { gap: space.ml },
});
