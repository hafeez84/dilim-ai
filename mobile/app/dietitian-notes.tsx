// Board 26 Tanidiklarim, "Hakkında bildiklerim": what the dietitian goes by (FR-045). The plan's
// facts, the patterns and preferences it noticed (each pattern with the count and period it is
// based on, copied from the statistics by the server) and what it changed because of them. A
// deleted note disappears at once; the server does not recreate it for 30 days.
// Development only: `?preset=board` shows the board's notes.
import { router, useIsFocused, useLocalSearchParams } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Screen } from '@/components/Screen';
import type { Obstacle } from '@/lib/api';
import { formatNumber, formatWeight, type Units } from '@/lib/format';
import { useLang } from '@/lib/onboardingStore';
import { paceForDeficit, type HealthCondition } from '@/lib/rules';
import { useSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';
import { colors, fontFamily, radius, size, space, typography } from '@/theme/tokens';

// Sizes and type of board 26 that the tokens do not have.
const HEADER_GAP = 14;
const ROW_HEIGHT = 46;
const NOTE_MIN_HEIGHT = 52;
/** Two lines of a note make the board's 60-point row. */
const NOTE_PADDING_Y = 10;
const noteText = { ...typography.bodySmall, lineHeight: 19.6 };
const doneText = { ...typography.bodySmallStrong, lineHeight: 19.6 };
const value = { fontFamily: fontFamily[400], fontSize: 14, lineHeight: 18 };

type Note = {
  id: string;
  kind: 'pattern' | 'preference' | 'action';
  /** The pattern's name (dinner_over_budget); its action note is action_<pattern key> (D44). */
  key: string | null;
  text: string;
  /** `{"count":4,"period_days":12}` for a pattern (data-model.md). */
  evidence: { count?: number; period_days?: number } | null;
};

type Known = {
  /** Tenths of a kilogram, as rules.ts counts. Null target: the plan keeps the weight. */
  targetKg10: number | null;
  weightKg10: number | null;
  deficitKcal: number;
  targetKcal: number;
  health: HealthCondition[];
  obstacles: Obstacle[];
  notes: Note[];
  /** profiles.units: the target in kg or lb (FR-092). */
  units: Units;
};

type PlanRow = { target_kcal: number; deficit_kcal: number; target_weight_kg: number | null };
type ProfileRow = { health_conditions: HealthCondition[]; obstacles: Obstacle[]; units: Units };

const kg10 = (kg: number) => Math.round(kg * 10);

/** Row-level security limits every read to the user's own rows. */
async function load(userId: string): Promise<Known> {
  const [profile, plan, weighIn, notes] = await Promise.all([
    supabase.from('profiles').select('health_conditions, obstacles, units').eq('id', userId).single().overrideTypes<ProfileRow, { merge: false }>(),
    supabase.from('plans').select('target_kcal, deficit_kcal, target_weight_kg').eq('active', true).single().overrideTypes<PlanRow, { merge: false }>(),
    supabase.from('weigh_ins').select('weight_kg').order('local_date', { ascending: false }).limit(1).maybeSingle().overrideTypes<{ weight_kg: number }, { merge: false }>(),
    supabase.from('dietitian_notes').select('id, kind, key, text, evidence').is('deleted_at', null).order('created_at').overrideTypes<Note[], { merge: false }>(),
  ]);
  if (profile.error) throw profile.error;
  if (plan.error) throw plan.error;
  if (weighIn.error) throw weighIn.error;
  if (notes.error) throw notes.error;
  return {
    targetKg10: plan.data.target_weight_kg === null ? null : kg10(plan.data.target_weight_kg),
    weightKg10: weighIn.data ? kg10(weighIn.data.weight_kg) : null,
    deficitKcal: plan.data.deficit_kcal,
    targetKcal: plan.data.target_kcal,
    health: profile.data.health_conditions,
    obstacles: profile.data.obstacles,
    notes: notes.data,
    units: profile.data.units,
  };
}


export default function DietitianNotesScreen() {
  const { t } = useTranslation('dietitian');
  const lang = useLang();
  const userId = useSession().session?.user.id;
  const params = useLocalSearchParams<{ preset?: string }>();
  const preset = __DEV__ && params.preset === 'board';
  const [known, setKnown] = useState<Known | null>(preset ? board : null);

  // Again on each focus: "Seni zorlayan" may have been changed on board 11.
  const focused = useIsFocused();
  useEffect(() => {
    if (!userId || preset || !focused) return;
    let current = true;
    load(userId)
      .then((fresh) => current && setKnown(fresh))
      .catch(() => undefined); // no connection: the screen stays empty, the back button works
    return () => {
      current = false;
    };
  }, [userId, preset, focused]);

  /** Gone at once, a pattern together with its action note (D44: every note can be deleted, the
   * actions through their pattern); put back if the server refused, so the list never shows a
   * note as deleted when it is not. */
  const remove = async (note: Note) => {
    const linked = note.kind === 'pattern' && note.key ? `action_${note.key}` : null;
    const gone = known?.notes.filter((n) => n.id === note.id || (linked !== null && n.key === linked)) ?? [note];
    const ids = gone.map((n) => n.id);
    setKnown((k) => k && { ...k, notes: k.notes.filter((n) => !ids.includes(n.id)) });
    if (preset) return;
    // One statement: both rows are deleted, or neither.
    const { error } = await supabase.from('dietitian_notes').update({ deleted_at: new Date().toISOString() }).in('id', ids);
    if (error) setKnown((k) => k && { ...k, notes: [...k.notes, ...gone] });
  };

  const back = { label: t('back', { ns: 'common', keyPrefix: 'actions' }), onPress: () => router.back() };
  if (!known) return <Screen back={back} title={t('notes.title')} headerGap={HEADER_GAP}>{null}</Screen>;

  const pace = paceForDeficit(known.deficitKcal, known.health.length > 0);
  const left = known.targetKg10 !== null && known.weightKg10 !== null ? Math.max(0, (known.deficitKcal >= 0 ? 1 : -1) * (known.weightKg10 - known.targetKg10)) : null;
  /** "80 kg": the board writes a whole target without its decimal. */
  const target = (kg10: number) => formatWeight(kg10, known.units, lang, true);
  const noticed = [...known.notes.filter((n) => n.kind === 'pattern'), ...known.notes.filter((n) => n.kind === 'preference')];
  const done = known.notes.filter((n) => n.kind === 'action');
  const list = (items: string[]) => (items.length > 0 ? items.join(', ') : t('notes.none'));

  return (
    <Screen back={back} title={t('notes.title')} headerGap={HEADER_GAP}>
      <View style={styles.blocks}>
        <Text style={styles.intro}>{t('notes.intro')}</Text>

        <Section title={t('notes.plan')}>
          <View style={styles.planCard}>
            <Row
              label={t('notes.target')}
              value={
                known.targetKg10 === null
                  ? t('notes.targetKeep')
                  : left === null
                    ? target(known.targetKg10)
                    : t('notes.targetValue', { target: target(known.targetKg10), left: formatWeight(left, known.units, lang) })
              }
            />
            <Row
              label={t('notes.pace')}
              value={t('notes.paceValue', {
                pace: pace === 'keep' ? t('notes.paceKeep') : t(`pace.names.${pace}`, { ns: 'onboarding' }),
                kcal: formatNumber(known.targetKcal, lang),
              })}
            />
            {/* Board 09's question from the profile, saved through plan-update (restricted mode). */}
            <Row
              label={t('notes.health')}
              value={list(known.health.map((c) => t(`health.conditions.${c}`, { ns: 'onboarding' })))}
              onPress={() => router.push('/profile/personal?edit=health&from=notes')}
            />
            <Row label={t('notes.obstacles')} value={list(known.obstacles.map((o) => t(`notes.obstacle.${o}`)))} onPress={() => router.push('/setup/obstacles')} last />
          </View>
        </Section>

        {noticed.length > 0 && (
          <Section title={t('notes.noticed')}>
            <View style={styles.notesCard}>
              {noticed.map((note, i) => (
                <View key={note.id} style={[styles.note, i < noticed.length - 1 && styles.line]}>
                  <Text style={styles.noteText}>
                    {note.evidence?.count && note.evidence.period_days
                      ? `${note.text} ${t('notes.evidence', { count: note.evidence.count, days: note.evidence.period_days })}`
                      : note.text}
                  </Text>
                  <Pressable onPress={() => void remove(note)} accessibilityRole="button" accessibilityLabel={t('notes.delete')} style={({ pressed }) => [styles.delete, pressed && styles.pressed]}>
                    <Icon name="close" color={colors.textMuted} size={16} />
                  </Pressable>
                </View>
              ))}
            </View>
          </Section>
        )}

        {done.length > 0 && (
          <Section title={t('notes.done')}>
            <View style={styles.doneCard}>
              {done.map((note) => (
                <View key={note.id} style={styles.doneRow}>
                  <View style={styles.check}>
                    <Icon name="check" color={colors.accent} size={size.iconSmall} strokeWidth={2.5} />
                  </View>
                  <Text style={styles.doneText}>{note.text}</Text>
                </View>
              ))}
            </View>
          </Section>
        )}

        <Text style={styles.private}>{t('notes.private')}</Text>
      </View>
    </Screen>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle} accessibilityRole="header">
        {title}
      </Text>
      {children}
    </View>
  );
}

