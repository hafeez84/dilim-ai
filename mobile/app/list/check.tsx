import { Redirect, router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { LineSheet } from '@/components/list/LineSheet';
import { Pressable } from '@/components/Motion';
import { formatNumber } from '@/lib/format';
import { capitalized } from '@/lib/foodList';
import { genitive } from '@/lib/groupsView';
import { confirmList, correctLine, currentReading, replacedIndex, type ListItem, type ListSlot } from '@/lib/list';
import { clock } from '@/lib/listView';
import { inCase } from '@/lib/onboardingFlow';
import { useLang } from '@/lib/onboardingStore';
import { cardShadow, colors, fontFamily, pills, radius, size, space, typography } from '@/theme/tokens';

type At = { slot: number; option: number; item: number };

/** The pill and the second line of a line that is not counted (board 172). */
const BADGE: Record<ListItem['status'], string> = { ok: '', unread: 'check.badgeUnread', no_food: 'check.badgeMissing', no_amount: 'check.badgeAmount' };
const REASON: Record<ListItem['status'], string> = { ok: '', unread: '', no_food: 'check.missing', no_amount: 'check.noAmount' };

/** A corrected option's calories: its counted lines (each counted by the server), as list-read sums them. */
const optionKcal = (items: readonly ListItem[]) => Math.round(items.reduce((sum, item) => sum + (item.status === 'ok' ? (item.kcal ?? 0) : 0), 0));

/**
 * Board 172 ListeKontrol: the list as read, slot by slot; lines that are not counted are listed on
 * their own with the reason, and any line can be corrected (board 173). "Listeyi onayla" puts the
 * list in force (contracts/api.md); times, days and notes stay as written.
 */
export default function ListCheckScreen() {
  const { t } = useTranslation('list');
  const lang = useLang();
  const insets = useSafeAreaInsets();
  const reading = currentReading();
  const [slots, setSlots] = useState<ListSlot[]>(reading?.slots ?? []);
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [editing, setEditing] = useState<At | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  if (!reading) return <Redirect href="/" />;

  const lines = slots.flatMap((s) => s.options.flatMap((o) => o.items));
  const count = (status: ListItem['status']) => lines.filter((i) => i.status === status).length;
  const reasons = (
    [
      ['unread', 'unread'],
      ['no_food', 'missing'],
      ['no_amount', 'amount'],
    ] as const
  ).flatMap(([status, key]) => {
    const n = count(status);
    return n === 0 ? [] : [t(n === 1 ? `check.${key}One` : `check.${key}Many`, { count: n })];
  });
  const toCheck = lines.length - count('ok');
  const kcal = (value: number) => t('check.kcal', { value: formatNumber(value, lang) });
  const optionName = (n: number) => t('check.optionName', { n });

  const editItem = editing && slots[editing.slot]?.options[editing.option]?.items[editing.item];
  const change = (next: ListItem | null) => {
    if (!editing) return;
    setSlots(
      slots.map((slot, s) =>
        s !== editing.slot
          ? slot
          : {
              ...slot,
              options: slot.options.map((option, o) => {
                if (o !== editing.option) return option;
                const items = next ? correctLine(option.items, editing.item, next) : option.items.filter((_, i) => i !== editing.item);
                return { ...option, items, kcal: optionKcal(items) };
              }),
            },
      ),
    );
    setEditing(null);
  };

  /** "Seçenek 3'te", or "Kivinin yerine, Seçenek 3'te" when the correction names another line (board 173). */
  const inOption = (result: ListItem) => {
    if (!editing) return '';
    const option = inCase(optionName(editing.option + 1), 'locative', lang);
    const items = slots[editing.slot]?.options[editing.option]?.items ?? [];
    const at = replacedIndex(items, editing.item, result.text);
    const named = at === editing.item ? undefined : items[at];
    if (!named) return option;
    // ponytail: genitive of a person's name without its apostrophe; no k->ğ softening ("ekmekin").
    const name = capitalized(named.name);
    return t('line.instead', { name: lang === 'tr' ? genitive(name).replace("'", '') : name, option });
  };

  const confirm = async () => {
    setBusy(true);
    setFailed(false);
    try {
      await confirmList({ ...reading, slots });
      router.replace('/');
    } catch {
      setFailed(true);
      setBusy(false);
    }
  };

  const row = (key: string, label: string, onPress: () => void, body: ReactNode, end: ReactNode) => (
    <Pressable key={key} onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={styles.row}>
      <View style={styles.rowText}>{body}</View>
      {end}
      <Icon name="chevronRight" color={colors.textMuted} size={16} />
    </Pressable>
  );
  const badge = (item: ListItem) => <Text style={styles.badge}>{t(BADGE[item.status])}</Text>;
  const lineRow = (s: number, o: number, i: number, item: ListItem, multi: boolean) =>
    row(
      `${s}-${o}-${i}`,
      item.text,
      () => setEditing({ slot: s, option: o, item: i }),
      <>
        <Text style={[styles.lineText, item.status === 'unread' && styles.unread]}>{item.status === 'unread' ? `“${item.text}”` : item.text}</Text>
        {item.status !== 'ok' && (
          <Text style={styles.sub}>
            {item.status === 'unread' ? t('check.unreadLine', { option: optionName(o + 1) }) : t(REASON[item.status])}
            {item.status !== 'unread' && multi ? ` · ${optionName(o + 1)}` : ''}
          </Text>
        )}
      </>,
      item.status === 'ok' ? <Text style={styles.kcal}>{kcal(item.kcal ?? 0)}</Text> : badge(item),
    );

  const slotRows = (slot: ListSlot, s: number) => {
    const multi = slot.options.length > 1;
    const bad = slot.options.flatMap((option, o) => option.items.flatMap((item, i) => (item.status === 'ok' || !multi ? [] : [{ item, o, i }])));
    if (!multi) return slot.options.flatMap((option, o) => option.items.map((item, i) => lineRow(s, o, i, item, false)));
    // Options of one line each: "1 orta boy elma / veya / 1 orta boy armut" (board 172).
    if (slot.options.every((o) => o.items.length === 1 && o.items[0]?.status === 'ok')) {
      if (open.has(`${s}`)) return slot.options.map((option, o) => lineRow(s, o, 0, option.items[0]!, true));
      return [
        row(
          `${s}-or`,
          slot.options.map((option) => option.items[0]?.text).join(` ${t('check.or')} `),
          () => setOpen(new Set(open).add(`${s}`)),
          slot.options.map((option, o) => (
            <View key={o} style={styles.rowText}>
              {o > 0 && <Text style={styles.sub}>{t('check.or')}</Text>}
              <Text style={styles.lineText}>{option.items[0]?.text}</Text>
            </View>
          )),
          <Text style={styles.kcal}>{t('check.kcalPair', { values: slot.options.map((o) => formatNumber(o.kcal, lang)).join(' / ') })}</Text>,
        ),
      ];
    }
    return [
      ...slot.options.flatMap((option, o) =>
        open.has(`${s}-${o}`)
          ? option.items.flatMap((item, i) => (item.status === 'ok' ? [lineRow(s, o, i, item, true)] : []))
          : [
              row(
                `${s}-${o}`,
                optionName(o + 1),
                () => setOpen(new Set(open).add(`${s}-${o}`)),
                <Text style={styles.lineText}>
                  <Text style={styles.optionName}>{t('check.option', { n: o + 1 })}</Text>{' '}
                  {option.items
                    .filter((item) => item.status === 'ok')
                    .map((item) => item.text)
                    .join(', ')}
                </Text>,
                <Text style={styles.kcal}>{kcal(option.kcal)}</Text>,
              ),
            ],
      ),
      ...bad.map(({ item, o, i }) => lineRow(s, o, i, item, true)),
    ];
  };

  const editSlot = editing ? slots[editing.slot] : undefined;
  const where = editing && editSlot ? (editSlot.options.length > 1 ? `${editSlot.title} · ${optionName(editing.option + 1)}` : editSlot.title) : '';
  const subtitle = reading.week ? t('check.subtitleWeek', { week: reading.week, meals: slots.length }) : t('check.subtitle', { meals: slots.length });
  return (
    <View style={[styles.screen, { paddingTop: insets.top + size.screenTop }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.replace('/list/camera')} accessibilityRole="button" accessibilityLabel={t('common:actions.back')} style={styles.back}>
          <Icon name="back" color={colors.text} size={size.icon} />
        </Pressable>
        <View style={styles.heading}>
          <Text style={styles.title} accessibilityRole="header">
            {t('check.title')}
          </Text>
          <Text style={styles.subtitle}>{subtitle}</Text>
        </View>
      </View>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {toCheck > 0 && (
          <View style={styles.warn}>
            <Icon name="alert" color={pills.half.color} size={size.icon} />
            <Text style={styles.warnText}>{t('check.look', { count: toCheck, reasons: reasons.join(', ') })}</Text>
          </View>
        )}
        {slots.map((slot, s) => (
          <View key={s} style={styles.card}>
            <View style={styles.cardTop}>
              <Text style={styles.slot}>{slot.title}</Text>
              <Text style={styles.time}>{slot.start ? (slot.end ? `${clock(slot.start)}–${clock(slot.end)}` : clock(slot.start)) : ''}</Text>
            </View>
            {slotRows(slot, s)}
          </View>
        ))}
      </ScrollView>
      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, size.screenBottom) }]}>
        {failed && <Text style={styles.failed}>{t('check.failed')}</Text>}
        <Button label={t('check.confirm')} loading={busy} onPress={() => void confirm()} />
        <Text style={styles.footnote}>{t('check.footnote')}</Text>
      </View>
      <LineSheet
        item={editItem ?? null}
        where={where}
        inOption={inOption}
        onClose={() => setEditing(null)}
        onSave={(item) => change(item)}
        onDelete={() => change(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.xl, paddingHorizontal: size.screenSide, paddingBottom: space.lg },
  back: { width: size.touch, height: size.touch, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: colors.card, ...cardShadow },
  heading: { flexShrink: 1, gap: space.xxs },
  title: { ...typography.cardTitle, lineHeight: 25.3, letterSpacing: -0.44, color: colors.text },
  subtitle: { ...typography.note, color: colors.textMuted },
  content: { gap: space.lg, paddingHorizontal: size.screenSide, paddingBottom: space.lg },
  warn: { flexDirection: 'row', alignItems: 'center', gap: space.lg, paddingVertical: space.lg, paddingHorizontal: space.xl, borderRadius: radius.control, backgroundColor: pills.half.background },
  warnText: { ...typography.bodySmallStrong, lineHeight: 19.6, flexShrink: 1, color: pills.half.color },
  card: { paddingTop: space.lg, paddingHorizontal: space.xxl, paddingBottom: space.xs, borderRadius: radius.panel, backgroundColor: colors.card, ...cardShadow },
  cardTop: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', paddingBottom: space.md },
  slot: { fontFamily: fontFamily[700], fontSize: 15, lineHeight: 19.5, color: colors.text },
  time: { ...typography.note, color: colors.textMuted },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.ml, minHeight: 48, paddingVertical: space.md, borderTopWidth: 1, borderTopColor: colors.line },
  rowText: { flex: 1, gap: space.xxs },
  lineText: { ...typography.bodySmall, lineHeight: 19.6, color: colors.text },
  unread: { fontStyle: 'italic' },
  optionName: { fontFamily: fontFamily[600] },
  sub: { ...typography.caption, fontFamily: fontFamily[400], lineHeight: 16.2, color: colors.textMuted },
  kcal: { ...typography.noteStrong, color: colors.text },
  badge: {
    ...typography.label,
    fontSize: 11,
    lineHeight: 14.3,
    paddingVertical: 3,
    paddingHorizontal: space.md,
    overflow: 'hidden',
    borderRadius: radius.pill,
    backgroundColor: pills.half.background,
    color: pills.half.color,
  },
  footer: { gap: space.ml, paddingTop: space.lg, paddingHorizontal: size.screenSide },
  failed: { ...typography.bodySmall, textAlign: 'center', color: colors.fatInk },
  footnote: { ...typography.fine, textAlign: 'center', color: colors.textMuted },
});
