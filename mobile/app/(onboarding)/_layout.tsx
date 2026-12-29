import { Stack, useGlobalSearchParams } from 'expo-router';
import { useEffect, useRef } from 'react';

import { overrideToday, type OnboardingAnswers } from '@/lib/onboardingFlow';
import { OnboardingProvider, useOnboarding } from '@/lib/onboardingStore';
import { colors } from '@/theme/tokens';

// The onboarding (D141: boards 02 to 15, 141 to 153, 18, and the states 84 to 89). The order and
// the branches live in src/lib/onboardingFlow.ts; nothing here calls the network.
export default function OnboardingLayout() {
  return (
    <OnboardingProvider>
      <Questions />
    </OnboardingProvider>
  );
}

function Questions() {
  const { ready } = useOnboarding();
  const params = useGlobalSearchParams<{ preset?: string; today?: string }>();
  // Development only: ?today=2026-12-17 fixes the date before any screen reads it.
  if (__DEV__ && params.today) overrideToday(params.today);
  useDevPreset(__DEV__ && ready ? params.preset : undefined);

  // The screens start from the stored answers, so nothing is shown before they are read.
  if (!ready) return null;
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.canvas } }} />;
}

const nobody: Record<keyof OnboardingAnswers, undefined> = {
  sex: undefined,
  workouts: undefined,
  birthDate: undefined,
  heightCm: undefined,
  weightKg10: undefined,
  goal: undefined,
  targetKg10: undefined,
  healthConditions: undefined,
  pace: undefined,
  startDate: undefined,
  inviteCode: undefined,
  source: undefined,
  otherApps: undefined,
  expert: undefined,
  dietitianList: undefined,
  accomplish: undefined,
  obstacles: undefined,
  exclusions: undefined,
  mealTimes: undefined,
  ramadanMode: undefined,
  addBurned: undefined,
  healthConnected: undefined,
};
/** The boards' reference user, Deniz (spec.md). */
const deniz: OnboardingAnswers = {
  sex: 'male',
  workouts: '0-2',
  birthDate: '1996-03-14',
  heightCm: 178,
  weightKg10: 920,
  goal: 'lose',
  targetKg10: 800,
  healthConditions: [],
  pace: 'slow', // 550 kcal, board 10 (D134)
  source: 'friends', // board 141
  otherApps: false,
  expert: false,
  obstacles: ['portions'], // board 11
  exclusions: ['seafood'], // board 12
  accomplish: 'energy', // board 147
};
/** rules_check.py, board 87; 70.0 kg gives board 85's 2,000 kcal. */
const gainer: OnboardingAnswers = {
  sex: 'female',
  workouts: '0-2',
  birthDate: '2000-05-05',
  heightCm: 165,
  weightKg10: 580,
  goal: 'gain',
  targetKg10: 640,
  healthConditions: [],
  pace: 'balanced',
};
const presets: Record<string, OnboardingAnswers> = {
  reference: deniz,
  restricted: { ...deniz, healthConditions: ['hypertension'], pace: 'balanced' }, // board 84
  keep: { ...deniz, goal: 'keep', targetKg10: undefined, pace: undefined },
  gain: gainer,
  pregnant: { ...gainer, goal: 'lose', weightKg10: 700, targetKg10: 640, healthConditions: ['pregnancy_breastfeeding'], pace: undefined },
  eating: { ...deniz, healthConditions: ['eating_disorder_history'], pace: undefined },
  empty: {},
};

/** Development only: ?preset=reference (restricted, keep, gain, pregnant, eating, empty) replaces
 * the stored answers, so each board can be compared with its screen. The screens show stored
 * answers until the user changes one, so they follow at once. */
function useDevPreset(name: string | undefined) {
  const { set } = useOnboarding();
  const applied = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (name === applied.current) return;
    applied.current = name;
    const preset = name === undefined ? undefined : presets[name];
    if (preset) set({ ...nobody, ...preset });
  }, [name, set]);
}
