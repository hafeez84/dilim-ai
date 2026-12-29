import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { OptionRow } from '@/components/OptionRow';
import { Screen, ScreenTitle } from '@/components/Screen';
import { OBSTACLES, OBSTACLE_ICONS, type Obstacle } from '@/lib/onboardingFlow';
import { useSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';
import { space } from '@/theme/tokens';


/** Opened from the dietitian's notes (board 26), so it goes back there, or to Today when opened on its own. */
const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

/** Board 11 Engel (FR-161): several can be chosen; saving writes profiles.obstacles. */
export default function ObstaclesScreen() {
  const { t } = useTranslation('setup');
  const userId = useSession().session?.user.id;
  const [chosen, setChosen] = useState<Obstacle[] | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!userId) return;
    void supabase
      .from('profiles')
      .select('obstacles')
      .eq('id', userId)
      .single()
      .overrideTypes<{ obstacles: Obstacle[] }, { merge: false }>()
      .then(({ data }) => data && setChosen(data.obstacles));
  }, [userId]);

  const toggle = (o: Obstacle) => setChosen((list) => list && (list.includes(o) ? list.filter((x) => x !== o) : [...list, o]));

  const save = async () => {
    if (!chosen || !userId) return;
    setSaving(true);
    const { error } = await supabase.from('profiles').update({ obstacles: chosen }).eq('id', userId);
    setSaving(false);
    if (!error) goBack(); // not saved: the screen stays, the user can try again
  };

  return (
    <Screen
      back={{ label: t('common:actions.back'), onPress: goBack }}
      footer={<Button label={t('save')} onPress={() => void save()} disabled={!chosen} loading={saving} />}
    >
      <ScreenTitle title={t('obstacles.title')} subtitle={t('obstacles.subtitle')} />
      <View style={styles.options}>
        {OBSTACLES.map((o) => (
          <OptionRow
            key={o}
            icon={OBSTACLE_ICONS[o]}
            label={t(`obstacles.options.${o}`)}
            selected={chosen?.includes(o) ?? false}
            onPress={() => toggle(o)}
            multiple
          />
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({ options: { gap: space.ml } });
