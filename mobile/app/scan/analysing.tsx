// Board 23 TaramaAnaliz: the photo is sent while this shows. The server does not report its
// progress, so the bar and the steps follow the time a plate usually takes and wait at 90 % for
// the answer; the answer replaces this screen (scanFlow.ts `go`).
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/Icon';
import { RoundButton } from '@/components/RoundButton';
import { useToday } from '@/lib/day';
import { slotName } from '@/lib/ramadan';
import { analyse, currentScan, devNow, go, presetScan } from '@/lib/scanFlow';
import { colors, fontFamily, radius, size, space, typography } from '@/theme/tokens';

/** About how long a plate takes; the bar stops at 90 % until the answer arrives. */
const EXPECTED_MS = 8000;
const TICK_MS = 200;
const WAIT_AT = 90;
/** Board 23: 56 %, with the first step done and the second running. */
const BOARD_PERCENT = 56;
const BOARD_COUNT = 4;
const BAR = 8;
const LINE = 3;
const INDICATOR = 22;
const header = { fontFamily: fontFamily[600], fontSize: 16, lineHeight: 19.2 };
const heading = typography.cardTitle; // 22/1.2/700
const step = { fontSize: 15, lineHeight: 21 };
const footnote = { ...typography.note, lineHeight: 19.5 };
/** Development only: the board's photo for `?preset=board` (production bundles drop it, D30). */
const boardPhoto: ImageSourcePropType | null = __DEV__ ? require('../../assets/dev/reference.jpg') : null;

export default function AnalysingScreen() {
  const { t } = useTranslation('scan');
  const insets = useSafeAreaInsets();
  const today = useToday(devNow());
  const params = useLocalSearchParams<{ preset?: string }>();
  const preset = __DEV__ && params.preset === 'board';
  if (preset) presetScan();
  const [percent, setPercent] = useState(preset ? BOARD_PERCENT : 0);
  const started = useRef(false);

  useEffect(() => {
    if (preset || started.current) return;
    started.current = true;
    let shown = true;
    const start = Date.now();
    const timer = setInterval(() => setPercent(Math.min(WAIT_AT, Math.round(((Date.now() - start) / EXPECTED_MS) * 100))), TICK_MS);
    void analyse().then((next) => {
      clearInterval(timer);
      if (shown) go(next); // "Vazgeç" left the screen: the answer is not shown
    });
    return () => {
      shown = false;
      clearInterval(timer);
    };
  }, [preset]);

  const image = currentScan()?.image;
  const source = preset ? boardPhoto : image ? { uri: `data:image/jpeg;base64,${image}` } : null;
  const running = percent < 33 ? 0 : percent < 66 ? 1 : 2;
  const steps = [
    running > 0 ? (preset ? t('analysing.recognisedCount', { foods: BOARD_COUNT }) : t('analysing.recognised')) : t('analysing.recognising'),
    t('analysing.portions'),
    t('analysing.advice'),
  ];

  return (
    <View style={[styles.screen, { paddingTop: insets.top + size.screenTop, paddingBottom: Math.max(insets.bottom, size.screenBottom) }]}>
      <View style={styles.top}>
        <View style={styles.header}>
          <RoundButton icon="close" label={t('analysing.cancel')} onPress={() => router.back()} />
          <Text style={styles.headerTitle}>{slotName(t, `slots.${today?.next?.slot ?? 'snack'}`, today?.next?.slot ?? 'snack')}</Text>
          <View style={styles.headerEnd} />
        </View>

        <View style={styles.photo} accessible accessibilityRole="image" accessibilityLabel={t('analysing.photo')}>
          {source && <Image source={source} style={styles.image} resizeMode="cover" accessible={false} />}
          <View style={[styles.scanned, { height: `${percent}%` }]} />
          <View style={[styles.line, { top: `${percent}%` }]} />
        </View>

        <View style={styles.progress} accessible accessibilityLabel={t('analysing.progress', { percent })}>
          <View style={styles.titleRow}>
            <Text style={styles.heading} accessibilityRole="header">
              {t('analysing.title')}
            </Text>
            <Text style={[styles.heading, styles.accent]}>{t('analysing.percent', { percent })}</Text>
          </View>
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${percent}%` }]} />
          </View>
        </View>

        <View style={styles.steps}>
          {steps.map((text, i) => (
            <View key={i} style={styles.step}>
              {i < running ? (
                <View style={[styles.indicator, styles.done]}>
                  <Icon name="check" color={colors.onAccent} size={14} strokeWidth={3} />
                </View>
              ) : (
                <View style={[styles.indicator, i === running ? styles.running : styles.waiting]} />
              )}
              <Text style={[styles.stepText, i === running && styles.stepRunning, i > running && styles.stepWaiting]}>{text}</Text>
            </View>
          ))}
        </View>
      </View>
      <Text style={styles.footnote}>{t('analysing.wait')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, justifyContent: 'space-between', gap: space.xxl, paddingHorizontal: size.screenSide, backgroundColor: colors.canvas },
  top: { flexShrink: 1, gap: space.xxl },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: size.touch },
  headerTitle: { ...header, color: colors.text },
  headerEnd: { width: size.touch },
  photo: { width: '100%', aspectRatio: 1, flexShrink: 1, overflow: 'hidden', borderRadius: radius.sheet, backgroundColor: colors.card },
  // A bundled image brings its own size, which would win over the fill's offsets.
  image: { ...StyleSheet.absoluteFill, width: '100%', height: '100%' },
  scanned: { position: 'absolute', left: 0, right: 0, top: 0, backgroundColor: 'rgba(163, 230, 53, 0.12)' },
  line: { position: 'absolute', left: 0, right: 0, height: LINE, backgroundColor: colors.accent },
  progress: { gap: space.lg },
  titleRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: space.md },
  heading: { ...heading, flexShrink: 1, color: colors.text },
  accent: { color: colors.accent },
  track: { height: BAR, borderRadius: radius.pill, backgroundColor: colors.line },
  fill: { height: BAR, borderRadius: radius.pill, backgroundColor: colors.accent },
  steps: { gap: space.xl },
  step: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  indicator: { width: INDICATOR, height: INDICATOR, borderRadius: radius.pill },
  done: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accent },
  running: { borderWidth: 2, borderColor: colors.accent },
  waiting: { borderWidth: size.borderSelected, borderColor: colors.lineStrong },
  stepText: { ...step, flexShrink: 1, fontFamily: fontFamily[500], color: colors.text },
  stepRunning: { fontFamily: fontFamily[600] },
  stepWaiting: { color: colors.textMuted },
  footnote: { ...footnote, textAlign: 'center', color: colors.textMuted },
});
