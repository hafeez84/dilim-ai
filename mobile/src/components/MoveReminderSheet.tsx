import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { Sheet } from '@/components/Sheet';
import { colors, radius, size, space, typography } from '@/theme/tokens';

/** Board 156: the icon is 48 round. */
const BADGE = 48;

type MoveReminderSheetProps = {
  visible: boolean;
  /** `offer` is board 156 (after health data is allowed), `needsData` board 157 (the switch of
   * board 58 without health data). */
  variant: 'offer' | 'needsData';
  /** "Evet, hatırlat" / "Sağlık verisini bağla". */
  onAccept: () => void;
  /** "Şimdi değil" / "Vazgeç", and every other way of closing the sheet. */
  onClose: () => void;
};

/** Boards 156 HareketTeklif and 157 HareketAdim (D146): the same sheet with two texts. */
export function MoveReminderSheet({ visible, variant, onAccept, onClose }: MoveReminderSheetProps) {
  const { t } = useTranslation('reminders');
  const texts = variant === 'offer'
    ? { accept: t('moveSheet.offer.yes'), close: t('moveSheet.offer.no') }
    : { accept: t('moveSheet.needsData.connect'), close: t('moveSheet.needsData.cancel') };
  return (
    <Sheet visible={visible} onClose={onClose}>
      <View style={styles.badge}>
        <Icon name="walk" color={colors.accentInkOnSelected} size={size.icon + 4} />
      </View>
      <View style={styles.text}>
        <Text style={styles.title} accessibilityRole="header">{t(`moveSheet.${variant}.title`)}</Text>
        <Text style={styles.message}>{t(`moveSheet.${variant}.message`)}</Text>
      </View>
      <View style={styles.privacy}>
        <Icon name="shield" color={colors.textMuted} size={16} />
        <Text style={styles.privacyText}>{t('moveSheet.privacy')}</Text>
      </View>
      <View style={styles.actions}>
        <Button label={texts.accept} onPress={onAccept} />
        <Button label={texts.close} variant="text" onPress={onClose} />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  badge: { width: BADGE, height: BADGE, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: colors.selected },
  text: { gap: space.sm },
  title: { ...typography.cardTitle, color: colors.text },
  message: { ...typography.bodySmall, color: colors.textMuted },
  privacy: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.lg, paddingHorizontal: space.xl, borderRadius: radius.control, backgroundColor: colors.canvas },
  privacyText: { ...typography.note, flexShrink: 1, color: colors.textSoft },
  actions: { gap: space.md },
});
