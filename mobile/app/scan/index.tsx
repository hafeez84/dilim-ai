// Board 22 Tarama2: the camera, with the system permission of board 75 on the first visit. The
// photo goes through preparePhoto (1,568 pixels, JPEG) and the analysis screen sends it.
import { CameraView, useCameraPermissions } from 'expo-camera';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { Button } from '@/components/Button';
import { Notice } from '@/components/Notice';
import { RoundButton } from '@/components/RoundButton';
import { useToday } from '@/lib/day';
import { formatNumber } from '@/lib/format';
import { menuPhoto } from '@/lib/menuWeek';
import { useLang } from '@/lib/onboardingStore';
import { devNow, preparePhoto, startScan } from '@/lib/scanFlow';
import { colors, fontFamily, radius, size, space, typography } from '@/theme/tokens';

// Board 22: a 350 × 500 frame, a 76-point shutter with a 58-point centre.
const FRAME_HEIGHT = 500;
const SHUTTER = 76;
const SHUTTER_CORE = 58;
const SHUTTER_BORDER = 3;
const title = { fontFamily: fontFamily[600], fontSize: 16, lineHeight: 19.2 };
const segment = { fontSize: 14, lineHeight: 18.2 };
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
  const params = useLocalSearchParams<{ preset?: string; menuMealId?: string; slot?: string }>();
  const preset = __DEV__ ? params.preset : undefined; // ?preset=board, ?preset=denied
  // From a menu meal (board 33): the photo is for that meal and its slot.
  const menu = menuPhoto(params);
  const [permission, requestPermission] = useCameraPermissions();
  const camera = useRef<CameraView>(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);

  // The first visit asks (board 75); a first "İzin Ver" shows the tips (board 75 links to 40).
  useEffect(() => {
    if (preset || permission?.status !== 'undetermined' || !permission.canAskAgain) return;
    void requestPermission().then((answer) => {
      if (answer.granted) router.push('/scan/tips');
    });
  }, [preset, permission, requestPermission]);

  const send = async (uri: string, width: number, height: number, stubCase?: string) => {
    setBusy(true);
    try {
      startScan(await preparePhoto(uri, width, height), stubCase, menu);
      router.push('/scan/analysing');
    } catch (error) {
      console.warn('photo not prepared', error);
    } finally {
      setBusy(false);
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

  const close = { label: t('close'), onPress: () => router.back() };

  // Refused: the system asks only once, so the way forward is the phone's settings or typing the
  // meal (FR-028).
  if (preset === 'denied' || (!preset && permission?.status === 'denied')) {
    return (
      <Notice close={close} icon="camera" title={t('camera.deniedTitle')} text={t('camera.deniedText')}>
        <Button label={t('camera.openSettings')} onPress={() => void Linking.openSettings()} />
        {/* Wired with the food search (T109, D33). */}
        <Button variant="secondary" label={t('typeMeal')} onPress={() => {}} />
      </Notice>
    );
  }

  // The menu meal's slot, else Today's next meal; the budget is Today's, so only for its own slot.
  const slot = menu?.slot ?? today?.next?.slot ?? 'snack';
  const next = today?.next?.slot === slot ? today.next : undefined;
  return (
    <View style={[styles.screen, { paddingTop: insets.top + size.screenTop, paddingBottom: Math.max(insets.bottom, size.screenBottom) }]}>
      <View style={styles.header}>
        <RoundButton icon="close" {...close} />
        <View style={styles.heading}>
          <Text style={styles.title} accessibilityRole="header">
            {t(`slots.${slot}`)}
          </Text>
          {next && <Text style={styles.subtitle}>{t('camera.budget', { kcal: formatNumber(next.budget, lang) })}</Text>}
        </View>
        <RoundButton label={t('camera.tips')} text="?" onPress={() => router.push('/scan/tips')} />
      </View>

      <View style={styles.frame} accessibilityLabel={t('camera.frame')}>
        {!preset && permission?.granted && (
          <CameraView ref={camera} style={StyleSheet.absoluteFill} facing="back" onCameraReady={() => setReady(true)} />
        )}
        <Svg width={348} height={498} viewBox="0 0 348 498" fill="none" style={StyleSheet.absoluteFill} accessible={false}>
          <Path d={CORNERS} stroke={colors.accent} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
        <View style={styles.hintRow} pointerEvents="none">
          <Text style={styles.hint}>{t('camera.hint')}</Text>
        </View>
        {samples && devStyles && !preset && (
          <View style={devStyles.row}>
            {(Object.keys(samples) as (keyof typeof samples)[]).map((name) => (
              <Pressable
                key={name}
                disabled={busy}
                onPress={() => {
                  const { uri, width, height } = Image.resolveAssetSource(samples[name]) ?? {};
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

      <View style={styles.segments}>
        <View style={[styles.segment, styles.segmentOn]} accessibilityRole="button" accessibilityState={{ selected: true }}>
          <Text style={[styles.segmentText, styles.segmentTextOn]}>{t('camera.plate')}</Text>
        </View>
        {/* Barcode and label modes come with story 6 (T108, D33). */}
        {(['barcode', 'label'] as const).map((mode) => (
          <Pressable key={mode} onPress={() => {}} accessibilityRole="button" style={styles.segment}>
            <Text style={styles.segmentText}>{t(`camera.${mode}`)}</Text>
          </Pressable>
        ))}
      </View>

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
  segments: {
    flexDirection: 'row',
    gap: space.xs,
    padding: space.xs,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
  },
  segment: { flex: 1, height: size.touch, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill },
  segmentOn: { backgroundColor: colors.text },
  segmentText: { ...segment, fontFamily: fontFamily[500], color: colors.text },
  segmentTextOn: { fontFamily: fontFamily[600], color: colors.canvas },
  shutterArea: { flexGrow: 1, alignItems: 'center', justifyContent: 'center' },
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
