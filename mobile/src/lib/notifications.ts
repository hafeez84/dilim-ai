// The reminders of FR-040 as local notifications on the phone, from profiles.meal_times and
// profiles.reminders, and the push token (profiles.expo_push_token). Which reminders are due is
// decided in reminderPlan.ts; this file only hands them to the phone. Nothing is scheduled without
// the system's permission, which only board 15 asks for (FR-041).
import * as Notifications from 'expo-notifications';
import { router, type Href } from 'expo-router';
import { useEffect } from 'react';
import { getI18n } from 'react-i18next';

import { PRE_MEAL_MINUTES, reminderPlan, type MealTimes, type Reminder, type ReminderKind, type Reminders, type Trigger } from './reminderPlan';
import { supabase } from './supabase';

// A reminder that arrives while the app is open still shows.
Notifications.setNotificationHandler({
  handleNotification: () => Promise.resolve({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

/** Where a tap on a reminder leads. */
const destination: Record<ReminderKind, Href> = {
  pre_meal: '/scan',
  missed_meal: '/scan',
  weigh_in: '/', // the weigh-in screen comes with T096
  evening: '/dietitian', // the evening summary is written into the chat (contracts/agent.md)
  water: '/', // the water screen comes with T112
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
      return { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour, minute };
    case 'weekly':
      return { type: Notifications.SchedulableTriggerInputTypes.WEEKLY, weekday: t.weekday, hour, minute };
    case 'once': {
      const [y = 0, m = 1, d = 1] = t.date.split('-').map(Number);
      return { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(y, m - 1, d, hour, minute) };
    }
  }
}

/** The text in the app's language (reminders.json). */
function body(r: Reminder): string {
  const t = getI18n().getFixedT(null, 'reminders');
  return t(r.slot ? `notification.${r.kind}.${r.slot}` : `notification.${r.kind}`, { minutes: PRE_MEAL_MINUTES });
}

type ProfileRow = { meal_times: MealTimes; reminders: Reminders; expo_push_token: string | null };

async function schedule(): Promise<void> {
  const { data } = await supabase.auth.getSession();
  const userId = data.session?.user.id;
  if (!userId) return;
  const { today, now } = phoneClock();
  // Read first: without a connection the reminders already scheduled stay.
  const [profile, meals] = await Promise.all([
    supabase.from('profiles').select('meal_times, reminders, expo_push_token').eq('id', userId).single().overrideTypes<ProfileRow, { merge: false }>(),
    supabase.from('meals').select('slot').eq('local_date', today).overrideTypes<{ slot: string }[], { merge: false }>(),
  ]);
  if (profile.error) throw profile.error;
  if (meals.error) throw meals.error;

  await Notifications.cancelAllScheduledNotificationsAsync();
  if (!(await Notifications.getPermissionsAsync()).granted) return;
  const plan = reminderPlan({
    reminders: profile.data.reminders,
    mealTimes: profile.data.meal_times,
    today,
    now,
    loggedToday: meals.data.map((m) => m.slot),
  });
  for (const r of plan) {
    await Notifications.scheduleNotificationAsync({
      identifier: r.id,
      content: { body: body(r), data: { kind: r.kind }, sound: 'default' },
      trigger: trigger(r.trigger),
    });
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
  const { granted } = await Notifications.requestPermissionsAsync();
  if (granted) void rescheduleReminders().catch(() => undefined);
  return granted;
}

function open(response: Notifications.NotificationResponse | null) {
  const kind = response?.notification.request.content.data?.kind;
  if (typeof kind !== 'string' || !(kind in destination)) return;
  Notifications.clearLastNotificationResponse();
  router.push(destination[kind as ReminderKind]);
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
    return () => subscription.remove();
  }, [planSaved]);
}
