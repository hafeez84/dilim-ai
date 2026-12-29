// Board 56 KisiselBilgi: the sign-up answers, each opening its question again. The name is a
// setting the user's session writes (D17); everything else moves the plan and goes through
// `plan-update`, and the user is told the new daily target (FR-090). The weight is the weigh-in
// (board 35).
//
// `?edit=<field>` is one question of sign-up opened from the profile: the same title, text and
// control as its board (02 sex, 03 workouts, 04 birth date, 05 height, 07 goal, 08 target weight,
// 09 health conditions, 10 pace), with a back button instead of the progress bar and "Kaydet"
// instead of "Devam et". The sign-up screens keep their answers on the phone until the account
// exists; these send them to the server. Development only: `?preset=board`.
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button } from '@/components/Button';
import { ListGroup, ListRow } from '@/components/ListRow';
import { OptionCard, OptionGrid, OptionRow, OptionTile, type BadgeTone } from '@/components/OptionRow';
import { Screen, ScreenTitle } from '@/components/Screen';
import { Sheet } from '@/components/Sheet';
import { NumberStepper, SelectField } from '@/components/TextField';
import { Toast } from '@/components/Toast';
import { config } from '@/lib/config';
import {
  cmToFeetInches,
  feetInchesToCm,
  formatHeight,
  kgToLb,
  formatLongDate,
  formatNumber,
  formatWeight,
  shownWeight,
  storedWeight,
  weightUnit,
  type Lang,
} from '@/lib/format';
import { formatTrimmed, inCase, isAdult, planOptions, targetRange, type OnboardingAnswers } from '@/lib/onboardingFlow';
import { useLang } from '@/lib/onboardingStore';
import {
  boardProfile,
  loadProfile,
  planUpdate,
  saveSettings,
  toastOnReturn,
  useFocused,
  useReturnToast,
  type PlanUpdateRequest,
  type ProfileData,
} from '@/lib/profile';
import {
  bmi,
  minimumTargetKg10,
  PARAMS,
  type Goal,
  type HealthCondition,
  type IsoDate,
  type Pace,
  type PlanOption,
  type Sex,
  type Workouts,
} from '@/lib/rules';
import { useSession } from '@/lib/session';
import { colors, fontFamily, radius, space, typography } from '@/theme/tokens';

const FIELDS = ['sex', 'workouts', 'birth-date', 'height', 'goal', 'target', 'health', 'pace'] as const;
type Field = (typeof FIELDS)[number];
const isField = (x: string | undefined): x is Field => FIELDS.some((f) => f === x);

/** Board 56: the name field is 180 wide. */
const NAME_WIDTH = 180;
/** The heights the database accepts (profiles.height_cm). */
const HEIGHT = { min: 120, max: 230 };
const CM_PER_INCH = 2.54;

export default function PersonalScreen() {
  const { t } = useTranslation('profile');
  const params = useLocalSearchParams<{
    edit?: string;
    goal?: string;
    from?: string;
    preset?: string;
  }>();
  const [profile] = useFocused(loadProfile, params.preset === 'board' ? boardProfile : null);
  const back = {
    label: t('common:actions.back'),
    onPress: () => (router.canGoBack() ? router.back() : router.replace('/profile')),
  };
  if (!profile) return <Screen back={back}>{null}</Screen>;
  if (isField(params.edit)) {
    const goal = params.goal === 'lose' || params.goal === 'gain' ? params.goal : undefined;
    // From board 93 a new target opens Today once saved (the target-reached screen is over); after
    // the goal question the target closes both.
    // `from`: opened from a screen that shows no toast (board 93, which then gives way to Today, or
    // the dietitian's notes, board 26).
    const toToday = params.from === 'target-reached';
    const done = toToday ? () => router.dismissTo('/') : goal ? () => router.dismiss(2) : back.onPress;
    return <Edit field={params.edit} profile={profile} back={back} done={done} announce={params.from === undefined} goal={goal} />;
  }
  return <Personal profile={profile} back={back} />;
}

type Back = { label: string; onPress: () => void };
const edit = (field: Field): Href => `/profile/personal?edit=${field}`;

