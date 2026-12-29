import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { Notice } from '@/components/Notice';
import { Pop, useProgress } from '@/components/Onboarding';
import { Screen } from '@/components/Screen';
import type { ApiErrorCode } from '@/lib/api';
import { dropListPhoto, pendingListPhoto, readKeptPhoto } from '@/lib/list';
import { cardShadow, colors, fontFamily, radius, size, space, typography } from '@/theme/tokens';

/** As board 153: the percentage counts to 100 in 5 s; the five lines tick at these times (ms). */
const DURATION = 5000;
const LINES = [
  { key: 'slots', at: 600 },
  { key: 'options', at: 1600 },
  { key: 'match', at: 2600 },
  { key: 'days', at: 3600 },
  { key: 'notes', at: 4600 },
] as const;
const INSET = 120;
const BAR = 8;

type Failure = 'unreadable' | 'daily_limit' | 'other';
const failureOf = (code: ApiErrorCode): Failure => (code === 'unreadable' || code === 'daily_limit' ? code : 'other');

/**
 * Board 171 ListeOkunuyor, right after the account exists (D154 (2)) or after "Yeni liste yükle":
 * the kept photo goes to list-read; the check (board 172) opens once the list is read and the
 * percentage has reached 100. The photo is dropped once it has been read.
 */
export default function ListReadingScreen() {
  const { t } = useTranslation('list');
  const done = useProgress(DURATION, 0, Easing.linear, false);
  const [percent, setPercent] = useState(0);
  const [read, setRead] = useState(false);
  const [failure, setFailure] = useState<Failure | null>(null);
  /** The daily cap the server named (dailyCaps.list), for board 90's sentence. */
  const [limit, setLimit] = useState(0);
  const started = useRef(false);

  const start = async () => {
    setFailure(null);
    const uri = await pendingListPhoto();
    if (!uri) return router.replace('/');
    const result = await readKeptPhoto(uri).catch(() => null);
    if (result?.ok) {
      await dropListPhoto();
      setRead(true);
    } else {
      if (result && typeof result.error.data.limit === 'number') setLimit(result.error.data.limit);
      setFailure(result ? failureOf(result.error.code) : 'other');
    }
  };

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void start();
  });
  useEffect(() => {
    const id = done.addListener(({ value }) => setPercent(Math.floor(value * 100)));
    return () => done.removeListener(id);
  }, [done]);
  useEffect(() => {
    if (percent >= 100 && read) router.replace('/list/check');
  }, [percent, read]);

  const later = async () => {
    await dropListPhoto();
    router.replace('/');
  };

  if (failure) {
    const key = failure === 'unreadable' ? 'unreadable' : failure === 'daily_limit' ? 'limit' : 'failed';
    return (
      <Notice icon={failure === 'unreadable' ? 'cameraAlert' : 'alert'} title={t(`reading.${key}Title`)} text={t(`reading.${key}Text`, { count: limit })}>
        {failure === 'unreadable' ? (
          <Button label={t('reading.retake')} onPress={() => router.replace('/list/camera')} />
        ) : failure === 'other' ? (
          <Button label={t('reading.retry')} onPress={() => void start()} />
        ) : null}
        <Button variant="text" label={t('reading.later')} onPress={() => void later()} />
      </Notice>
    );
  }

  return (
    <Screen>
      <View style={styles.page}>
        <View style={styles.top} accessible accessibilityRole="progressbar" accessibilityLabel={t('reading.title')} accessibilityValue={{ min: 0, max: 100, now: percent }}>
          <Text style={styles.percent}>{t('reading.percent', { n: percent })}</Text>
          <Text style={styles.title} accessibilityRole="header">
            {t('reading.title')}
          </Text>
          <View style={styles.track}>
            <Animated.View style={[styles.fill, { width: done.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]} />
          </View>
          <Text style={styles.text}>{t('reading.note')}</Text>
        </View>
        <View style={styles.card}>
          <Text style={styles.cardTitle}>{t('reading.from')}</Text>
          {LINES.map(({ key, at }) => {
            const ticked = percent * (DURATION / 100) >= at;
            return (
              <View key={key} style={styles.line} accessibilityState={{ checked: ticked }}>
                <View style={styles.ring}>
                  <Pop delay={at} style={styles.tick}>
                    <Icon name="check" color={colors.onAccent} size={14} strokeWidth={3} />
                  </Pop>
                </View>
                <Text style={[styles.lineText, !ticked && styles.lineDim]}>{t(`reading.${key}`)}</Text>
              </View>
            );
          })}
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, justifyContent: 'space-between' },
  top: { alignItems: 'center', gap: 18, marginTop: INSET },
  percent: { fontFamily: fontFamily[700], fontSize: 64, lineHeight: 64, letterSpacing: -2.56, fontVariant: ['tabular-nums'], color: colors.text },
  title: { fontFamily: fontFamily[700], fontSize: 24, lineHeight: 30, letterSpacing: -0.48, textAlign: 'center', color: colors.text },
  track: { alignSelf: 'stretch', height: BAR, borderRadius: radius.pill, backgroundColor: colors.line, overflow: 'hidden' },
  fill: { height: BAR, borderRadius: radius.pill, backgroundColor: colors.accent },
  text: { ...typography.bodySmall, color: colors.textMuted },
  card: { gap: space.xl, padding: space.x3, marginBottom: INSET, borderRadius: radius.card, backgroundColor: colors.card, ...cardShadow },
  cardTitle: { ...typography.button, fontSize: 15, color: colors.text },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  ring: { width: size.radio, height: size.radio, borderWidth: size.borderSelected, borderColor: colors.lineStrong, borderRadius: radius.pill },
  tick: { position: 'absolute', top: -size.borderSelected, left: -size.borderSelected, width: size.radio, height: size.radio, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: colors.accent },
  lineText: { ...typography.body, lineHeight: 21, color: colors.text },
  lineDim: { opacity: 0.4 },
});
