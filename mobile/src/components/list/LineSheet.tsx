import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { Pressable } from '@/components/Motion';
import { Sheet } from '@/components/Sheet';
import { TextField } from '@/components/TextField';
import { formatNumber } from '@/lib/format';
import { readLine, type ListItem } from '@/lib/list';
import { capitalized } from '@/lib/foodList';
import { useLang } from '@/lib/onboardingStore';
import { colors, pills, radius, size, space, typography } from '@/theme/tokens';

/** A typed line is read 600 ms after the last key. */
const DEBOUNCE = 600;

type LineSheetProps = {
  /** The line being corrected; null closes the sheet. */
  item: ListItem | null;
  /** "Kahvaltı · Seçenek 3". */
  where: string;
  /** Under the result: "Seçenek 3'te", or "Kivinin yerine, Seçenek 3'te" when it names a line. */
  inOption: (result: ListItem) => string;
  onClose: () => void;
  onSave: (item: ListItem) => void;
  onDelete: () => void;
};

/** Board 173 ListeSatir: the line as read, what it says, and the food and calories the server
 * matches for the typed text (list-read kind `line`, no model). */
export function LineSheet({ item, where, inOption, onClose, onSave, onDelete }: LineSheetProps) {
  const { t } = useTranslation('list');
  return (
    <Sheet visible={item !== null} onClose={onClose} title={t('line.title')} closeLabel={t('line.close')} gap={space.xxl}>
      {item && <LineBody item={item} where={where} inOption={inOption} onSave={onSave} onDelete={onDelete} />}
    </Sheet>
  );
}

function LineBody({ item, where, inOption, onSave, onDelete }: Omit<LineSheetProps, 'item' | 'onClose'> & { item: ListItem }) {
  const { t } = useTranslation('list');
  const lang = useLang();
  const [text, setText] = useState(item.status === 'unread' ? '' : item.text);
  const [result, setResult] = useState<ListItem | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const said = text.trim();
    if (said === '') return;
    let live = true;
    const timer = setTimeout(() => {
      setBusy(true);
      void readLine(said).then((answer) => {
        if (!live) return;
        setBusy(false);
        if (answer.ok) setResult(answer.data.item);
      });
    }, DEBOUNCE);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [text]);

  const amount = result && result.amount !== null ? `${formatNumber(result.amount, lang, result.amount % 1 ? 1 : 0)} ${result.unit ?? 'adet'}` : null;
  return (
    <>
      <Text style={styles.where}>{where}</Text>
      <View style={styles.block}>
        <Text style={styles.label}>{t('line.photo')}</Text>
        <View style={styles.read}>
          <Text style={styles.readText} numberOfLines={2}>
            {`“${item.text}”`}
          </Text>
        </View>
      </View>
      <TextField
        label={t('line.question')}
        value={text}
        onChangeText={(next) => {
          setText(next);
          setResult(null);
        }} small autoCapitalize="none" autoCorrect={false} />
      {result?.status === 'ok' && (
        <View style={styles.result}>
          <View style={styles.tick}>
            <Icon name="check" color={colors.onAccent} size={14} strokeWidth={3} />
          </View>
          <View style={styles.resultText}>
            <Text style={styles.resultName}>{amount ? `${capitalized(result.name)} · ${amount}` : capitalized(result.name)}</Text>
            <Text style={styles.resultWhere}>{inOption(result)}</Text>
          </View>
          <Text style={styles.resultKcal}>{t('check.kcal', { value: formatNumber(result.kcal ?? 0, lang) })}</Text>
        </View>
      )}
      {result && result.status !== 'ok' && <Text style={styles.problem}>{t(result.status === 'no_amount' ? 'line.noAmount' : 'line.notFound')}</Text>}
      <View style={styles.actions}>
        <Button label={t('line.save')} disabled={busy || result?.status !== 'ok'} onPress={() => result && onSave({ ...result, fixed: item.fixed, note: item.note })} />
        <Pressable onPress={onDelete} accessibilityRole="button" style={styles.delete}>
          <Text style={styles.deleteText}>{t('line.delete')}</Text>
        </Pressable>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  where: { ...typography.note, color: colors.textMuted },
  block: { gap: space.sm },
  label: { ...typography.noteStrong, color: colors.textSoft },
  read: { minHeight: 56, justifyContent: 'center', paddingHorizontal: space.xxl, borderWidth: 1, borderColor: colors.line, borderRadius: radius.controlSmall, backgroundColor: colors.canvas },
  readText: { ...typography.bodySmall, fontStyle: 'italic', color: colors.textSoft },
  result: { flexDirection: 'row', alignItems: 'center', gap: space.lg, paddingVertical: space.lg, paddingHorizontal: space.xl, borderRadius: radius.control, backgroundColor: colors.selected },
  tick: { width: size.radio, height: size.radio, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: colors.accent },
  resultText: { flex: 1, gap: 1 },
  resultName: { ...typography.itemTitle, color: colors.text },
  resultWhere: { ...typography.caption, fontSize: 12, color: colors.textMutedOnSelected },
  resultKcal: { ...typography.itemTitle, color: colors.text },
  problem: { ...typography.bodySmall, color: pills.half.color },
  actions: { gap: space.md },
  delete: { minHeight: size.touch, alignItems: 'center', justifyContent: 'center' },
  deleteText: { ...typography.row, color: colors.accentInk },
});
