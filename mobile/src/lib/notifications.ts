// The reminders of FR-040 as local notifications on the phone, from profiles.meal_times and
// profiles.reminders, and the push token (profiles.expo_push_token). Which reminders are due is
// decided in reminderPlan.ts; this file only hands them to the phone. In Ramadan mode (FR-110, D78)
// the plan takes the city's imsak and iftar of the next days. Nothing is scheduled without the
// system's permission, which only board 15 asks for (FR-041). Each text speaks in the user's tone
// (D147, notificationText.ts). The move reminder (D146, movePlan.ts) is planned here too.
//
// What fires when (D146). Neither platform lets the app read steps on its own at a set time without
// a background task (iOS runs those when it chooses and keeps HealthKit locked while the phone is
// locked), so the move reminders are ordinary local notifications for today only, at most two,
// planned from the last two hours of steps every time the app starts or comes to the front: after
// movement the next is two hours later, without movement at the next allowed minute. Between two
// runs of the app the phone does not look at steps, so a reminder planned at 11:00 also goes off if
// the user walked at 10:30 without opening the app; the next opening moves it. Tomorrow's come only
// once the app runs tomorrow. The same on iOS and Android.
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { router, type Href } from 'expo-router';
import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';
import { getI18n } from 'react-i18next';

import { getHealthProvider, isHealthConnected } from './health';
import { MOVE_WINDOW_MINUTES, moveReminderTimes } from './movePlan';
import { notificationKey, notificationTone, type Sex, type Tone, type ToneSetting } from './notificationText';
import { fastTimes } from './ramadan';
import { DAYS_AHEAD, PRE_MEAL_MINUTES, reminderPlan, type MealTimes, type Reminder, type ReminderKind, type Reminders, type Trigger } from './reminderPlan';
import { addDays, ramadanMealTimes, RAMADAN_DAY } from './rules';
import { supabase } from './supabase';

