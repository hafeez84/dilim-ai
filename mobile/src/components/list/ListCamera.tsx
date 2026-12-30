import { CameraView, useCameraPermissions } from 'expo-camera';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState, Image, Linking, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { Button } from '@/components/Button';
import { Icon, type IconName } from '@/components/Icon';
import { Pressable } from '@/components/Motion';
import { Notice } from '@/components/Notice';
import { keepListPhoto, pickListPhoto } from '@/lib/list';
import { colors, fontFamily, radius, size, space, typography } from '@/theme/tokens';

// Board 170: a 350 × 560 frame with the accent corners around the page, a 76-point shutter.
const FRAME_HEIGHT = 560;
const SHUTTER = 76;
const SHUTTER_CORE = 58;
const SIDE_BUTTON = 48;
const CORNERS = 'M46 82V64a10 10 0 0 1 10-10h22M272 54h22a10 10 0 0 1 10 10v18M304 432v18a10 10 0 0 1-10 10h-22M78 460H56a10 10 0 0 1-10-10v-18';

/** Development builds only (D30): the emulator's camera shows no list, so a sample photo takes the
 * same path; the stub reads Selin's list whatever the photo shows (listRoute.ts). */
const sample = __DEV__ ? require('../../../assets/dev/reference.jpg') : null;

/** Board 170 ListeKamera: the list's photo, kept on the phone (list.ts), then `onKept`. */
export function ListCamera({ onClose, onKept }: { onClose: () => void; onKept: () => void }) {
  const { t } = useTranslation('list');
  const insets = useSafeAreaInsets();
  const [permission, requestPermission, getPermission] = useCameraPermissions();
  const camera = useRef<CameraView>(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void getPermission();
    });
    return () => sub.remove();
  }, [getPermission]);
  useEffect(() => {
    if (permission?.status === 'undetermined' && permission.canAskAgain) void requestPermission();
  }, [permission, requestPermission]);

  const keep = async (uri: string, width: number, height: number) => {
    setBusy(true);
    try {
      await keepListPhoto(uri, width, height);
      onKept();
    } catch (error) {
      console.warn('list photo not kept', error);
    } finally {
      setBusy(false);
    }
  };
  const gallery = async () => {
    if (busy) return;
    setBusy(true);
    try {
      if (await pickListPhoto()) onKept();
    } catch (error) {
      console.warn('list photo not picked', error);
    } finally {
      setBusy(false);
    }
  };
  const take = async () => {
    if (!camera.current || !ready || busy) return;
    try {
      const photo = await camera.current.takePictureAsync({ quality: 1 });
      await keep(photo.uri, photo.width, photo.height);
    } catch (error) {
      console.warn('no photo taken', error);
    }
  };

  if (permission?.status === 'denied') {
    return (
      <Notice close={{ label: t('camera.close'), onPress: onClose }} icon="camera" title={t('camera.deniedTitle')} text={t('camera.deniedText')}>
        <Button label={t('camera.openSettings')} onPress={() => void Linking.openSettings()} />
      </Notice>
    );
  }

  const round = (icon: IconName, label: string, onPress: () => void, style: ViewStyle = styles.round) => (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={style}>
      <Icon name={icon} color={colors.onCamera} size={size.icon} />
    </Pressable>
  );
  return (
    <View style={[styles.screen, { paddingTop: insets.top + size.screenTop, paddingBottom: Math.max(insets.bottom, size.screenBottom) }]}>
      <View style={styles.header}>
        {round('close', t('camera.close'), onClose)}
        <View style={styles.heading}>
          <Text style={styles.title} accessibilityRole="header">
            {t('camera.title')}
          </Text>
          <Text style={styles.subtitle}>{t('camera.subtitle')}</Text>
        </View>
        <View style={styles.spacer} />
      </View>

      <View style={styles.frame} accessibilityLabel={t('camera.frame')}>
        {permission?.granted && <CameraView ref={camera} style={StyleSheet.absoluteFill} facing="back" onCameraReady={() => setReady(true)} />}
        <Svg width={350} height={514} viewBox="0 0 350 514" fill="none" style={StyleSheet.absoluteFill} accessible={false}>
          <Path d={CORNERS} stroke={colors.accent} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
        <View style={styles.hintRow} pointerEvents="none">
          <Text style={styles.hint}>{t('camera.hint')}</Text>
        </View>
        {sample && (
          <Pressable
            disabled={busy}
            accessibilityRole="button"
            onPress={() => {
              const { uri, width, height } = Image.resolveAssetSource(sample) ?? {};
              if (uri && width && height) void keep(uri, width, height);
            }}
            style={styles.sample}
          >
            <Text style={styles.sampleText}>sample</Text>
          </Pressable>
        )}
      </View>

      <View style={styles.bottom}>
        {round('image', t('photo.gallery'), () => void gallery(), styles.side)}
        <Pressable onPress={() => void take()} disabled={busy} accessibilityRole="button" accessibilityLabel={t('camera.shutter')} accessibilityState={{ busy }} style={styles.shutter}>
          <View style={styles.shutterCore} />
        </Pressable>
        <View style={styles.spacer} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, gap: space.lg, paddingHorizontal: size.screenSide, backgroundColor: colors.cameraView },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: size.touch },
  heading: { flexShrink: 1, alignItems: 'center', gap: space.xxs },
  title: { fontFamily: fontFamily[600], fontSize: 16, lineHeight: 19.2, color: colors.onCamera },
  subtitle: { ...typography.caption, color: colors.disabledText },
  round: { width: size.touch, height: size.touch, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, borderWidth: 1, borderColor: colors.textSoft },
  frame: { height: FRAME_HEIGHT, flexShrink: 1, overflow: 'hidden', borderWidth: 1, borderColor: colors.textSoft, borderRadius: radius.sheet },
  hintRow: { position: 'absolute', left: 0, right: 0, bottom: space.xxl, alignItems: 'center' },
  hint: {
    ...typography.caption,
    paddingVertical: space.sm,
    paddingHorizontal: space.xl,
    overflow: 'hidden',
    borderRadius: radius.pill,
    backgroundColor: colors.cameraView,
    color: colors.onCamera,
  },
  sample: { position: 'absolute', top: space.xxl, alignSelf: 'center', paddingVertical: space.xs, paddingHorizontal: space.ml, borderRadius: radius.pill, backgroundColor: colors.dialog },
  sampleText: { ...typography.label, color: colors.text },
  bottom: { flexGrow: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  side: { width: SIDE_BUTTON, height: SIDE_BUTTON, alignItems: 'center', justifyContent: 'center', borderRadius: radius.controlSmall, borderWidth: 1, borderColor: colors.textSoft },
  spacer: { width: SIDE_BUTTON },
  shutter: { width: SHUTTER, height: SHUTTER, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: colors.accent, borderRadius: radius.pill },
  shutterCore: { width: SHUTTER_CORE, height: SHUTTER_CORE, borderRadius: radius.pill, backgroundColor: colors.accent },
});
