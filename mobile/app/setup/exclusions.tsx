// Board 12 Beslenme (FR-161): what the menu should leave out. Opened once by the menu tab for a
// user who never had a menu: saving, or leaving with the back button (skipping), asks `menu` for
// the first menu with the chosen exclusions (D46), and the menu tab shows board 92 until it is
// ready. Opened when there is a menu already (from the profile, story 8), saving goes to
// `plan-update`, which rebuilds the menu (FR-056). Development only: `?preset=board`.
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button } from '@/components/Button';
import { OptionRow } from '@/components/OptionRow';
import { Screen, ScreenTitle } from '@/components/Screen';
import type { Exclusion } from '@/lib/api';
import { EXCLUSIONS, EXCLUSION_ICONS } from '@/lib/onboardingFlow';
import { askMenu, errorShown, hasMenu, menuToday } from '@/lib/menu';
import { planUpdate } from '@/lib/profile';
import { mondayOf } from '@/lib/rules';
import { useSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';
import { space } from '@/theme/tokens';

/** Board 12: rows 56 high, 8 apart, square checks (as in the onboarding). */
const ROW = 56;

/** Back to the menu tab (or the profile) that opened it, or to the menu when opened on its own. */
const leave = () => (router.canGoBack() ? router.back() : router.replace('/menu'));

export default function ExclusionsScreen() {
  const { t } = useTranslation('menu');
  const { session, timeZone } = useSession();
  const userId = session?.user.id;
  const params = useLocalSearchParams<{ preset?: string }>();
  const board = __DEV__ && params.preset === 'board';
  const [chosen, setChosen] = useState<Exclusion[]>(board ? ['seafood'] : []);
  const [everything, setEverything] = useState(false);
  /** No menu this week: the answer asks for the first one. Null until known. */
  const [first, setFirst] = useState<boolean | null>(board ? true : null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (board || !userId) return;
    void Promise.all([
      supabase.from('profiles').select('exclusions').eq('id', userId).single().overrideTypes<{ exclusions: Exclusion[] }, { merge: false }>(),
      hasMenu(mondayOf(menuToday(timeZone))),
    ])
      .then(([profile, menu]) => {
        if (profile.data) setChosen(profile.data.exclusions);
        setFirst(!menu);
      })
      .catch(() => undefined); // no connection: the button waits
  }, [board, userId, timeZone]);

  const toggle = (e: Exclusion) => {
    setEverything(false);
    setChosen((list) => (list.includes(e) ? list.filter((x) => x !== e) : [...list, e]));
  };

  /** `list` undefined: skipped, the profile keeps what it has (the defaults: none, FR-161). */
  const send = async (list: Exclusion[] | undefined) => {
    if (board) return leave();
    setBusy(true);
    const answer = first
      ? await askMenu({ action: 'generate', ...(list ? { exclusions: list } : {}) })
      : await planUpdate({ exclusions: list ?? [] });
    setBusy(false);
    if (answer.ok) leave();
    else errorShown(answer.error); // anything else: the screen stays, the user can try again
  };

  return (
    <Screen
      back={{ label: t('common:actions.back'), onPress: () => (first && !busy ? void send(undefined) : leave()) }}
      footer={<Button label={t('exclusions.save')} onPress={() => void send(everything ? [] : chosen)} disabled={first === null} loading={busy} />}
    >
      <ScreenTitle title={t('exclusions.title')} subtitle={t('exclusions.subtitle')} />
      <View style={{ gap: space.md }}>
        {EXCLUSIONS.map((e) => (
          <OptionRow key={e} icon={EXCLUSION_ICONS[e]} label={t(`exclusions.options.${e}`)} selected={!everything && chosen.includes(e)} onPress={() => toggle(e)} height={ROW} multiple square />
        ))}
        <OptionRow
          icon="bowl"
          label={t('exclusions.everything')}
          selected={everything}
          onPress={() => {
            setEverything(true);
            setChosen([]);
          }}
          height={ROW}
          multiple
          square
        />
      </View>
    </Screen>
  );
}
