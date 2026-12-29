// Board 51 Sesli: say what you ate. The phone's own recogniser writes the transcript as the user
// speaks, on the device and in the app's language (D58); "Bitir ve ekle" sends only the
// transcript to meal-advice (kind `text`) and the items are logged at once, eaten in full (D60).
// Where on-device recognition is not available, or the microphone is refused, the sentence is
// typed instead. An answer that is an error keeps the sentence here, with the way to add by hand.
// Development only: `?preset=sample` starts with board 51's sentence without the recogniser,
// `?stub=<case>` names the model stub's reply (D29).
import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from 'expo-speech-recognition';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { Sheet } from '@/components/Sheet';
import type { Lang } from '@/lib/format';
import { logVoice } from '@/lib/logging';
import { online } from '@/lib/offlineQueue';
import { useLang } from '@/lib/onboardingStore';
import { backToToday } from '@/lib/scanFlow';
import { colors, fontFamily, pills, radius, space, typography } from '@/theme/tokens';

// Board 51's sizes and type that the tokens do not have.
const GAP = 20;
const RING = 120;
const MIC = 84;
const MIC_ICON = 34;
const transcriptText = { fontFamily: fontFamily[500], fontSize: 17, lineHeight: 24.65 };

const LOCALE: Record<Lang, string> = { tr: 'tr-TR', en: 'en-US', de: 'de-DE' };
const SAMPLE = 'Öğlen bir kase mercimek çorbası ve yarım ekmek yedim';
/** meal-advice takes at most 500 characters of text. */
const TEXT_MAX = 500;

type Mode = 'listening' | 'typing' | 'sending';
type Problem = 'unavailable' | 'offline' | 'unknown';

export default function VoiceSheet() {
  const { t } = useTranslation('log');
  const lang = useLang();
  const params = useLocalSearchParams<{ preset?: string; stub?: string }>();
  const sample = __DEV__ && params.preset === 'sample';
  const stub = __DEV__ ? params.stub : undefined;
  const [mode, setMode] = useState<Mode>('listening');
  const [problem, setProblem] = useState<Problem>();
  const [transcript, setTranscript] = useState(sample ? SAMPLE : '');
  // The event listeners read these, not a render's copy.
  const text = useRef(transcript);
  const listening = useRef(false);
  const finishing = useRef(false);

  const write = (value: string) => {
    text.current = value;
    setTranscript(value);
  };
  const toTyping = (why?: Problem) => {
    setProblem(why);
    setMode('typing');
  };

  useEffect(() => {
    if (sample) return;
    let cancelled = false;
    const unavailable = () => {
      setProblem('unavailable');
      setMode('typing');
    };
    void (async () => {
      const m = ExpoSpeechRecognitionModule;
      if (!m.isRecognitionAvailable() || !m.supportsOnDeviceRecognition()) return unavailable();
      const { granted } = await m.requestPermissionsAsync();
      if (cancelled) return;
      if (!granted) return unavailable();
      // On the device only: no audio leaves the phone (D58).
      m.start({ lang: LOCALE[lang], interimResults: true, continuous: true, requiresOnDeviceRecognition: true });
    })();
    return () => {
      cancelled = true;
      ExpoSpeechRecognitionModule.abort();
    };
  }, [sample, lang]);

  useSpeechRecognitionEvent('start', () => {
    listening.current = true;
  });
  useSpeechRecognitionEvent('result', (event) => write(event.results[0]?.transcript ?? text.current));
  useSpeechRecognitionEvent('error', (event) => {
    if (event.error === 'aborted') return;
    // Nothing heard: type it. Anything else (the locale not on the device, no permission): say so.
    toTyping(event.error === 'no-speech' ? undefined : 'unavailable');
  });
  useSpeechRecognitionEvent('end', () => {
    listening.current = false;
    if (!finishing.current) return;
    finishing.current = false;
    void send();
  });

  async function send() {
    const sentence = text.current.trim();
    if (!sentence) return toTyping();
    setMode('sending');
    setProblem(undefined);
    try {
      const result = await logVoice(sentence, stub);
      if (result.ok) return backToToday();
      toTyping(result.code === 'offline' ? 'offline' : 'unknown');
    } catch (e) {
      console.warn('voice entry not logged', e);
      toTyping((await online()) ? 'unknown' : 'offline');
    }
  }

  const finish = () => {
    if (!listening.current) return void send();
    // The final transcript comes when the recogniser stops; `end` sends it.
    finishing.current = true;
    setMode('sending');
    ExpoSpeechRecognitionModule.stop();
  };

  const cancel = () => {
    ExpoSpeechRecognitionModule.abort();
    router.back();
  };

  const typing = mode === 'typing';
  return (
    <Sheet visible onClose={cancel} gap={GAP}>
      <View style={styles.body}>
        <Text style={[typography.header, styles.text]} accessibilityRole="header">
          {typing ? t('voice.typing') : t('voice.listening')}
        </Text>
        {typing ? (
          <>
            {problem && <Text style={problem === 'unavailable' ? styles.note : styles.error}>{problem === 'unavailable' ? t('voice.unavailable') : t(`error.${problem}`)}</Text>}
            <TextInput
              value={transcript}
              onChangeText={write}
              placeholder={t('voice.placeholder')}
              placeholderTextColor={colors.textMuted}
              selectionColor={colors.accentInk}
              cursorColor={colors.accentInk}
              keyboardAppearance="dark"
              multiline
              maxLength={TEXT_MAX}
              autoFocus
              accessibilityLabel={t('voice.typing')}
              style={styles.input}
            />
          </>
        ) : (
          <>
            <View style={styles.ring} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
              <View style={styles.mic}>
                <Icon name="mic" color={colors.onAccent} size={MIC_ICON} />
              </View>
            </View>
            <Text style={[transcriptText, styles.transcript]} accessibilityLiveRegion="polite">
              {transcript}
            </Text>
          </>
        )}
        <View style={styles.actions}>
          <Button label={t('voice.finish')} onPress={finish} loading={mode === 'sending'} disabled={mode !== 'sending' && !transcript.trim()} />
          {(problem === 'offline' || problem === 'unknown') && <Button label={t('voice.manual')} variant="text" onPress={() => router.replace('/food/manual')} />}
          <Button label={t('voice.cancel')} variant="text" onPress={cancel} />
        </View>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  body: { alignItems: 'center', gap: GAP },
  text: { color: colors.text },
  ring: { width: RING, height: RING, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: pills.all.background },
  mic: { width: MIC, height: MIC, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: colors.accent },
  transcript: { textAlign: 'center', color: colors.text },
  note: { ...typography.bodySmall, textAlign: 'center', color: colors.textMuted },
  error: { ...typography.note, textAlign: 'center', color: colors.carbsInk },
  input: {
    ...transcriptText,
    alignSelf: 'stretch',
    minHeight: 96,
    paddingVertical: space.lg,
    paddingHorizontal: space.xxl,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.control,
    backgroundColor: colors.canvas,
    color: colors.text,
    textAlign: 'center',
    textAlignVertical: 'center',
  },
  actions: { alignSelf: 'stretch', gap: space.md },
});
