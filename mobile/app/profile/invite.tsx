// Board 63 Davet (story 13, FR-141, D87): the user's invite code, copy it, or share the link.
// The reward line shows only when config.inviteReward is set.
import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Share, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { Toast } from '@/components/Toast';
import { config } from '@/lib/config';
import { inviteUrl } from '@/lib/invite';
import { useSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';
import { colors, fontFamily, radius, size, space, typography } from '@/theme/tokens';

// Board 63: the code is 30/700 with 0.08em tracking (2.4 at 30), not the tokens' 40 figure.
const CODE = { fontFamily: fontFamily[700], fontSize: 30, lineHeight: 30, letterSpacing: 2.4 };
const CARD_BACKGROUND = 'rgba(163, 230, 53, 0.08)';

export default function InviteFriendScreen() {
  const { t } = useTranslation('profile');
  const userId = useSession().session?.user.id;
  const [code, setCode] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const back = {
    label: t('common:actions.back'),
    onPress: () => (router.canGoBack() ? router.back() : router.replace('/profile')),
  };

  useEffect(() => {
    if (!userId) return;
    let current = true;
    supabase
      .from('profiles')
      .select('invite_code')
      .eq('id', userId)
      .single()
      .overrideTypes<{ invite_code: string }, { merge: false }>()
      .then(({ data, error }) => {
        if (!current) return;
        if (error || !data) setFailed(true);
        else setCode(data.invite_code);
      });
    return () => {
      current = false;
    };
  }, [userId]);

  const copy = async () => {
    if (!code) return;
    await Clipboard.setStringAsync(code);
    setToast(t('invite.copied'));
  };

  const share = async () => {
    if (!code) return;
    await Share.share({ message: `${t('invite.shareMessage')} ${inviteUrl(code)}`.trim() });
  };

  return (
    <View style={styles.fill}>
      <Screen
        back={back}
        headerGap={space.x4}
        footer={<Button label={t('invite.share')} onPress={() => void share()} disabled={!code} />}
      >
        <View style={styles.blocks}>
          <View style={styles.titleBlock}>
            <Text style={styles.title} accessibilityRole="header">
              {t('invite.title')}
            </Text>
            <Text style={styles.subtitle}>
              {config.inviteReward ? t('invite.subtitleReward', { reward: config.inviteReward }) : t('invite.subtitle')}
            </Text>
          </View>
          <View style={styles.card}>
            <Text style={styles.cardLabel}>{t('invite.codeLabel')}</Text>
            <Text style={styles.code} accessibilityLabel={code ?? t('invite.codeLabel')}>
              {code ?? '········'}
            </Text>
            <Pressable
              onPress={() => void copy()}
              disabled={!code}
              accessibilityRole="button"
              accessibilityLabel={t('invite.copy')}
              accessibilityState={{ disabled: !code }}
              style={({ pressed }) => [styles.copy, !code && styles.disabled, pressed && styles.pressed]}
            >
              <Text style={styles.copyText}>{t('invite.copy')}</Text>
            </Pressable>
          </View>
          {failed && (
            <Text style={styles.error} accessibilityLiveRegion="polite">
              {t('error')}
            </Text>
          )}
        </View>
      </Screen>
      <Toast message={toast} onHide={() => setToast(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  // Board 63: 24 between the back button, the heading block and the dashed box; 8 inside it.
  blocks: { gap: space.x4 },
  titleBlock: { gap: space.md },
  title: { ...typography.title, color: colors.text },
  subtitle: { ...typography.body, lineHeight: 22.5, color: colors.textMuted },
  card: {
    alignItems: 'center',
    gap: space.lg,
    paddingVertical: space.x4,
    paddingHorizontal: 18,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.accent,
    borderRadius: radius.card,
    backgroundColor: CARD_BACKGROUND,
  },
  cardLabel: { ...typography.note, fontFamily: fontFamily[500], color: colors.textMuted },
  code: { ...CODE, color: colors.accent },
  copy: {
    height: size.touch,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.controlSmall,
    backgroundColor: colors.card,
  },
  copyText: { ...typography.itemTitle, color: colors.text },
  disabled: { opacity: 0.5 },
  pressed: { opacity: 0.8 },
  error: { ...typography.note, textAlign: 'center', color: colors.carbs },
});
