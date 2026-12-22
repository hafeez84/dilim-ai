// Board 22 Tarama2: the camera, with the system permission of board 75 on the first visit. The
// photo goes through preparePhoto (1,568 pixels, JPEG) and the analysis screen sends it. In the
// label mode (`?mode=label`, "Etiket"; also where an unknown barcode leads, `&unknown=1`) the photo
// is of a nutrition label: meal-advice reads it (kind `label`) and board 46 shows the product, with
// manual entry as the way out (FR-070). The label mode has no board of its own.
import { CameraView, useCameraPermissions } from 'expo-camera';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState, Image, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { Button } from '@/components/Button';
import { Notice } from '@/components/Notice';
import { RoundButton } from '@/components/RoundButton';
import { ScanModes } from '@/components/ScanModes';
import { useToday } from '@/lib/day';
import { errorShown, readLabel, showProduct } from '@/lib/foods';
import { formatNumber } from '@/lib/format';
import { menuPhoto } from '@/lib/menuWeek';
import { useLang } from '@/lib/onboardingStore';
import { slotName } from '@/lib/ramadan';
import { scanSlot } from '@/lib/scanView';
import { devNow, preparePhoto, startScan } from '@/lib/scanFlow';
import { colors, fontFamily, radius, size, space, typography } from '@/theme/tokens';

// Board 22: a 350 × 500 frame, a 76-point shutter with a 58-point centre.
const FRAME_HEIGHT = 500;
const SHUTTER = 76;
const SHUTTER_CORE = 58;
const SHUTTER_BORDER = 3;
const title = { fontFamily: fontFamily[600], fontSize: 16, lineHeight: 19.2 };
/** The frame's corners, drawn in a 348 × 498 box inside its border. */
const CORNERS = 'M28 60V40a12 12 0 0 1 12-12h20M288 28h20a12 12 0 0 1 12 12v20M320 438v20a12 12 0 0 1-12 12h-20M60 470H40a12 12 0 0 1-12-12v-20';

/** Development builds only (D30): the simulator has no camera, so sample photos take the same
 * path, one per stub case of meal-advice (D29). Production bundles contain neither the files nor
 * the control: `__DEV__` is false there and the bundler drops what it guards. */
const samples = __DEV__
  ? {
      reference: require('../../assets/dev/reference.jpg'),
      dark: require('../../assets/dev/dark.jpg'),
      question: require('../../assets/dev/question.jpg'),
    }
  : null;