function Personal({ profile: p, back }: { profile: ProfileData; back: Back }) {
  const { t } = useTranslation('profile');
  const lang = useLang();
  const userId = useSession().session?.user.id;
  const [name, setName] = useState(p.display_name ?? '');
  const [toast, hideToast] = useReturnToast();

  const saveName = () => {
    const clean = name.trim().slice(0, 40);
    setName(clean);
    if (userId && clean !== (p.display_name ?? '')) void saveSettings(userId, { display_name: clean === '' ? null : clean });
  };

  return (
    <View style={styles.fill}>
      <Screen back={back} title={t('personal.title')} headerGap={space.xxl}>
        <View style={styles.blocks}>
          <ListGroup>
            <View style={styles.nameRow}>
              <Text style={styles.label}>{t('personal.name')}</Text>
              <TextInput
                value={name}
                onChangeText={setName}
                onBlur={saveName}
                onSubmitEditing={saveName}
                maxLength={40}
                autoCapitalize="words"
                autoComplete="given-name"
                returnKeyType="done"
                keyboardAppearance="dark"
                accessibilityLabel={t('personal.name')}
                style={styles.nameInput}
              />
            </View>
            <ListRow label={t('personal.email')} value={p.email} valueSize="body" />
            <ListRow label={t('personal.sex')} value={t(`onboarding:sex.${p.sex}`)} valueSize="body" onPress={() => router.push(edit('sex'))} />
            <ListRow
              label={t('personal.birthDate')}
              value={formatLongDate(p.birthDate, lang)}
              valueSize="body"
              onPress={() => router.push(edit('birth-date'))}
            />
            <ListRow label={t('personal.height')} value={formatHeight(p.heightCm, p.units)} valueSize="body" onPress={() => router.push(edit('height'))} />
            <ListRow label={t('personal.weight')} value={formatWeight(p.weightKg10, p.units, lang)} valueSize="body" onPress={() => router.push('/weigh-in')} />
            <ListRow
              label={t('personal.workouts')}
              value={t(`personal.workoutsValue.${p.workouts}`)}
              valueSize="body"
              onPress={() => router.push(edit('workouts'))}
            />
          </ListGroup>
          <Text style={styles.note}>
            {t('personal.note')}
            {/* A recalculation ends a plan set by hand on board 57 (D68). */}
            {p.plan.overridden && ` ${t('personal.overrideNote')}`}
          </Text>
        </View>
      </Screen>
      <Toast message={toast} onHide={hideToast} />
    </View>
  );
}

// ------------------------------------------------------------------------------- the questions

/** The answers as the sign-up flow keeps them, so its rules (planOptions, targetRange) apply. */
const answersOf = (p: ProfileData): OnboardingAnswers => ({
  sex: p.sex,
  workouts: p.workouts,
  birthDate: p.birthDate,
  heightCm: p.heightCm,
  weightKg10: p.weightKg10,
  goal: p.goal,
  targetKg10: p.targetKg10 ?? undefined,
  healthConditions: p.healthConditions,
});

/** `announce`: the screen gone back to tells the new target (Today, after board 93, does not). */
type EditProps = {
  field: Field;
  profile: ProfileData;
  back: Back;
  done: () => void;
  announce: boolean;
  goal: 'lose' | 'gain' | undefined;
};

function Edit({ field, profile, back, done, announce, goal }: EditProps) {
  const { t } = useTranslation('profile');
  const lang = useLang();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  /** Saves through plan-update; on success the screen before says what the plan became. */
  const save = async (request: PlanUpdateRequest) => {
    setBusy(true);
    setFailed(false);
    const answer = await planUpdate(request);
    setBusy(false);
    if (!answer.ok) {
      if (answer.error.code === 'consent_required') return router.push('/profile/privacy'); // board 64
      return setFailed(answer.error.code !== 'unauthorized');
    }
    const kcal = answer.data.plan.target_kcal;
    if (announce) toastOnReturn(kcal === profile.plan.targetKcal ? t('personal.saved') : t('personal.newTarget', { kcal: formatNumber(kcal, lang) }));
    done();
  };

  const common = { profile, back, busy, failed, save };
  switch (field) {
    case 'sex':
      return <EditSex {...common} />;
    case 'workouts':
      return <EditWorkouts {...common} />;
    case 'birth-date':
      return <EditBirthDate {...common} />;
    case 'height':
      return <EditHeight {...common} />;
    case 'goal':
      return <EditGoal {...common} />;
    case 'target':
      return <EditTarget {...common} goal={goal ?? (profile.goal === 'gain' ? 'gain' : 'lose')} />;
    case 'health':
      return <EditHealth {...common} />;
    case 'pace':
      return <EditPace {...common} />;
  }
}

