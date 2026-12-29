// The sign-up answers, kept on the phone until the account exists (FR-009) in the secure store,
// because they are health data (decisions.md D27). Several providers may be mounted at once (the
// onboarding flow and the sign-up screen): each reads on mount and writes only when its answers
// change, and the writes are queued so the last one wins.
import { router, type Href } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { createContext, use, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { cheer } from '@/components/Character';

import { languages, type Lang } from './format';
import { nextStep, previousStep, progressOf, resumeStep, today, type ListStep, type OnboardingAnswers, type Question, type Step } from './onboardingFlow';

export type { OnboardingAnswers } from './onboardingFlow';

const KEY = 'dilim.onboarding';

type OnboardingState = {
  /** False until the stored answers have been read. */
  ready: boolean;
  answers: OnboardingAnswers;
  set(patch: Partial<OnboardingAnswers>): void;
  /** Every answer the chosen goal needs is present, and the plan has been shown. */
  complete: boolean;
  /** Clears the answers; called after the account is created (FR-009). */
  reset(): Promise<void>;
};

const OnboardingContext = createContext<OnboardingState | null>(null);

let writes: Promise<unknown> = Promise.resolve();
// ponytail: a failed write is dropped (the answers stay in memory for this run); retry if users lose answers.
const persist = (answers: OnboardingAnswers | null) =>
  (writes = writes
    .then(() => (answers ? SecureStore.setItemAsync(KEY, JSON.stringify(answers)) : SecureStore.deleteItemAsync(KEY)))
    .catch(() => undefined));

async function read(): Promise<OnboardingAnswers> {
  try {
    // A provider mounted after a write (an answer, the invite link's code) reads the answers
    // that write left, never the ones it replaced.
    await writes;
    const value: unknown = JSON.parse((await SecureStore.getItemAsync(KEY)) ?? '{}');
    return value !== null && typeof value === 'object' ? (value as OnboardingAnswers) : {};
  } catch {
    return {};
  }
}

export function OnboardingProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [answers, setAnswers] = useState<OnboardingAnswers>({});
  const current = useRef<OnboardingAnswers>({});

  useEffect(() => {
    let live = true;
    void read().then((stored) => {
      if (!live) return;
      current.current = stored;
      setAnswers(stored);
      setReady(true);
    });
    return () => {
      live = false;
    };
  }, []);

  const value = useMemo<OnboardingState>(
    () => ({
      ready,
      answers,
      complete: resumeStep(answers, today()) === 'plan-ready' && answers.startDate !== undefined,
      set(patch) {
        // JSON drops undefined, so a patch with `key: undefined` removes that answer.
        const next = { ...current.current, ...patch };
        current.current = next;
        setAnswers(next);
        void persist(next);
      },
      async reset() {
        current.current = {};
        setAnswers({});
        await persist(null);
      },
    }),
    [ready, answers],
  );

  return <OnboardingContext value={value}>{children}</OnboardingContext>;
}

export function useOnboarding(): OnboardingState {
  const state = use(OnboardingContext);
  if (!state) throw new Error('useOnboarding needs an OnboardingProvider');
  return state;
}

export const hrefOf = (step: Step): Href => `/(onboarding)/${step}`;

/** Where the welcome screen sends a new or returning user: the first unanswered question. */
export const resumeHref = (answers: OnboardingAnswers): Href => hrefOf(resumeStep(answers, today()));

/** The app language, for numbers and dates (format.ts). */
export function useLang(): Lang {
  const { i18n } = useTranslation();
  return languages.find((l) => l === i18n.language) ?? 'tr';
}

/** Questions answered with a picker: their "Devam et" confirms a value, and the character hops for
 * it on the next question (D132). The others hop when an option is chosen (OptionRow.tsx). */
const PICKERS: readonly Question[] = ['birth-date', 'height', 'weight', 'target-weight', 'pace', 'meal-times'];

/** One onboarding screen's store, progress, back button and "Devam et" (questions and interstitials).
 * Boards 168 and 169 show board 144's bar. */
export function useQuestion(question: Question | ListStep) {
  const { t } = useTranslation();
  const store = useOnboarding();
  const lang = useLang();
  const { answers, set } = store;
  return {
    ...store,
    lang,
    progress: progressOf(question === 'list-ask' || question === 'list-photo' ? 'expert' : question),
    back: {
      label: t('actions.back'),
      onPress: () => {
        const previous = previousStep(question, answers);
        router.dismissTo(previous ? hrefOf(previous) : '/');
      },
    },
    /** Saves the answer and opens the next step. */
    advance(patch: Partial<OnboardingAnswers>) {
      set(patch);
      if (PICKERS.some((p) => p === question)) cheer(true);
      router.push(hrefOf(nextStep(question, { ...answers, ...patch }, today())));
    },
  };
}