type RowProps = { label: string; value: string; onPress?: () => void; last?: boolean };

/** A line of the plan card; with `onPress` it carries a chevron and opens another screen. */
function Row({ label, value: shown, onPress, last = false }: RowProps) {
  const content = (
    <>
      <Text style={styles.rowLabel}>{label}</Text>
      <View style={styles.rowEnd}>
        <Text style={styles.rowValue} numberOfLines={1}>
          {shown}
        </Text>
        {onPress && <Icon name="chevronRight" color={colors.textMuted} size={size.iconSmall} />}
      </View>
    </>
  );
  const style = [styles.row, !last && styles.line];
  if (!onPress) return <View style={style}>{content}</View>;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [style, pressed && styles.pressed]}>
      {content}
    </Pressable>
  );
}

// Development only (`?preset=board`): board 26's notes for the story day's user (90.9 kg).
const board: Known | null = __DEV__
  ? {
      targetKg10: 800,
      weightKg10: 909,
      deficitKcal: 550,
      targetKcal: 2050,
      health: [],
      obstacles: ['portions'],
      notes: [
        { id: 'n1', kind: 'pattern', key: 'dinner_over_budget', text: 'Akşam yemeklerinde porsiyonu aşmaya yatkınsın.', evidence: { count: 4, period_days: 12 } },
        { id: 'n2', kind: 'pattern', key: 'weekend_logging_drop', text: 'Hafta sonları öğün kaydın azalıyor.', evidence: null },
        { id: 'n3', kind: 'preference', key: null, text: 'Tavuğu kırmızı ete tercih ediyorsun.', evidence: null },
        { id: 'n4', kind: 'action', key: 'action_dinner_over_budget', text: 'Akşam yemeğinden 15 dakika önce hatırlatıyorum.', evidence: null },
        { id: 'n5', kind: 'action', key: 'action_prefers_chicken', text: 'Menüne haftada 4 gün tavuk koydum.', evidence: null },
      ],
      units: 'metric',
    }
  : null;

