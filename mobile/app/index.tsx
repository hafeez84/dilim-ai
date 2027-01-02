// Board 01 Main: the welcome screen (D141, D142). A phone shows a still picture of Today (board 21);
// it fades in and rises, nothing else moves. Every number in the offer comes from config.ts
// (FR-160). "Başla" always opens question 1 (D133); "Giriş yap" opens sign-in; the language pill
// opens the choice of board 60 in a sheet (that screen itself is only reachable with a plan).
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, ScrollView, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BrandMark } from '@/components/BrandMark';
import { Button } from '@/components/Button';
import { Pressable } from '@/components/Motion';
import { Rise } from '@/components/Onboarding';
import { OptionRow } from '@/components/OptionRow';
import { Sheet } from '@/components/Sheet';
import { config } from '@/lib/config';
import { formatNumber, languages } from '@/lib/format';
import { changeLanguage } from '@/lib/i18n';
import { hrefOf } from '@/lib/onboardingStore';
import { cardShadow, colors, fontFamily, radius, space, typography } from '@/theme/tokens';

/** Board 01's phone: 216 by 392 with a 9-point bezel; the screen inside shows Today at 0.5077. */
const PHONE = { width: 216, height: 392, bezel: 9, radius: 40, screenRadius: 32 };
const SCREEN_WIDTH = PHONE.width - 2 * PHONE.bezel - 2;
const PICTURE = { width: 390, height: 722, top: 14 };
const SCALE = SCREEN_WIDTH / PICTURE.width;
const NOTCH = { width: 62, height: 18, top: 7 };
/** The phone's bezel: near-black, as on the board. */
const BEZEL = '#050605';
const today: ImageSourcePropType = require('../assets/welcome-today.png');

export default function Welcome() {
  const { t, i18n } = useTranslation('welcome');
  const insets = useSafeAreaInsets();
  const lang = languages.find((l) => l === i18n.language) ?? 'tr';
  const [choosing, setChoosing] = useState(false);

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + space.x3, paddingBottom: Math.max(insets.bottom, space.x3) }]}
      showsVerticalScrollIndicator={false}
      alwaysBounceVertical={false}
    >
      <View style={styles.header}>
        <View style={styles.lockup} accessibilityRole="header">
          <BrandMark size={24} />
          <Text style={styles.lockupText}>{config.productName}</Text>
        </View>
        <Pressable
          onPress={() => setChoosing(true)}
          accessibilityRole="button"
          accessibilityLabel={t('language', { language: t(`profile:languages.${lang}`) })}
          style={styles.language}
        >
          <Text style={styles.languageText}>{lang.toUpperCase()}</Text>
        </Pressable>
      </View>

      <Rise style={styles.phone}>
        <View style={styles.phoneScreen}>
          <Image source={today} style={styles.picture} resizeMode="cover" accessibilityLabel={t('phone')} />
          <View style={styles.notch} />
        </View>
      </Rise>

      <View style={styles.pitch}>
        <Text style={styles.title} accessibilityRole="header">
          {t('titleLead')}
          {'\n'}
          <Text style={styles.accent}>{t('titleAccent')}</Text>
        </Text>
        <Text style={styles.lead}>{t('lead')}</Text>
        <Text style={styles.offer}>
          {t('offer', {
            questions: config.signUp.questions,
            minutes: config.signUp.minutes,
            trialDays: config.trialDays,
            price: formatNumber(config.fallbackPrices.yearly, lang, 2),
            guaranteeDays: config.guaranteeDays,
          })}
        </Text>
        {/* D133: "Başla" always opens question 1; earlier answers show filled in on each question. */}
        <Button label={t('start')} onPress={() => router.push(hrefOf('sex'))} />
        <Text style={styles.signIn}>
          {t('signInLead')}{' '}
          <Text style={styles.signInLink} accessibilityRole="link" onPress={() => router.push('/(auth)/sign-in')}>
            {t('signInLink')}
          </Text>
        </Text>
        <Text style={styles.disclaimer}>{t('disclaimer')}</Text>
      </View>

      <Sheet visible={choosing} onClose={() => setChoosing(false)} title={t('profile:rows.language')} closeLabel={t('close')}>
        <View style={styles.languages}>
          {languages.map((l) => (
            <OptionRow
              key={l}
              label={t(`profile:languages.${l}`)}
              selected={l === lang}
              onPress={() => {
                void changeLanguage(l);
                setChoosing(false);
              }}
            />
          ))}
        </View>
      </Sheet>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  // The board's `justify-content: space-between` with 20 on every side; when it does not fit, it scrolls.
  content: { flexGrow: 1, justifyContent: 'space-between', gap: space.xxl, paddingHorizontal: space.x3 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  lockup: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  lockupText: { fontFamily: fontFamily[700], fontSize: 18, lineHeight: 21.6, letterSpacing: -0.36, color: colors.text },
  language: { height: 32, justifyContent: 'center', paddingHorizontal: space.lg, borderRadius: radius.pill, backgroundColor: colors.card, ...cardShadow },
  languageText: { ...typography.noteStrong, color: colors.text },
  phone: {
    alignSelf: 'center',
    width: PHONE.width,
    height: PHONE.height,
    padding: PHONE.bezel,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: PHONE.radius,
    backgroundColor: BEZEL,
    shadowColor: colors.text,
    shadowOffset: { width: 0, height: 24 },
    shadowOpacity: 0.12,
    shadowRadius: 30,
    elevation: 8,
  },
  phoneScreen: { flex: 1, overflow: 'hidden', borderRadius: PHONE.screenRadius, backgroundColor: colors.canvas },
  picture: { width: SCREEN_WIDTH, height: PICTURE.height * SCALE, marginTop: PICTURE.top * SCALE },
  notch: { position: 'absolute', top: NOTCH.top, left: (SCREEN_WIDTH - NOTCH.width) / 2, width: NOTCH.width, height: NOTCH.height, borderRadius: radius.pill, backgroundColor: BEZEL },
  pitch: { gap: space.xl },
  // Board 01: 32/1.12/700, −0.03 em; the offer 12/1.5; the sign-in line 15/1.4; the disclaimer 11/1.5.
  title: { fontFamily: fontFamily[700], fontSize: 32, lineHeight: 35.84, letterSpacing: -0.96, textAlign: 'center', color: colors.text },
  accent: { color: colors.accentInk },
  // Board 01: 15/1.45/500, 6 closer to the title than the pitch's gap.
  lead: { ...typography.body, fontFamily: fontFamily[500], marginTop: -space.sm, textAlign: 'center', color: colors.textSoft },
  offer: { ...typography.fine, textAlign: 'center', color: colors.textSoft },
  signIn: { ...typography.body, lineHeight: 21, textAlign: 'center', color: colors.textMuted },
  signInLink: { fontFamily: fontFamily[600], color: colors.text },
  disclaimer: { ...typography.fine, fontSize: 11, lineHeight: 16.5, textAlign: 'center', color: colors.textMuted },
  languages: { gap: space.ml },
});