/** The label route's stub cases (meal-advice kind `label`). */
const LABEL_CASES = ['label', 'no_label'] as const;
const devStyles = __DEV__
  ? StyleSheet.create({
      row: { position: 'absolute', top: space.xxl, left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', gap: space.md },
      sample: { paddingVertical: space.xs, paddingHorizontal: space.ml, borderRadius: radius.pill, backgroundColor: colors.dialog },
      text: { ...typography.label, color: colors.carbs },
    })
  : null;

export default function ScanScreen() {
  const { t } = useTranslation('scan');
  const lang = useLang();
  const insets = useSafeAreaInsets();
  const today = useToday(devNow());
  const params = useLocalSearchParams<{ preset?: string; menuMealId?: string; slot?: string; mode?: string; unknown?: string }>();
  const label = params.mode === 'label';
  const preset = __DEV__ ? params.preset : undefined; // ?preset=board, ?preset=denied
  // From a menu meal (board 33): the photo is for that meal and its slot.
  const menu = menuPhoto(params);
  const [permission, requestPermission, getPermission] = useCameraPermissions();
  const camera = useRef<CameraView>(null);
  const [ready, setReady] = useState(false);
  // Set by the first grant: the tips open once the preview runs (see onCameraReady).
  const tipsPending = useRef(false);
  const [busy, setBusy] = useState(false);

  // Android does not restart the app when the permission changes in Settings: read it again on return.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void getPermission();
    });
    return () => sub.remove();
  }, [getPermission]);

  // The first visit asks (board 75); a first "İzin Ver" shows the tips (board 75 links to 40). The
  // tips open from onCameraReady, not here: a screen pushed in the same moment the grant mounts
  // CameraView covers it before its surface is bound, and the preview stays black (D106).
  useEffect(() => {
    if (preset || permission?.status !== 'undetermined' || !permission.canAskAgain) return;
    void requestPermission().then((answer) => {
      if (answer.granted) tipsPending.current = true;
    });
  }, [preset, permission, requestPermission]);

  const send = async (uri: string, width: number, height: number, stubCase?: string) => {
    setBusy(true);
    try {
      const photo = await preparePhoto(uri, width, height);
      if (label) await readAndShow(photo, stubCase);
      else {
        startScan(photo, stubCase, menu);
        router.push('/scan/analysing');
      }
    } catch (error) {
      console.warn('photo not prepared', error);
    } finally {
      setBusy(false);
    }
  };

  /** The label's values on board 46; a photo that cannot be read gets board 41, like a plate. */
  const readAndShow = async (photo: string, stubCase?: string) => {
    const result = await readLabel(photo, stubCase);
    if (result.ok) {
      showProduct(result.data);
      router.push('/scan/product');
    } else if (!errorShown(result.error, true)) {
      router.push({ pathname: '/scan/failed', params: { code: 'ai_unavailable' } });
    }
  };

  const onCameraReady = () => {
    setReady(true);
    if (tipsPending.current) {
      tipsPending.current = false;
      router.push('/scan/tips');
    }
  };

  const take = async () => {
    if (!camera.current || !ready || busy) return;
    try {
      const photo = await camera.current.takePictureAsync({ quality: 1 });
      await send(photo.uri, photo.width, photo.height);
    } catch (error) {
      console.warn('no photo taken', error);
    }
  };

  const close = { label: t('close'), onPress: () => (router.canGoBack() ? router.back() : router.replace('/')) };

  // Refused: the system asks only once, so the way forward is the phone's settings or typing the
  // meal (FR-028).
  if (preset === 'denied' || (!preset && permission?.status === 'denied')) {
    return (
      <Notice close={close} icon="camera" title={t('camera.deniedTitle')} text={t('camera.deniedText')}>
        <Button label={t('camera.openSettings')} onPress={() => void Linking.openSettings()} />
        <Button variant="secondary" label={t('typeMeal')} onPress={() => router.replace('/food/search')} />
      </Notice>
    );
  }

  // The menu meal's slot, else the slot the server will choose (D1); the budget is Today's next meal's.
  const { slot, budget } = scanSlot(menu?.slot ?? undefined, today ?? undefined);
  return (
    <View style={[styles.screen, { paddingTop: insets.top + size.screenTop, paddingBottom: Math.max(insets.bottom, size.screenBottom) }]}>
      <View style={styles.header}>
        <RoundButton icon="close" {...close} />
        <View style={styles.heading}>
          <Text style={styles.title} accessibilityRole="header">
            {slotName(t, `slots.${slot}`, slot)}
          </Text>
          {budget !== undefined && <Text style={styles.subtitle}>{t('camera.budget', { kcal: formatNumber(budget, lang) })}</Text>}
        </View>
        <RoundButton label={t('camera.tips')} text="?" onPress={() => router.push('/scan/tips')} />
      </View>

      <View style={styles.frame} accessibilityLabel={t('camera.frame')}>
        {!preset && permission?.granted && (
          <CameraView ref={camera} style={StyleSheet.absoluteFill} facing="back" onCameraReady={onCameraReady} />
        )}
        <Svg width={348} height={498} viewBox="0 0 348 498" fill="none" style={StyleSheet.absoluteFill} accessible={false}>
          <Path d={CORNERS} stroke={colors.accent} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
        <View style={styles.hintRow} pointerEvents="none">
          <Text style={styles.hint}>{t(label ? (params.unknown ? 'label.unknown' : 'label.hint') : 'camera.hint')}</Text>
        </View>
        {samples && devStyles && !preset && (
          <View style={devStyles.row}>
            {/* In the label mode the photo is any sample and the stub case names the answer. */}
            {(label ? LABEL_CASES : (Object.keys(samples) as (keyof typeof samples)[])).map((name) => (
              <Pressable
                key={name}
                disabled={busy}
                accessibilityRole="button"
                onPress={() => {
                  const { uri, width, height } = Image.resolveAssetSource(name in samples ? samples[name as keyof typeof samples] : samples.reference) ?? {};
                  if (uri && width && height) void send(uri, width, height, name);
                }}
                style={devStyles.sample}
              >
                <Text style={devStyles.text}>{name}</Text>
              </Pressable>
            ))}
          </View>
        )}
      </View>

      <ScanModes
        mode={label ? 'label' : 'plate'}
        labels={{ plate: t('camera.plate'), barcode: t('camera.barcode'), label: t('camera.label') }}
        onChange={(mode) =>
          router.replace(mode === 'barcode' ? '/scan/barcode' : { pathname: '/scan', params: mode === 'label' ? { mode: 'label' } : {} })
        }
      />

      <View style={styles.shutterArea}>
        <Pressable
          onPress={() => void take()}
          disabled={busy}
          accessibilityRole="button"
          accessibilityLabel={t('camera.shutter')}
          accessibilityState={{ busy }}
          style={({ pressed }) => [styles.shutter, pressed && styles.pressed]}
        >
          <View style={styles.shutterCore} />
        </Pressable>
        {/* Beside the shutter, so the frame keeps its height. */}
        {label && (
          <View style={styles.manual}>
            <Button variant="text" label={t('label.manual')} onPress={() => router.replace('/food/manual')} />
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, gap: space.lg, paddingHorizontal: size.screenSide, backgroundColor: colors.canvas },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: size.touch },
  heading: { flexShrink: 1, alignItems: 'center', gap: space.xxs },
  title: { ...title, color: colors.text },
  subtitle: { ...typography.caption, color: colors.textMuted },
  frame: {
    height: FRAME_HEIGHT,
    flexShrink: 1,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.sheet,
    backgroundColor: colors.card,
  },
  hintRow: { position: 'absolute', left: 0, right: 0, bottom: space.xxl, alignItems: 'center' },
  hint: {
    ...typography.caption,
    lineHeight: 16.8,
    paddingVertical: space.sm,
    paddingHorizontal: space.xl,
    overflow: 'hidden',
    borderRadius: radius.pill,
    backgroundColor: colors.canvas,
    color: colors.textMuted,
  },
  shutterArea: { flexGrow: 1, alignItems: 'center', justifyContent: 'center' },
  manual: { position: 'absolute', top: 0, bottom: 0, right: 0, justifyContent: 'center' },
  shutter: {
    width: SHUTTER,
    height: SHUTTER,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: SHUTTER_BORDER,
    borderColor: colors.accent,
    borderRadius: radius.pill,
  },
  shutterCore: { width: SHUTTER_CORE, height: SHUTTER_CORE, borderRadius: radius.pill, backgroundColor: colors.accent },
  pressed: { opacity: 0.8 },
});