// A reminder that arrives while the app is open still shows.
Notifications.setNotificationHandler({
  handleNotification: () => Promise.resolve({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

/** The Android channel of every reminder (D98): Android 8 shows nothing without one, and
 * Android 13 asks for the permission only once one exists. Its name is in the app's language. */
const CHANNEL = 'reminders';

async function ensureChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  // Creating it again with the same id is harmless: Android keeps the channel, and only its
  // name and description can change afterwards.
  await Notifications.setNotificationChannelAsync(CHANNEL, {
    name: getI18n().getFixedT(null, 'reminders')('channel'),
    importance: AndroidImportance.HIGH,
  });
}

type NotificationKind = ReminderKind | 'move';

/** Where a tap on a reminder leads. */
const destination: Record<NotificationKind, Href> = {
  pre_meal: '/scan',
  missed_meal: '/scan',
  weigh_in: '/weigh-in',
  evening: '/dietitian', // the evening summary is written into the chat (contracts/agent.md)
  water: '/water', // board 53
  move: '/', // board 154: Today
};

const pad = (n: number) => String(n).padStart(2, '0');

/** The phone's date and time: notifications go off on the phone's clock. */
function phoneClock() {
  const d = new Date();
  return { today: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, now: `${pad(d.getHours())}:${pad(d.getMinutes())}` };
}

function trigger(t: Trigger): Notifications.SchedulableNotificationTriggerInput {
  const [hour = 0, minute = 0] = t.time.split(':').map(Number);
  switch (t.repeat) {
    case 'daily':
      return { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour, minute, channelId: CHANNEL };
    case 'weekly':
      return { type: Notifications.SchedulableTriggerInputTypes.WEEKLY, weekday: t.weekday, hour, minute, channelId: CHANNEL };
    case 'once': {
      const [y = 0, m = 1, d = 1] = t.date.split('-').map(Number);
      return { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(y, m - 1, d, hour, minute), channelId: CHANNEL };
    }
  }
}

/** The text in the app's language and the user's tone (reminders.json; the fasting day's meals in
 * ramadan.json, which has the neutral line only). */
function body(kind: NotificationKind, slot: Reminder['slot'], tone: Tone): string {
  const ramadan = RAMADAN_DAY.some((s) => s === slot);
  const t = getI18n().getFixedT(null, ramadan ? 'ramadan' : 'reminders');
  return t(notificationKey(kind, slot, ramadan ? 'neutral' : tone), { minutes: PRE_MEAL_MINUTES });
}

type ProfileRow = {
  meal_times: MealTimes;
  reminders: Reminders;
  expo_push_token: string | null;
  ramadan_mode: boolean;
  city: string | null;
  sex: Sex;
  notification_tone: ToneSetting;
};

const movePlannedKey = (userId: string) => `move:planned:${userId}`;

/** Steps of the last two hours, or null when they cannot be read. */
async function recentSteps(): Promise<number | null> {
  const provider = await getHealthProvider();
  const end = new Date();
  return provider ? provider.steps(new Date(end.getTime() - MOVE_WINDOW_MINUTES * 60_000), end).catch(() => null) : null;
}

/** Today's move reminders (D146), after every other reminder was cancelled and scheduled again.
 * Only with health data connected; the times already passed of today's last plan count as sent. */
async function scheduleMove(userId: string, mealTimes: readonly string[], today: string, now: string, tone: Tone) {
  if (!(await isHealthConnected(userId))) return;
  let sentToday: string[] = [];
  try {
    const planned = JSON.parse((await AsyncStorage.getItem(movePlannedKey(userId))) ?? 'null') as { date: string; times: string[] } | null;
    if (planned?.date === today) sentToday = planned.times.filter((time) => time <= now);
  } catch {
    // nothing readable: none sent today
  }
  const times = moveReminderTimes({ mealTimes, now, steps: await recentSteps(), sentToday });
  for (const time of times) {
    await Notifications.scheduleNotificationAsync({
      identifier: `move:${today}:${time}`,
      content: { body: body('move', undefined, tone), data: { kind: 'move' }, sound: 'default' },
      trigger: trigger({ repeat: 'once', date: today, time }),
    });
  }
  await AsyncStorage.setItem(movePlannedKey(userId), JSON.stringify({ date: today, times: [...sentToday, ...times] }));
}

async function schedule(): Promise<void> {
  const { data } = await supabase.auth.getSession();
  const userId = data.session?.user.id;
  if (!userId) return;
  await ensureChannel();
  const { today, now } = phoneClock();
  // Read first: without a connection the reminders already scheduled stay.
  const [profile, meals] = await Promise.all([
    supabase.from('profiles').select('meal_times, reminders, expo_push_token, ramadan_mode, city, sex, notification_tone').eq('id', userId).single().overrideTypes<ProfileRow, { merge: false }>(),
    supabase.from('meals').select('slot').eq('local_date', today).overrideTypes<{ slot: string }[], { merge: false }>(),
  ]);
  if (profile.error) throw profile.error;
  if (meals.error) throw meals.error;
  // Ramadan mode: each day's meal times from the city's imsak and iftar; a day without them gets
  // no meal reminder (D78).
  const fast = profile.data.ramadan_mode ? await fastTimes(profile.data.city, today, DAYS_AHEAD) : null;
  const ramadan = fast
    ? Array.from({ length: DAYS_AHEAD }, (_, day) => {
        const date = addDays(today, day);
        const times = fast.get(date);
        return { date, times: times ? ramadanMealTimes(times) : null };
      })
    : undefined;

  await Notifications.cancelAllScheduledNotificationsAsync();
  if (!(await Notifications.getPermissionsAsync()).granted) return;
  const plan = reminderPlan({
    reminders: profile.data.reminders,
    mealTimes: profile.data.meal_times,
    today,
    now,
    loggedToday: meals.data.map((m) => m.slot),
    ramadan,
  });
  const tone = notificationTone(profile.data.sex, profile.data.notification_tone, getI18n().language);
  for (const r of plan) {
    await Notifications.scheduleNotificationAsync({
      identifier: r.id,
      content: { body: body(r.kind, r.slot, tone), data: { kind: r.kind }, sound: 'default' },
      trigger: trigger(r.trigger),
    });
  }
  if (profile.data.reminders.move) {
    // In Ramadan mode today's sahur, iftar and evening snack are the meals; none without the city's times.
    const todayTimes = ramadan ? Object.values(ramadan[0]?.times ?? {}) : Object.values(profile.data.meal_times);
    await scheduleMove(userId, todayTimes, today, now, tone);
  }
  await storePushToken(userId, profile.data.expo_push_token);
}

/** For the server's pushes (D38). The token needs the project ID of the Expo push service, which
 * does not exist yet, and a simulator may have none: then nothing is stored and the next start tries again. */
async function storePushToken(userId: string, stored: string | null) {
  try {
    const { data: token } = await Notifications.getExpoPushTokenAsync();
    if (token !== stored) await supabase.from('profiles').update({ expo_push_token: token }).eq('id', userId);
  } catch {
    // no token to store
  }
}

let running: Promise<void> = Promise.resolve();

/** Schedules every reminder again from the profile and today's meals; one run at a time. Call it
 * after the meal times or switches changed. */
export function rescheduleReminders(): Promise<void> {
  running = running.catch(() => undefined).then(schedule);
  return running;
}

/** A meal was logged: its missed-meal question of that day is not asked. */
export function mealLogged(slot: string, date: string) {
  void Notifications.cancelScheduledNotificationAsync(`missed_meal:${slot}:${date}`).catch(() => undefined);
}

/** A meal was deleted: its missed-meal question comes back if its time has not passed. */
export function mealDeleted() {
  void rescheduleReminders().catch(() => undefined);
}

/** The system's dialog (board 73). True when notifications are allowed; the reminders are then
 * scheduled at once. */
export async function askPermission(): Promise<boolean> {
  await ensureChannel(); // Android 13 shows the popup only once a channel exists
  const { granted } = await Notifications.requestPermissionsAsync();
  if (granted) void rescheduleReminders().catch(() => undefined);
  return granted;
}

/** True once the user has answered the system's dialog (the onboarding asks it: board 15). */
export async function permissionAnswered(): Promise<boolean> {
  return (await Notifications.getPermissionsAsync()).status !== Notifications.PermissionStatus.UNDETERMINED;
}

function open(response: Notifications.NotificationResponse | null) {
  const kind = response?.notification.request.content.data?.kind;
  if (typeof kind !== 'string' || !(kind in destination)) return;
  Notifications.clearLastNotificationResponse();
  router.push(destination[kind as NotificationKind]);
}

/** In the root layout: for a signed-in user with a plan, the reminders are scheduled at every start
 * and a tap on one opens its screen; signing out removes them. */
export function useReminders(planSaved: boolean) {
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') void Notifications.cancelAllScheduledNotificationsAsync();
    });
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!planSaved) return;
    void rescheduleReminders().catch(() => undefined); // no connection: the last schedule stays
    open(Notifications.getLastNotificationResponse()); // the tap that started the app
    const subscription = Notifications.addNotificationResponseReceivedListener(open);
    // Back in front: the move reminders are planned again from the latest steps (D146).
    const front = AppState.addEventListener('change', (state) => {
      if (state === 'active') void rescheduleReminders().catch(() => undefined);
    });
    return () => {
      subscription.remove();
      front.remove();
    };
  }, [planSaved]);
}

/** Boards 58, 156 and 157: switches the move reminder in profiles.reminders and plans the
 * reminders again. False when it was not saved. */
export async function saveMoveReminder(userId: string, on: boolean): Promise<boolean> {
  const { data, error } = await supabase.from('profiles').select('reminders').eq('id', userId).single().overrideTypes<{ reminders: Reminders }, { merge: false }>();
  if (error) return false;
  const saved = await supabase.from('profiles').update({ reminders: { ...data.reminders, move: on } }).eq('id', userId);
  if (saved.error) return false;
  void rescheduleReminders().catch(() => undefined);
  return true;
}

const moveOfferedKey = (userId: string) => `move:offered:${userId}`;

/** Board 156 is offered once per user on this phone, and not when the reminder is already on.
 * Asking marks it offered. */
export async function takeMoveOffer(userId: string): Promise<boolean> {
  if ((await AsyncStorage.getItem(moveOfferedKey(userId))) === '1') return false;
  await AsyncStorage.setItem(moveOfferedKey(userId), '1');
  const { data } = await supabase.from('profiles').select('reminders').eq('id', userId).single().overrideTypes<{ reminders: Reminders }, { merge: false }>();
  return data?.reminders.move !== true;
}