type QuestionProps = {
  profile: ProfileData;
  back: Back;
  busy: boolean;
  failed: boolean;
  save: (request: PlanUpdateRequest) => Promise<void>;
};

/** The frame of every question: back button, "Kaydet", the general error at the bottom. As on the
 * sign-up boards, the title sits under the header and the control is centred in the free height
 * (Screen's blocks); a question drawn top-aligned (board 10) passes one block. */
function Question({
  back,
  busy,
  failed,
  onSave,
  disabled = false,
  label,
  headerGap,
  children,
}: Omit<QuestionProps, 'save' | 'profile'> & {
  onSave: () => void;
  disabled?: boolean;
  label?: string;
  headerGap?: number;
  children: ReactNode;
}) {
  const { t } = useTranslation('profile');
  return (
    <Screen back={back} headerGap={headerGap} footer={<Button label={label ?? t('save')} onPress={onSave} disabled={disabled} loading={busy} />}>
      {children}
      {failed && (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {t('error')}
        </Text>
      )}
    </Screen>
  );
}

const SEXES: readonly Sex[] = ['male', 'female', 'unspecified'];

/** Board 02 Cinsiyet. */
function EditSex({ profile, save, ...frame }: QuestionProps) {
  const { t } = useTranslation('onboarding');
  const [sex, setSex] = useState(profile.sex);
  return (
    <Question {...frame} onSave={() => void save({ sex })}>
      <ScreenTitle title={t('sex.title')} subtitle={t('sex.subtitle')} />
      <View style={styles.options}>
        {SEXES.map((s) => (
          <OptionRow key={s} label={t(`sex.${s}`)} selected={sex === s} onPress={() => setSex(s)} />
        ))}
      </View>
    </Question>
  );
}

const WORKOUTS: readonly Workouts[] = ['0-2', '3-5', '6+'];

/** Board 03 Spor. */
function EditWorkouts({ profile, save, ...frame }: QuestionProps) {
  const { t } = useTranslation('onboarding');
  const [workouts, setWorkouts] = useState(profile.workouts);
  return (
    <Question {...frame} onSave={() => void save({ workouts })}>
      <ScreenTitle title={t('workouts.title')} subtitle={t('workouts.subtitle')} />
      <View style={styles.options}>
        {WORKOUTS.map((w) => (
          <OptionRow
            key={w}
            label={t(`workouts.${w}.label`)}
            description={t(`workouts.${w}.description`)}
            selected={workouts === w}
            onPress={() => setWorkouts(w)}
          />
        ))}
      </View>
    </Question>
  );
}

type Parts = { day: number; month: number; year: number };
type Part = keyof Parts;
const pad = (n: number) => String(n).padStart(2, '0');
const toIso = ({ day, month, year }: Parts): IsoDate => `${year}-${pad(month)}-${pad(day)}`;
const daysIn = (month: number, year: number) => new Date(Date.UTC(year, month, 0)).getUTCDate();
const monthName = (month: number, lang: Lang) => formatLongDate(`2000-${pad(month)}-01`, lang).split(' ')[1] ?? '';
/** The picker of board 04: rows of 56 with 10 between them, five and a half in view. */
const PICK_ROW = 66;
const PICK_HEIGHT = 5.5 * PICK_ROW;
/** Years offered: 18 to 100 years back. */
const YEARS = { newest: PARAMS.minAge, oldest: 100 };

