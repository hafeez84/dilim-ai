// Board 60 Dil (FR-093): the app changes language at once; profiles.language tells the dietitian
// which language to answer in, and the reminders are scheduled again in it.
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { OptionRow } from '@/components/OptionRow';
import { Screen } from '@/components/Screen';
import { languages, type Lang } from '@/lib/format';
import { changeLanguage } from '@/lib/i18n';
import { rescheduleReminders } from '@/lib/notifications';
import { useLang } from '@/lib/onboardingStore';
import { saveSettings } from '@/lib/profile';
import { useSession } from '@/lib/session';
import { space } from '@/theme/tokens';

export default function LanguageScreen() {
  const { t } = useTranslation('profile');
  const lang = useLang();
  const userId = useSession().session?.user.id;

  const choose = async (next: Lang) => {
    if (next === lang) return;
    await changeLanguage(next);
    if (!userId) return;
    if (!(await saveSettings(userId, { language: next }))) return void changeLanguage(lang); // not saved: back
    void rescheduleReminders().catch(() => undefined);
  };

  return (
    <Screen back={{ label: t('common:actions.back'), onPress: () => (router.canGoBack() ? router.back() : router.replace('/profile')) }} title={t('rows.language')} headerGap={space.xxl}>
      <View style={styles.options}>
        {languages.map((l) => (
          <OptionRow key={l} label={t(`languages.${l}`)} selected={l === lang} onPress={() => void choose(l)} />
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({ options: { gap: space.ml } });
