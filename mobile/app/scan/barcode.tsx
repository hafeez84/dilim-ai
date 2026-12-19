// Board 45 Barkod: the camera reads a product's barcode (EAN and UPC) and board 46 shows the
// product. A code nobody knows (`not_found`) leads to the label mode of the plate camera, which also
// offers manual entry (FR-070); "Barkod yok mu? Yemeği ara" opens the food search.
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { router, useIsFocused, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { Notice } from '@/components/Notice';
import { RoundButton } from '@/components/RoundButton';
import { ScanModes } from '@/components/ScanModes';
import { errorShown, scanBarcode, showProduct } from '@/lib/foods';
import { useLang } from '@/lib/onboardingStore';
import { colors, fontFamily, radius, size, space, typography } from '@/theme/tokens';

// Board 45: a 500-point frame with a lime box of 274 × 198 (3-point border, 20 radius).
const FRAME_HEIGHT = 500;
const BOX = { width: 274, height: 198, border: 3, radius: 20 };
const title = { fontFamily: fontFamily[600], fontSize: 16, lineHeight: 19.2 };
const link = { fontFamily: fontFamily[500], fontSize: 15, lineHeight: 19.5 };

/** Development only (D59): the simulator has no camera, so the stub's codes take the same path:
 * a known product (Ayran) and a code nobody knows. */
const SAMPLE_CODES = __DEV__ ? { known: '8690000000012', unknown: '8690000000029' } : null;
const devStyles = __DEV__
  ? StyleSheet.create({
      row: { position: 'absolute', top: space.xxl, left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', gap: space.md },
      sample: { paddingVertical: space.xs, paddingHorizontal: space.ml, borderRadius: radius.pill, backgroundColor: colors.dialog },
      text: { ...typography.label, color: colors.carbs },
    })
  : null;

export default function BarcodeScreen() {
  const { t } = useTranslation('scan');
  const lang = useLang();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ preset?: string }>();
  const preset = __DEV__ ? params.preset : undefined; // ?preset=board, ?preset=denied
  const [permission, requestPermission] = useCameraPermissions();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  // The camera reports a code many times a second: one lookup at a time, again after coming back.
  const reading = useRef(false);
  const focused = useIsFocused();
  useEffect(() => {
    if (focused) reading.current = false;
  }, [focused]);

  useEffect(() => {
    if (preset || permission?.status !== 'undetermined' || !permission.canAskAgain) return;
    void requestPermission();
  }, [preset, permission, requestPermission]);

  const read = async (code: string) => {
    if (reading.current) return;
    reading.current = true;
    setBusy(true);
    setFailed(false);
    const result = await scanBarcode(code, lang);
    setBusy(false);
    if (result.ok) {
      showProduct(result.data);
      router.push('/scan/product');
      return;
    }
    if (result.error.code === 'not_found') {
      router.replace({ pathname: '/scan', params: { mode: 'label', unknown: '1' } });
      return;
    }
    if (!errorShown(result.error, false)) setFailed(true);
    reading.current = false;
  };

  const close = { label: t('close'), onPress: () => router.back() };
  const search = () => router.replace('/food/search');

  if (preset === 'denied' || (!preset && permission?.status === 'denied')) {
    return (
      <Notice close={close} icon="camera" title={t('camera.deniedTitle')} text={t('camera.deniedText')}>
        <Button label={t('camera.openSettings')} onPress={() => void Linking.openSettings()} />
        <Button variant="secondary" label={t('typeMeal')} onPress={search} />
      </Notice>
    );
  }

  return (
    <View style={[styles.screen, { paddingTop: insets.top + size.screenTop, paddingBottom: Math.max(insets.bottom, size.screenBottom) }]}>
      <View style={styles.header}>
        <RoundButton icon="close" {...close} />
        <Text style={styles.title} accessibilityRole="header">
          {t('barcode.title')}
        </Text>
        <View style={styles.spacer} />
      </View>

      <View style={styles.frame} accessibilityLabel={t('camera.frame')}>
        {!preset && permission?.granted && (
          <CameraView
            style={StyleSheet.absoluteFill}
            facing="back"
            barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e'] }}
            onBarcodeScanned={busy ? undefined : ({ data }: BarcodeScanningResult) => void read(data)}
          />
        )}
        <View style={styles.box} pointerEvents="none">
          {busy && <ActivityIndicator color={colors.accent} accessibilityLabel={t('barcode.reading')} />}
        </View>
        <Text style={styles.hint} pointerEvents="none">
          {t(failed ? 'barcode.failed' : 'barcode.hint')}
        </Text>
        {SAMPLE_CODES && devStyles && !preset && (
          <View style={devStyles.row}>
            {(Object.keys(SAMPLE_CODES) as (keyof typeof SAMPLE_CODES)[]).map((name) => (
              <Pressable
                key={name}
                disabled={busy}
                onPress={() => void read(SAMPLE_CODES[name])}
                accessibilityRole="button"
                style={devStyles.sample}
              >
                <Text style={devStyles.text}>{name}</Text>
              </Pressable>
            ))}
          </View>
        )}
      </View>

      <ScanModes
        mode="barcode"
        labels={{ plate: t('camera.plate'), barcode: t('camera.barcode'), label: t('camera.label') }}
        onChange={(mode) => router.replace({ pathname: '/scan', params: mode === 'label' ? { mode: 'label' } : {} })}
      />

      <View style={styles.linkArea}>
        <Pressable onPress={search} accessibilityRole="button" style={({ pressed }) => [styles.link, pressed && styles.pressed]}>
          <Text style={styles.linkText}>{t('barcode.search')}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, gap: space.lg, paddingHorizontal: size.screenSide, backgroundColor: colors.canvas },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: size.touch },
  title: { ...title, color: colors.text },
  spacer: { width: size.touch },
  frame: {
    height: FRAME_HEIGHT,
    flexShrink: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.sheet,
    backgroundColor: colors.card,
  },
  box: {
    width: BOX.width,
    height: BOX.height,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: BOX.border,
    borderColor: colors.accent,
    borderRadius: BOX.radius,
  },
  hint: {
    ...typography.caption,
    lineHeight: 16.8,
    position: 'absolute',
    bottom: space.xxl,
    paddingVertical: space.sm,
    paddingHorizontal: space.xl,
    overflow: 'hidden',
    borderRadius: radius.pill,
    backgroundColor: colors.canvas,
    color: colors.textMuted,
  },
  linkArea: { flexGrow: 1, alignItems: 'center', justifyContent: 'center' },
  link: { minHeight: size.touch, justifyContent: 'center', paddingHorizontal: space.xxl },
  linkText: { ...link, color: colors.accent },
  pressed: { opacity: 0.8 },
});