/** Board 04 Dogum, as the sign-up screen draws it; a date under 18 cannot be saved (FR-008). */
function EditBirthDate({ profile, save, ...frame }: QuestionProps) {
  const { t } = useTranslation('onboarding');
  const lang = useLang();
  const b = profile.birthDate;
  const [parts, setParts] = useState<Parts>({
    year: Number(b.slice(0, 4)),
    month: Number(b.slice(5, 7)),
    day: Number(b.slice(8, 10)),
  });
  const [open, setOpen] = useState<Part | null>(null);
  const thisYear = Number(profile.today.slice(0, 4));
  const adult = isAdult(toIso(parts), profile.today);

  const choose = (part: Part, value: number) => {
    const next = { ...parts, [part]: value };
    setParts({
      ...next,
      day: Math.min(next.day, daysIn(next.month, next.year)),
    });
    setOpen(null);
  };
  const choices: Record<Part, { value: number; label: string }[]> = {
    day: Array.from({ length: daysIn(parts.month, parts.year) }, (_, i) => ({
      value: i + 1,
      label: String(i + 1),
    })),
    month: Array.from({ length: 12 }, (_, i) => ({
      value: i + 1,
      label: monthName(i + 1, lang),
    })),
    year: Array.from({ length: YEARS.oldest - YEARS.newest + 1 }, (_, i) => ({
      value: thisYear - YEARS.newest - i,
      label: String(thisYear - YEARS.newest - i),
    })),
  };
  const fields: { part: Part; value: string }[] = [
    { part: 'day', value: String(parts.day) },
    { part: 'month', value: monthName(parts.month, lang) },
    { part: 'year', value: String(parts.year) },
  ];
  const selectedIndex = open ? choices[open].findIndex((c) => c.value === parts[open]) : 0;

  return (
    <Question {...frame} disabled={!adult} onSave={() => void save({ birth_date: toIso(parts) })}>
      <ScreenTitle title={t('birthDate.title')} subtitle={t('birthDate.subtitle')} />
      <View style={styles.dateBlock}>
        <View style={styles.dateRow}>
          {fields.map(({ part, value }) => (
            <View key={part} style={{ flex: part === 'month' ? 2 : part === 'year' ? 1.3 : 1 }}>
              <SelectField label={t(`birthDate.${part}`)} value={value} onPress={() => setOpen(part)} />
            </View>
          ))}
        </View>
        {!adult && (
          <Text style={styles.warning}>
            {t('underAge.title', {
              product: config.productName,
              age: PARAMS.minAge,
            })}
          </Text>
        )}
        <Sheet visible={open !== null} onClose={() => setOpen(null)} title={open ? t(`birthDate.${open}`) : undefined} closeLabel={t('birthDate.close')} list>
          {open && (
            <ScrollView
              style={styles.pickList}
              contentContainerStyle={styles.pickContent}
              contentOffset={{
                x: 0,
                y: Math.max(0, selectedIndex * PICK_ROW - PICK_HEIGHT / 2 + PICK_ROW / 2),
              }}
              showsVerticalScrollIndicator={false}
            >
              {choices[open].map((c) => (
                <OptionRow key={c.value} label={c.label} selected={c.value === parts[open]} onPress={() => choose(open, c.value)} compact />
              ))}
            </ScrollView>
          )}
        </Sheet>
      </View>
    </Question>
  );
}

/** Board 05 Boy; in feet and inches when the user chose lb and ft (FR-092), a step being one inch.
 * The height is stored in centimetres: an untouched value keeps the stored one. */
function EditHeight({ profile, save, ...frame }: QuestionProps) {
  const { t } = useTranslation('onboarding');
  const { t: tp } = useTranslation('profile');
  const lang = useLang();
  const [heightCm, setHeight] = useState(profile.heightCm);
  const start = cmToFeetInches(profile.heightCm);
  const startInches = start.feet * 12 + start.inches;
  const [inches, setInches] = useState(startInches);
  if (profile.units === 'imperial') {
    return (
      <Question
        {...frame}
        onSave={() =>
          void save({
            height_cm: inches === startInches ? profile.heightCm : feetInchesToCm(0, inches),
          })
        }
      >
        <ScreenTitle title={t('height.title')} subtitle={t('height.subtitle')} />
        <NumberStepper
          value={inches}
          onChange={setInches}
          step={1}
          min={Math.ceil(HEIGHT.min / CM_PER_INCH)}
          max={Math.floor(HEIGHT.max / CM_PER_INCH)}
          decimals={0}
          unit=""
          format={(n) => `${Math.floor(n / 12)}\u2032 ${n % 12}\u2033`}
          lang={lang}
          label={t('height.label')}
          decreaseLabel={tp('imperial.decreaseInch')}
          increaseLabel={tp('imperial.increaseInch')}
        />
      </Question>
    );
  }
  return (
    <Question {...frame} onSave={() => void save({ height_cm: heightCm })}>
      <ScreenTitle title={t('height.title')} subtitle={t('height.subtitle')} />
      <NumberStepper
        value={heightCm}
        onChange={setHeight}
        step={1}
        min={HEIGHT.min}
        max={HEIGHT.max}
        decimals={0}
        unit={t('units.cm')}
        lang={lang}
        label={t('height.label')}
        decreaseLabel={t('height.decrease')}
        increaseLabel={t('height.increase')}
      />
    </Question>
  );
}

