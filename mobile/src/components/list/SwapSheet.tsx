import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { Pressable } from '@/components/Motion';
import { Sheet } from '@/components/Sheet';
import { SWAP_TOLERANCE } from '@/lib/dietitianList';
import { formatNumber } from '@/lib/format';
import { swapsFor, type Swap } from '@/lib/list';
import { useLang } from '@/lib/onboardingStore';
import { colors, fontFamily, radius, size, space, typography } from '@/theme/tokens';

export type SwapTarget = {
  listId: string;
  slot: number;
  option: number;
  item: number;
  /** "Izgara tavuk göğsü", "1 porsiyon", its calories as shown on Today. */
  name: string;
  amount: string;
  kcal: number;
};

type SwapSheetProps = {
  target: SwapTarget | null;
  onClose: () => void;
  /** A swap was chosen: Today keeps it for the day (list_swaps). */
  onPick: (swap: Swap) => Promise<void>;
};

/** Boards 175 ListeAlternatif and 176 ListeAlternatifYok: list-swap's foods of the same exchange
 * group and energy; none for a mixed dish or when nothing fits. */
export function SwapSheet({ target, onClose, onPick }: SwapSheetProps) {
  const { t } = useTranslation('list');
  return (
    <Sheet visible={target !== null} onClose={onClose} title={t('swap.title')} closeLabel={t('swap.close')} gap={space.lg}>
      {target && <SwapBody target={target} onClose={onClose} onPick={onPick} />}
    </Sheet>
  );
}

function SwapBody({ target, onClose, onPick }: Omit<SwapSheetProps, 'target'> & { target: SwapTarget }) {
  const { t } = useTranslation('list');
  const lang = useLang();
  const [answer, setAnswer] = useState<{ group: string; swaps: Swap[] } | null>(null);
  const [failed, setFailed] = useState(false);
  const [picking, setPicking] = useState<string | null>(null);
  const number = (n: number) => formatNumber(n, lang);

  useEffect(() => {
    let live = true;
    void swapsFor(target.listId, target.slot, target.option, target.item).then((result) => {
      if (!live) return;
      if (result.ok) setAnswer({ group: result.data.item.group, swaps: result.data.swaps });
      else setFailed(true);
    });
    return () => {
      live = false;
    };
  }, [target]);

  const instead = <Text style={styles.sub}>{t('swap.instead', { name: target.name, amount: target.amount, kcal: number(target.kcal) })}</Text>;
  if (failed) {
    return (
      <>
        {instead}
        <Text style={styles.text}>{t('swap.failed')}</Text>
      </>
    );
  }
  if (!answer) {
    return (
      <>
        {instead}
        <ActivityIndicator color={colors.textMuted} style={styles.loading} />
      </>
    );
  }
  if (answer.swaps.length === 0) {
    // Board 176.
    return (
      <>
        {instead}
        <View style={styles.none}>
          <View style={styles.noneIcon}>
            <Icon name="soup" color={colors.accentInk} size={26} />
          </View>
          <Text style={styles.noneTitle}>{t('swap.noneTitle')}</Text>
          <Text style={styles.text}>{answer.group === 'none' ? t('swap.noneMixed', { name: target.name }) : t('swap.noneFound')}</Text>
        </View>
        <Button label={t('swap.keep')} onPress={onClose} />
        <Pressable
          onPress={() => {
            onClose();
            router.navigate('/dietitian');
          }}
          accessibilityRole="button"
          style={styles.ask}
        >
          <Text style={styles.askText}>{t('swap.ask')}</Text>
        </Pressable>
      </>
    );
  }
  return (
    <>
      <View style={styles.head}>
        {instead}
        <Text style={styles.sub}>{t('swap.group', { group: t(`swap.groups.${answer.group}`), pct: Math.round(SWAP_TOLERANCE * 100) })}</Text>
      </View>
      {answer.swaps.map((swap) => (
        <Pressable
          key={swap.food_id}
          disabled={picking !== null}
          onPress={() => {
            setPicking(swap.food_id);
            void onPick(swap)
              .catch(() => setFailed(true))
              .finally(() => setPicking(null));
          }}
          accessibilityRole="button"
          style={styles.option}
        >
          <View style={styles.optionText}>
            <View style={styles.nameRow}>
              <Text style={styles.name}>{swap.name}</Text>
              {swap.in_list && <Text style={styles.inList}>{t('swap.inList')}</Text>}
            </View>
            <Text style={styles.sub}>{swap.portion_label}</Text>
          </View>
          {picking === swap.food_id ? (
            <ActivityIndicator color={colors.textMuted} />
          ) : (
            <View style={styles.kcalBlock}>
              <Text style={styles.kcal}>{t('check.kcal', { value: number(swap.kcal) })}</Text>
              <Text style={styles.sub}>
                {swap.delta_kcal === 0 ? t('swap.same') : t(swap.delta_kcal < 0 ? 'swap.less' : 'swap.more', { value: number(Math.abs(swap.delta_kcal)) })}
              </Text>
            </View>
          )}
        </Pressable>
      ))}
      <View style={styles.note}>
        <Icon name="guard" color={colors.accentInk} size={size.iconSmall} />
        <Text style={styles.noteText}>{t('swap.note')}</Text>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  head: { gap: space.xxs },
  sub: { ...typography.note, color: colors.textMuted },
  text: { ...typography.bodySmall, textAlign: 'center', color: colors.textSoft },
  loading: { paddingVertical: space.x4 },
  option: { flexDirection: 'row', alignItems: 'center', gap: space.lg, paddingVertical: space.lg, paddingHorizontal: space.xl, borderWidth: 1, borderColor: colors.line, borderRadius: radius.control },
  optionText: { flex: 1, gap: space.xxs },
  nameRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: space.md },
  name: { fontFamily: fontFamily[600], fontSize: 15, lineHeight: 19.5, color: colors.text },
  inList: { ...typography.label, fontSize: 11, paddingVertical: 2, paddingHorizontal: space.md, overflow: 'hidden', borderRadius: radius.pill, backgroundColor: colors.selected, color: colors.accentInkOnSelected },
  kcalBlock: { alignItems: 'flex-end', gap: space.xxs },
  kcal: { fontFamily: fontFamily[700], fontSize: 15, lineHeight: 19.5, color: colors.text },
  note: { flexDirection: 'row', gap: space.lg, padding: space.xl, borderRadius: radius.control, backgroundColor: colors.canvas },
  noteText: { ...typography.note, lineHeight: 19.5, flexShrink: 1, color: colors.textSoft },
  none: { alignItems: 'center', gap: space.lg, paddingVertical: space.lg },
  noneIcon: { width: 56, height: 56, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: colors.canvas },
  noneTitle: { fontFamily: fontFamily[700], fontSize: 17, lineHeight: 22, textAlign: 'center', color: colors.text },
  ask: { minHeight: size.touch, alignItems: 'center', justifyContent: 'center' },
  askText: { ...typography.buttonSecondary, color: colors.accentInk },
});
