// The order of the onboarding's screens (D141: boards 02 to 15, 141 to 153, then 18), its branches and where an
// interrupted sign-up resumes (FR-001, FR-009). Pure: no React, no clock of its own, no network;
// every plan number comes from the rules module.
import { formatNumber, type Lang } from './format';
import type { IconName } from '@/components/Icon';
import {
  minimumTargetKg10,
  paceOptions,
  PARAMS,
  type Goal,
  type HealthCondition,
  type IsoDate,
  type Pace,
  type PlanOption,
  type Profile,
  type Sex,
  type Workouts,
} from './rules';

/** Board 141: where the user heard of us (D142: the owner's statistics only, never sent to the model). */
export const SOURCES = ['instagram', 'tiktok', 'youtube', 'google', 'app_store', 'friends', 'tv', 'other'] as const;
export type Source = (typeof SOURCES)[number];
/** Board 147 (D142, as board 141). */
export const ACCOMPLISH = ['balanced', 'energy', 'routine', 'feel_better'] as const;
export type Accomplish = (typeof ACCOMPLISH)[number];
/** Board 11: the `obstacle` type of 0001_core.sql, in the board's order. */
export const OBSTACLES = ['consistency', 'portions', 'eating_out', 'sweets', 'cooking'] as const;
export type Obstacle = (typeof OBSTACLES)[number];
/** The icons of boards 11 and 12, in the onboarding and in the profile's setup screens. */
export const OBSTACLE_ICONS: Record<Obstacle, IconName> = { consistency: 'calendar', portions: 'bowl', eating_out: 'cutlery', sweets: 'cake', cooking: 'pot' };
/** Board 12: the `exclusion` type of 0001_core.sql, in the board's order. */
export const EXCLUSIONS = ['meat_poultry', 'seafood', 'gluten', 'lactose', 'nuts'] as const;
export type Exclusion = (typeof EXCLUSIONS)[number];
export const EXCLUSION_ICONS: Record<Exclusion, IconName> = { meat_poultry: 'meat', seafood: 'fish', gluten: 'wheat', lactose: 'milk', nuts: 'nut' };
export type MealTimes = { breakfast: string; lunch: string; snack: string; dinner: string };

export type OnboardingAnswers = {
  sex?: Sex;
  workouts?: Workouts;
  birthDate?: IsoDate;
  heightCm?: number;
  weightKg10?: number;
  goal?: Goal;
  targetKg10?: number;
  healthConditions?: HealthCondition[];
  pace?: Pace;
  /** The local date on which the plan was shown; the plan's start. */
  startDate?: IsoDate;
  /** D87: a friend-invite code from a dilimai://invite link or board 151. A stored answer only: no
   * step, progress or completeness check reads it. */
  inviteCode?: string;
  /** Boards 141, 142, 144, 147: stored with the profile for statistics, never sent to the model (D142). */
  source?: Source;
  otherApps?: boolean;
  expert?: boolean;
  /** Board 168 (D143, D153 (5)): the user follows their dietitian's list. The goal is then kept
   * (no goal, target or pace screen: the dietitian sets those), and the list is read after the
   * account exists (D154 (2)). */
  dietitianList?: boolean;
  accomplish?: Accomplish;
  /** Boards 11, 12, 13 (FR-161): saved with the plan; left out, the profile's defaults apply. */
  obstacles?: Obstacle[];
  exclusions?: Exclusion[];
  mealTimes?: MealTimes;
  /** Board 13's "Ramazan modu", switched on once the plan is saved (plan-update). */
  ramadanMode?: boolean;
  /** Board 150 (D89): add logged exercise to the day's target. */
  addBurned?: boolean;
  /** Board 14: the phone's health data was granted; marked once the account exists. */
  healthConnected?: boolean;
};

/**
 * Every screen of the onboarding with the progress bar, in the boards' order (D141, board notes in
 * build-state/f87-calai-onboarding-boards.md); each is a route of app/(onboarding)/. Then the
 * generating screen and the plan (no bar), then the account screen.
 */
export const QUESTIONS = [
  'sex',
  'workouts',
  'birth-date',
  'source',
  'other-apps',
  'chart-plan',
  'height',
  'weight',
  'expert',
  'goal',
  'target-weight',
  'health-conditions',
  'plan-start',
  'pace',
  'photo-quicker',
  'obstacles',
  'exclusions',
  'accomplish',
  'meal-times',
  'chart-habit',
  'thanks',
  'burned-calories',
  'health-sync',
  'notifications',
  'invite-code',
  'all-set',
] as const;
export type Question = (typeof QUESTIONS)[number];
/** Boards 168 and 169 (D143): after "Evet" on board 144, outside the questions so the other
 * boards' bars stay as drawn; they show board 144's bar. */
