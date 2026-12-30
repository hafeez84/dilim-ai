import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Icon, type IconName } from '@/components/Icon';
import { IconButton } from '@/components/list/IconButton';
import { Rise } from '@/components/Onboarding';
import { Screen, ScreenTitle } from '@/components/Screen';
import { nextStep, today } from '@/lib/onboardingFlow';
import { pickListPhoto } from '@/lib/list';
import { hrefOf, useQuestion } from '@/lib/onboardingStore';
import { cardShadow, colors, fontFamily, radius, space, typography } from '@/theme/tokens';

const TIPS: readonly { icon: IconName; key: string }[] = [
  { icon: 'frame', key: 'tipFrame' },
  { icon: 'flat', key: 'tipFlat' },
  { icon: 'light', key: 'tipLight' },
  { icon: 'write', key: 'tipWriting' },
];
const TIP_ICON = 36;

/** Board 169 ListeFoto: how to photograph the list, then the camera (board 170). The photo stays on
 * the phone until the account exists (D154 (2)). "Sonra yüklerim" continues as "Hayır" on board 168. */
export default function ListPhotoScreen() {
  const { t } = useTranslation('list');
  const { answers, back, progress, set } = useQuestion('list-photo');
  const later = () => {
    const patch = { dietitianList: false, goal: undefined };
    set(patch);
    router.push(hrefOf(nextStep('list-ask', { ...answers, ...patch }, today())));
  };
  // As the camera's photo (list-camera.tsx): kept on the phone, then the questions go on.
  const gallery = () =>
    void pickListPhoto()
      .then((kept) => kept && router.push(hrefOf(nextStep('list-photo', answers, today()))))
      .catch((error: unknown) => console.warn('list photo not picked', error));
  return (
    <Screen
      back={back}
      progress={progress}
      footer={
        <View style={styles.footer}>
          <IconButton icon="camera" label={t('photo.take')} onPress={() => router.push('/(onboarding)/list-camera')} />
          <IconButton icon="image" variant="secondary" label={t('photo.gallery')} onPress={gallery} />
          <Text style={styles.fine}>
            {t('photo.use')}{' '}
            <Text style={styles.later} onPress={later} accessibilityRole="link">
              {t('photo.later')}
            </Text>
          </Text>
        </View>
      }
    >
      {/* Board 169: the tips sit under the title, not in the middle of the free height. */}
      <View style={styles.top}>
        <ScreenTitle title={t('photo.title')} subtitle={t('photo.subtitle')} />
        <Rise style={styles.card}>
          <Text style={styles.cardTitle}>{t('photo.tips')}</Text>
          {TIPS.map((tip) => (
            <View key={tip.key} style={styles.tip}>
              <View style={styles.tipIcon}>
                <Icon name={tip.icon} color={colors.accentInk} size={18} />
              </View>
              <Text style={styles.tipText}>{t(`photo.${tip.key}`)}</Text>
            </View>
          ))}
        </Rise>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { gap: space.x4 },
  footer: { gap: space.ml },
  card: { gap: space.lg, padding: space.xxl, borderRadius: radius.panel, backgroundColor: colors.card, ...cardShadow },
  cardTitle: { ...typography.itemTitle, fontSize: 15, color: colors.text },
  tip: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  tipIcon: { width: TIP_ICON, height: TIP_ICON, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: colors.canvas },
  tipText: { ...typography.body, flexShrink: 1, color: colors.text },
  fine: { ...typography.fine, textAlign: 'center', color: colors.textMuted },
  later: { fontFamily: fontFamily[700], color: colors.text },
});
