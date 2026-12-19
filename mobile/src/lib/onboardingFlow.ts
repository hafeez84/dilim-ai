// The order of the sign-up questions (boards 02 to 10, then 18), its branches and where an
// interrupted sign-up resumes (FR-001, FR-009). Pure: no React, no clock of its own, no network;
// every plan number comes from the rules module.
import { formatNumber, type Lang } from './format';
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
  /** D87: a friend-invite code from a dilimai://invite link. A stored answer only: no step,
   * progress or completeness check reads it. */
  inviteCode?: string;
};

/** The nine questions, in order; each is a route of app/(onboarding)/. */
export const QUESTIONS = [
  'sex',
  'workouts',
  'birth-date',
  'height',
  'weight',
  'goal',
  'target-weight',
  'health-conditions',
  'pace',
] as const;
export type Question = (typeof QUESTIONS)[number];
export type Step = Question | 'plan-ready';

/** The bar beside the back button: question n of nine is n / 9 (boards: 11 %, 22 % … 100 %). */
export const progressOf = (question: Question) => (QUESTIONS.indexOf(question) + 1) / QUESTIONS.length;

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

export function nextStep(step: Step, a: OnboardingAnswers, on: IsoDate): Step {
  switch (step) {
    case 'goal':
      return a.goal === 'keep' ? 'health-conditions' : 'target-weight';
    case 'health-conditions':
      return needsPaceScreen(a, on) ? 'pace' : 'plan-ready';
    case 'pace':
    case 'plan-ready':
      return 'plan-ready';
    default:
      return QUESTIONS[QUESTIONS.indexOf(step) + 1] ?? 'plan-ready';
  }
}

/** Where the back button goes; null on the first question (the welcome screen) and on the plan,
 * which has no back button (board 18). */
export function previousStep(step: Step, a: OnboardingAnswers): Step | null {
  switch (step) {
    case 'sex':
    case 'plan-ready':
      return null;
    case 'health-conditions':
      return a.goal === 'keep' ? 'goal' : 'target-weight';
    default:
      return QUESTIONS[QUESTIONS.indexOf(step) - 1] ?? null;
  }
}

function answered(step: Question, a: OnboardingAnswers, on: IsoDate): boolean {
  switch (step) {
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
  }
}

/** The first step whose answer is missing, following the branches; 'plan-ready' when none is. */
export function resumeStep(a: OnboardingAnswers, on: IsoDate): Step {
  let step: Step = 'sex';
  while (step !== 'plan-ready' && answered(step, a, on)) step = nextStep(step, a, on);
  return step;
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

/** A Turkish number with its case ending, by vowel harmony: "2027'ye", "29,0'dan", "25,2'ye". */
export function trCase(text: string, ending: 'dative' | 'ablative'): string {
  const word = lastWord(text);
  const back = /[aıou][^aıoueiöü]*$/.test(word);
  if (ending === 'dative') return `${text}'${/[aıoueiöü]$/.test(word) ? 'y' : ''}${back ? 'a' : 'e'}`;
  return `${text}'${/[çfhkpsşt]$/.test(word) ? 't' : 'd'}${back ? 'an' : 'en'}`;
}

/** The ending in Turkish; English and German put a preposition in the sentence instead. */
export const inCase = (text: string, ending: 'dative' | 'ablative', lang: Lang) =>
  lang === 'tr' ? trCase(text, ending) : text;

/** As many decimals as the value has: 12 → "12", 92.5 → "92,5", 0.25 → "0,25". */
export const formatTrimmed = (value: number, lang: Lang) =>
  formatNumber(value, lang, (String(value).split('.')[1] ?? '').length);