const GOALS: readonly Goal[] = ['lose', 'keep', 'gain'];

/** Board 07 Hedef: keeping the weight is saved at once; losing or gaining asks the target next. */
function EditGoal({ profile, save, ...frame }: QuestionProps) {
  const { t } = useTranslation('onboarding');
  const [goal, setGoal] = useState(profile.goal);
  const next = () => (goal === 'keep' ? void save({ goal: 'keep' }) : router.push(`/profile/personal?edit=target&goal=${goal}`));
  return (
    <Question {...frame} onSave={next} label={goal === 'keep' ? undefined : t('common:actions.continue')}>
      <ScreenTitle title={t('goal.title')} subtitle={t('goal.subtitle')} />
      <View style={styles.options}>
        {GOALS.map((g) => (
          <OptionRow key={g} label={t(`goal.${g}`)} selected={goal === g} onPress={() => setGoal(g)} />
        ))}
      </View>
    </Question>
  );
}

/** Upper end of the healthy body mass index range, shown on board 08; no rule uses it. */
const HEALTHY_BMI_MAX = 24.9;
const START_DISTANCE_KG10 = 50;

/** Board 08 HedefKilo, with its explanations (FR-006): a target under a body mass index of 18.5
 * cannot be saved. A changed goal (board 07) is sent with it. */
function EditTarget({ profile, save, goal, ...frame }: QuestionProps & { goal: 'lose' | 'gain' }) {
  const { t } = useTranslation('onboarding');
  const { t: tp } = useTranslation('profile');
  const lang = useLang();
  // In lb the sentences carry the unit with the number (no Turkish ending after "lb"); a step is 1 lb.
  const units = profile.units;
  const imperial = units === 'imperial';
  const withUnit = (kg10: number) => formatWeight(kg10, units, lang, true);
  const weight = profile.weightKg10;
  const height = profile.heightCm;
  const lowest = minimumTargetKg10(height);
  const range = targetRange(goal, weight);
  const stored = profile.goal === goal ? profile.targetKg10 : null;
  const start = stored ?? (goal === 'gain' ? weight + START_DISTANCE_KG10 : Math.max(weight - START_DISTANCE_KG10, Math.ceil(lowest / 5) * 5));
  const [draft, setDraft] = useState(start);
  const target = Math.min(range.max, Math.max(range.min, draft));

  const kg = (kg10: number) => formatTrimmed(kg10 / 10, lang);
  const oneDecimal = (n: number) => formatNumber(n, lang, 1);
  const tooLow = target < lowest;
  const near = Math.abs(weight - target) < PARAMS.minPlanDistanceKg10;
  let title: ReactNode;
  let text: string;
  if (tooLow) {
    title = t('target.tooLowTitle');
    const values = {
      bmi: oneDecimal(bmi(target, height)),
      low: oneDecimal(PARAMS.minTargetBmi),
    };
    text = imperial
      ? tp('imperial.tooLow', {
          ...values,
          min: formatWeight(lowest, units, lang),
        })
      : t('target.tooLow', { ...values, min: oneDecimal(lowest / 10) });
  } else if (near) {
    title = t('target.nearTitle');
    text = imperial ? tp('imperial.near', { weight: withUnit(PARAMS.minPlanDistanceKg10) }) : t('target.near', { kg: kg(PARAMS.minPlanDistanceKg10) });
  } else {
    title = imperial ? (
      <Trans t={tp} i18nKey={`imperial.${goal}`} values={{ weight: withUnit(Math.abs(weight - target)) }} components={{ hl: <Text style={styles.accent} /> }} />
    ) : (
      <Trans t={t} i18nKey={`target.${goal}`} values={{ kg: kg(Math.abs(weight - target)) }} components={{ hl: <Text style={styles.accent} /> }} />
    );
    text = t(goal === 'gain' ? 'target.bmiUp' : 'target.bmiDown', {
      from: inCase(oneDecimal(bmi(weight, height)), 'ablative', lang),
      to: inCase(oneDecimal(bmi(target, height)), 'dative', lang),
      low: oneDecimal(PARAMS.minTargetBmi),
      high: oneDecimal(HEALTHY_BMI_MAX),
    });
  }

  return (
    <Question
      {...frame}
      disabled={tooLow}
      onSave={() =>
        void save({
          ...(goal !== profile.goal ? { goal } : {}),
          target_weight_kg: target / 10,
        })
      }
    >
      <ScreenTitle
        title={t('target.title')}
        subtitle={
          imperial
            ? tp('imperial.weightNow', {
                weight: formatWeight(weight, units, lang),
              })
            : t('target.subtitle', { weight: oneDecimal(weight / 10) })
        }
      />
      <View style={styles.targetBlock}>
        <NumberStepper
          value={shownWeight(target, units)}
          onChange={(value) => setDraft(storedWeight(value, units))}
          step={imperial ? 1 : 0.5}
          min={shownWeight(range.min, units)}
          max={shownWeight(range.max, units)}
          decimals={1}
          unit={weightUnit(units)}
          lang={lang}
          label={t('target.label')}
          decreaseLabel={imperial ? tp('imperial.decreaseLb') : t('target.decrease')}
          increaseLabel={imperial ? tp('imperial.increaseLb') : t('target.increase')}
        />
        <View style={styles.targetCard}>
          <Text style={styles.targetTitle}>{title}</Text>
          <Text style={styles.targetText}>{text}</Text>
        </View>
      </View>
    </Question>
  );
}