export type ListStep = 'list-ask' | 'list-photo';
export type Step = Question | ListStep | 'generating' | 'plan-ready';

/** The bars of the boards: the account screen (board 19) is step 27 of 28, so question n is n / 28
 * (board 02: 4 %, board 141: 14 %, board 152: 93 %). */
const BAR_STEPS = QUESTIONS.length + 2;
export const progressOf = (question: Question) => (QUESTIONS.indexOf(question) + 1) / BAR_STEPS;
export const SIGN_UP_PROGRESS = (QUESTIONS.length + 1) / BAR_STEPS;

let todayOverride: IsoDate | undefined;

/** Development only (the caller checks __DEV__): pretend today is `date`, to compare with the boards. */
export function overrideToday(date: IsoDate) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(date)) todayOverride = date;
}

/** The phone's local calendar date. */
export function today(): IsoDate {
  if (todayOverride) return todayOverride;
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function isAdult(birthDate: IsoDate, on: IsoDate): boolean {
  const years = Number(on.slice(0, 4)) - Number(birthDate.slice(0, 4)) - (on.slice(5) < birthDate.slice(5) ? 1 : 0);
  return years >= PARAMS.minAge;
}

/** The range the target stepper allows: never on the wrong side of the current weight. */
export function targetRange(goal: Goal, weightKg10: number): { min: number; max: number } {
  return goal === 'gain' ? { min: weightKg10, max: 3000 } : { min: 300, max: weightKg10 };
}

/** The target can be planned: inside its range and not under the lowest healthy weight (FR-006). */
export function targetOk(a: OnboardingAnswers): boolean {
  const { targetKg10: target, weightKg10: weight, heightCm, goal } = a;
  if (target === undefined || weight === undefined || heightCm === undefined || !goal) return false;
  const { min, max } = targetRange(goal, weight);
  return target >= min && target <= max && target >= minimumTargetKg10(heightCm);
}

/** Boards 85 and 86: weight loss was asked for, but a condition allows no deficit (FR-007). The
 * eating-disorder board wins when both are chosen: its advice names a psychologist too. */
export function noDeficitReason(a: OnboardingAnswers): 'eating_disorder_history' | 'pregnancy_breastfeeding' | null {
  const conditions = a.healthConditions ?? [];
  if (a.goal !== 'lose') return null;
  if (conditions.includes('eating_disorder_history')) return 'eating_disorder_history';
  return conditions.includes('pregnancy_breastfeeding') ? 'pregnancy_breastfeeding' : null;
}

/** The paces for these answers on `on`; empty until every answer the plan needs is there. */
export function planOptions(a: OnboardingAnswers, on: IsoDate): PlanOption[] {
  const { sex, workouts, birthDate, heightCm, weightKg10, goal, healthConditions } = a;
  if (!sex || !workouts || !birthDate || !heightCm || !weightKg10 || !goal || !healthConditions) return [];
  const profile: Profile = { sex, workouts, birthDate, heightCm, goal, healthConditions };
  if (goal === 'keep') return paceOptions(profile, weightKg10, null, on);
  return a.targetKg10 === undefined ? [] : paceOptions(profile, weightKg10, a.targetKg10, on);
}

/** The plan the user chose: the stored pace while it is still offered. A single option that keeps
 * the weight (goal keep, a target under 1 kg away, no room for a deficit) needs no choice, except
 * on boards 85 and 86, where the user confirms it. */
export function chosenOption(a: OnboardingAnswers, on: IsoDate): PlanOption | undefined {
  const options = planOptions(a, on);
  const only = options.length === 1 ? options[0] : undefined;
  if (only?.pace === 'keep' && !noDeficitReason(a)) return only;
  return options.find((o) => o.pace === a.pace);
}

/** The pace screen is shown when there is a choice to make, or a no-deficit notice. */
function needsPaceScreen(a: OnboardingAnswers, on: IsoDate): boolean {
  if (a.goal === 'keep') return false;
  return noDeficitReason(a) !== null || planOptions(a, on).some((o) => o.pace !== 'keep');
}

/** Steps a branch leaves out: boards 168 and 169 unless a dietitian was named on board 144 (169
 * only for "Evet, listemi takip edeyim"), the goal for a list user (D153 (5)), the target for keeping the weight, the plan's interstitial (board 145)
 * and the pace (board 10) when there is no pace to choose; board 145 also not before boards 85
 * and 86, which offer no weight-loss plan. */
function skipped(step: Step, a: OnboardingAnswers, on: IsoDate): boolean {
  switch (step) {
    case 'list-ask':
      return a.expert !== true;
    case 'list-photo':
      return a.expert !== true || a.dietitianList !== true;
    case 'goal':
      return a.expert === true && a.dietitianList === true;
    case 'target-weight':
      return a.goal === 'keep';
    case 'plan-start':
      return !needsPaceScreen(a, on) || noDeficitReason(a) !== null;
    case 'pace':
      return !needsPaceScreen(a, on);
    default:
      return false;
  }
}

const AFTER_EXPERT = QUESTIONS.indexOf('expert') + 1;
const ORDER: readonly Step[] = [...QUESTIONS.slice(0, AFTER_EXPERT), 'list-ask', 'list-photo', ...QUESTIONS.slice(AFTER_EXPERT), 'generating', 'plan-ready'];

export function nextStep(step: Step, a: OnboardingAnswers, on: IsoDate): Step {
  for (let i = ORDER.indexOf(step) + 1; i < ORDER.length; i++) {
    const next = ORDER[i];
    if (next && !skipped(next, a, on)) return next;
  }
  return 'plan-ready';
}

/** Where the back button goes; null on the first question (the welcome screen), on the generating
 * screen and on the plan, which have no back button (boards 153, 18). */
export function previousStep(step: Step, a: OnboardingAnswers, on: IsoDate = today()): Step | null {
  if (step === 'sex' || step === 'generating' || step === 'plan-ready') return null;
  for (let i = ORDER.indexOf(step) - 1; i >= 0; i--) {
    const previous = ORDER[i];
    if (previous && !skipped(previous, a, on)) return previous;
  }
  return null;
}

/** The plan's answers; the other screens have defaults or are optional (FR-161), so they never
 * hold a resume back. */
function answered(step: Question | ListStep, a: OnboardingAnswers, on: IsoDate): boolean {
  switch (step) {
    case 'list-ask':
      return a.dietitianList !== undefined;
    case 'sex':
      return a.sex !== undefined;
    case 'workouts':
      return a.workouts !== undefined;
    case 'birth-date':
      return a.birthDate !== undefined && isAdult(a.birthDate, on);
    case 'height':
      return a.heightCm !== undefined;
    case 'weight':
      return a.weightKg10 !== undefined;
    case 'goal':
      return a.goal !== undefined;
    case 'target-weight':
      return targetOk(a);
    case 'health-conditions':
      return a.healthConditions !== undefined;
    case 'pace':
      return chosenOption(a, on) !== undefined;
    default:
      return true;
  }
}

/** The first step whose answer is missing, following the branches; 'plan-ready' when none is. */
export function resumeStep(a: OnboardingAnswers, on: IsoDate): Step {
  let step: Step = 'sex';
  while (step !== 'generating' && step !== 'plan-ready' && answered(step, a, on)) step = nextStep(step, a, on);
  return step === 'generating' ? 'plan-ready' : step;
}

// ------------------------------------------------------------------------- Turkish suffixes

const UNITS = ['sıfır', 'bir', 'iki', 'üç', 'dört', 'beş', 'altı', 'yedi', 'sekiz', 'dokuz'];
const TENS = ['', 'on', 'yirmi', 'otuz', 'kırk', 'elli', 'altmış', 'yetmiş', 'seksen', 'doksan'];

/** The last word said for the number ending `text`: "2027" → "yedi", "29,0" → "sıfır". */
function lastWord(text: string): string {
  const part = (text.split(',').pop() ?? '').replace(/\D/g, '');
  const n = Number(part);
  if (n === 0) return 'sıfır';
  if (n % 10) return UNITS[n % 10] ?? '';
  if (n % 100) return TENS[(n % 100) / 10] ?? '';
  if (n % 1000) return 'yüz';
  return n % 1_000_000 ? 'bin' : 'milyon';
}

/** A Turkish number with its case ending, by vowel harmony: "2027'ye", "29,0'dan", "2027'de". */
export function trCase(text: string, ending: 'dative' | 'ablative' | 'locative'): string {
  const word = lastWord(text);
  const back = /[aıou][^aıoueiöü]*$/.test(word);
  const hard = /[çfhkpsşt]$/.test(word);
  if (ending === 'locative') return `${text}'${hard ? 't' : 'd'}${back ? 'a' : 'e'}`;
  if (ending === 'dative') return `${text}'${/[aıoueiöü]$/.test(word) ? 'y' : ''}${back ? 'a' : 'e'}`;
  return `${text}'${hard ? 't' : 'd'}${back ? 'an' : 'en'}`;
}

/** The ending in Turkish; English and German put a preposition in the sentence instead. */
export const inCase = (text: string, ending: 'dative' | 'ablative' | 'locative', lang: Lang) =>
  lang === 'tr' ? trCase(text, ending) : text;

/** As many decimals as the value has: 12 → "12", 92.5 → "92,5", 0.25 → "0,25". */
export const formatTrimmed = (value: number, lang: Lang) =>
  formatNumber(value, lang, (String(value).split('.')[1] ?? '').length);