const styles = StyleSheet.create({
  blocks: { gap: space.xl },
  intro: { ...typography.bodySmall, color: colors.textMuted },
  section: { gap: space.sm },
  sectionTitle: { ...typography.label, paddingHorizontal: space.xs, color: colors.textMuted },
  planCard: { paddingHorizontal: space.xxl, borderWidth: 1, borderColor: colors.line, borderRadius: radius.panel, backgroundColor: colors.card },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.lg, height: ROW_HEIGHT },
  line: { borderBottomWidth: 1, borderBottomColor: colors.line },
  rowLabel: { ...typography.row, color: colors.text },
  rowEnd: { flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: space.xs },
  rowValue: { ...value, flexShrink: 1, color: colors.textMuted },
  pressed: { opacity: 0.8 },
  notesCard: { paddingLeft: space.xxl, paddingRight: space.xs, borderWidth: 1, borderColor: colors.line, borderRadius: radius.panel, backgroundColor: colors.card },
  note: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.xs, minHeight: NOTE_MIN_HEIGHT },
  noteText: { ...noteText, flexShrink: 1, paddingVertical: NOTE_PADDING_Y, color: colors.textReading },
  delete: { width: size.touch, height: size.touch, alignItems: 'center', justifyContent: 'center' },
  doneCard: { gap: space.lg, paddingVertical: space.xl, paddingHorizontal: space.xxl, borderRadius: radius.panel, backgroundColor: colors.selected },
  doneRow: { flexDirection: 'row', alignItems: 'flex-start', gap: space.ml },
  check: { marginTop: 1 },
  doneText: { ...doneText, flexShrink: 1, color: colors.text },
  private: { ...typography.fine, textAlign: 'center', color: colors.textMuted },
});