const CONDITIONS: readonly HealthCondition[] = ['diabetes', 'hypertension', 'heart_kidney', 'thyroid', 'pregnancy_breastfeeding', 'eating_disorder_history'];

/** Board 09 SaglikDurumu: a condition switches restricted mode on (FR-007), which plan-update applies. */
function EditHealth({ profile, save, ...frame }: QuestionProps) {
  const { t } = useTranslation('onboarding');
  const [chosen, setChosen] = useState(profile.healthConditions);
  const toggle = (c: HealthCondition) => setChosen((list) => (list.includes(c) ? list.filter((x) => x !== c) : [...list, c]));
  return (
    <Question {...frame} onSave={() => void save({ health_conditions: chosen })}>
      <ScreenTitle title={t('health.title')} subtitle={t('health.subtitle')} />
      <View style={styles.options}>
        <OptionGrid>
          {CONDITIONS.map((c) => (
            <OptionTile key={c} label={t(`health.conditions.${c}`)} selected={chosen.includes(c)} onPress={() => toggle(c)} />
          ))}
        </OptionGrid>
        <OptionRow label={t('health.none')} selected={chosen.length === 0} onPress={() => setChosen([])} multiple />
        <View style={styles.noteBox}>
          <Text style={styles.noteBoxText}>{t('health.note', { product: config.productName })}</Text>
        </View>
      </View>
    </Question>
  );
}

/** Board 10 Plan: the paces `paceOptions` offers from today's weight, the current one chosen. */
function EditPace({ profile, save, ...frame }: QuestionProps) {
  const { t } = useTranslation('onboarding');
  const lang = useLang();
  const options = planOptions(answersOf(profile), profile.today);
  const current = options.find((o) => o.deficitKcal === profile.plan.deficitKcal) ?? options.find((o) => o.recommended) ?? options[0];
  const [picked, setPicked] = useState<Pace | undefined>(current?.pace);
  const number = (n: number) => formatNumber(n, lang);
  const badge = (o: PlanOption): { label: string; tone: BadgeTone } => {
    if (o.recommended) return { label: t('pace.recommended'), tone: 'solid' };
    return o.pace === 'fast' ? { label: t('pace.hardest'), tone: 'leave' } : { label: t('pace.easiest'), tone: 'info' };
  };
  const ways = {
    from: formatTrimmed(profile.weightKg10 / 10, lang),
    to: formatTrimmed((profile.targetKg10 ?? 0) / 10, lang),
  };
  // In lb the sentences carry the unit with the number (no Turkish ending after "lb").
  const { t: tp } = useTranslation('profile');
  const imperial = profile.units === 'imperial';
  const subtitle = imperial
    ? tp(`imperial.ways${options.length}`, {
        from: formatWeight(profile.weightKg10, 'imperial', lang),
        to: formatWeight(profile.targetKg10 ?? 0, 'imperial', lang, true),
      })
    : t(profile.goal === 'gain' ? 'pace.ways.gain' : `pace.ways.lose${options.length}`, ways);
  const perDay = (o: PlanOption) =>
    imperial
      ? tp('imperial.perDay', {
          kcal: number(o.kcal),
          weight: `${formatNumber(kgToLb(o.weeklyKg ?? 0), lang, 1)}\u00a0lb`,
        })
      : t('pace.perDay', {
          kcal: number(o.kcal),
          kg: formatTrimmed(o.weeklyKg ?? 0, lang),
        });
  // Board 10's footnote; with a health condition the restricted limit (board 84).
  const gain = profile.goal === 'gain';
  const restricted = !gain && profile.healthConditions.length > 0;
  let footnote = t('pace.safety', {
    deficit: number(PARAMS.maxDeficitKcal),
    intake: number(PARAMS.minIntakeKcal[profile.sex]),
  });
  if (gain)
    footnote = t('pace.gainSafety', {
      surplus: number(PARAMS.gainPaceKcal.balanced),
    });
  else if (restricted)
    footnote = t('pace.restrictedSafety', {
      deficit: number(PARAMS.restrictedMaxDeficitKcal),
    });
  return (
    <Question {...frame} disabled={!picked} onSave={() => picked && void save({ pace: picked })} headerGap={space.x3}>
      <View style={styles.paceBlock}>
        <ScreenTitle title={t('pace.title')} subtitle={subtitle} />
        <View style={styles.options}>
          {options.map((o) => (
            <OptionCard
              key={o.pace}
              title={t(`pace.names.${o.pace}`)}
              badge={badge(o)}
              figure={t('pace.days', { days: number(o.days ?? 0) })}
              detail={t('pace.targetDate', {
                date: o.targetDate ? formatLongDate(o.targetDate, lang) : '',
              })}
              note={perDay(o)}
              selected={o.pace === picked}
              onPress={() => setPicked(o.pace)}
            />
          ))}
        </View>
        <Text style={styles.fine}>{footnote}</Text>
      </View>
    </Question>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  blocks: { gap: space.xxl },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.lg,
    minHeight: 54,
  },
  label: { ...typography.row, color: colors.text },
  // No line height: on iOS it pushes a one-line input's text below the label's baseline.
  nameInput: {
    fontFamily: fontFamily[400],
    fontSize: 15,
    width: NAME_WIDTH,
    minHeight: 44,
    padding: 0,
    textAlign: 'right',
    color: colors.textMuted,
  },
  note: {
    ...typography.note,
    lineHeight: 19.5,
    paddingHorizontal: space.xs,
    color: colors.textMuted,
  },
  paceBlock: { gap: space.x3 },
  dateBlock: { gap: space.ml },
  options: { gap: space.ml },
  error: { ...typography.noteStrong, color: colors.carbsInk },
  warning: { ...typography.noteStrong, color: colors.carbsInk },
  dateRow: { flexDirection: 'row', gap: space.ml },
  pickList: { height: PICK_HEIGHT },
  pickContent: { gap: space.ml },
  targetBlock: { gap: 32 },
  targetCard: {
    gap: space.sm,
    padding: space.xxl,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.panel,
    backgroundColor: colors.card,
  },
  targetTitle: {
    fontFamily: fontFamily[700],
    fontSize: 18,
    lineHeight: 22.5,
    letterSpacing: -0.18,
    color: colors.text,
  },
  targetText: {
    ...typography.bodySmall,
    lineHeight: 21,
    color: colors.textMuted,
  },
  accent: { color: colors.accentInk },
  noteBox: {
    marginTop: space.xs,
    paddingVertical: space.xl,
    paddingHorizontal: space.xxl,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.control,
    backgroundColor: colors.card,
  },
  noteBoxText: {
    ...typography.note,
    lineHeight: 19.5,
    color: colors.dialogText,
  },
  fine: { ...typography.fine, color: colors.textMuted },
});
