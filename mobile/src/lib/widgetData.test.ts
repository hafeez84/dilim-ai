// Run from the project root: deno test -A mobile/src/
import { deepEqual } from 'node:assert/strict';

import { PARAMS } from '../../../supabase/functions/_shared/rules.ts';
import { widgetData, widgetProps, type DaySummary } from './widgetData.ts';

/** Deniz on the boards' story day (28 December 2026), as Today's summary gives it: 2,050 kcal
 * target, 1,280 eaten, 770 left, dinner next at 19:30 with a 650 kcal budget - boards 21 and 66. */
const storyDay: DaySummary = {
  date: '2026-12-28',
  eaten: 1280,
  target: 2050,
  left: 770,
  next: { slot: 'dinner', time: '19:30', budget: 650 },
};

const at = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
const dinner = 19 * 60 + 30;
/** The boards' clock, four minutes after dinner's time (Today's `?now=2026-12-28T19:34`). */
const clock = { date: '2026-12-28', time: at(dinner + 4) };

Deno.test('board 66: the calories left and the next meal of the story day', () => {
  deepEqual(widgetData(storyDay, clock), {
    left: 770,
    eaten: 1280,
    share: 1280 / 2050,
    next: { slot: 'dinner', time: '19:30', budget: 650 },
  });
});

Deno.test('no next meal once every meal is logged', () => {
  deepEqual(widgetData({ ...storyDay, next: null }, clock).next, null);
});

Deno.test("left is Today's own: 0 once the target is passed", () => {
  deepEqual(widgetData({ ...storyDay, left: 0 }, clock).left, 0);
});

Deno.test("the next meal is dropped once its window has passed (rules.md's slotOpenMinutes)", () => {
  const close = dinner + PARAMS.slotOpenMinutes;
  deepEqual(widgetData(storyDay, { ...clock, time: at(close) }).next?.slot, 'dinner');
  deepEqual(widgetData(storyDay, { ...clock, time: at(close + 1) }).next, null);
});

Deno.test("the bar's share is Today's eaten over its target, and never passes 1", () => {
  deepEqual(widgetData({ ...storyDay, eaten: 2300, left: 0 }, clock).share, 1);
  deepEqual(widgetData({ ...storyDay, eaten: 0, left: 2050 }, clock).share, 0);
});

Deno.test('a summary of another day has no next meal', () => {
  deepEqual(widgetData(storyDay, { ...clock, date: '2026-12-29' }).next, null);
});

Deno.test('the evening snack has no time and stays open until logged', () => {
  const next = { slot: 'evening_snack', time: '', budget: 120 };
  deepEqual(widgetData({ ...storyDay, next }, { ...clock, time: '23:59' }).next, { slot: 'evening_snack', budget: 120 });
});

// What the app writes for the native widget (targets/widget/): every text already translated and
// every number already formatted, so the widget only places them. The stand-in translator shows
// the key and its values, the stand-in formatter marks the number.
const text = (key: string, vars?: Record<string, string>) => (vars ? `${key} ${JSON.stringify(vars)}` : key);
const number = (n: number) => `#${n}`;
const app = { name: 'Dilim AI', scheme: 'dilimai' };

Deno.test("board 66: the widget's texts for the story day, through the translations", () => {
  deepEqual(widgetProps(widgetData(storyDay, clock), text, number, app), {
    left: '#770',
    leftLabel: 'widget.left',
    eaten: '#1280',
    eatenShort: 'widget.eatenShort',
    leftShort: 'widget.leftShort',
    eatenLine: 'widget.eatenLine {"kcal":"#1280"}',
    leftLine: 'widget.leftLine {"kcal":"#770"}',
    share: 1280 / 2050,
    meal: 'widget.next {"meal":"widget.meals.dinner","time":"19:30"}',
    budget: 'widget.budget {"kcal":"#650"}',
    snap: 'widget.snap',
    name: 'Dilim AI',
    todayUrl: 'dilimai:///',
    cameraUrl: 'dilimai:///scan',
    accent: 'lime',
    line: '',
  });
});

// D158, board 181: the pink look reaches the widget, with the day's playful line.
const pinkDay = { accent: 'pink' as const, date: '2026-12-28' };

Deno.test("board 181: the pink accent reaches the props, with the story day's line", () => {
  const props = widgetProps(widgetData(storyDay, clock), text, number, app, pinkDay);
  deepEqual([props.accent, props.line], ['pink', 'widget.line0']);
});

Deno.test('the playful line is chosen by the day: the same all day, the next one tomorrow, round the five', () => {
  const line = (date: string) => widgetProps(widgetData(storyDay, clock), text, number, app, { accent: 'pink', date }).line;
  deepEqual(line('2026-12-28'), line('2026-12-28'));
  deepEqual(['2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02'].map(line), ['widget.line1', 'widget.line2', 'widget.line3', 'widget.line4', 'widget.line0']);
});

Deno.test('the lime look and the empty widget have no line; the empty widget keeps the accent', () => {
  deepEqual(widgetProps(widgetData(storyDay, clock), text, number, app, { accent: 'lime', date: '2026-12-28' }).line, '');
  const empty = widgetProps(null, text, number, app, pinkDay);
  deepEqual([empty.accent, empty.line], ['pink', '']);
});

Deno.test('the evening snack is named without a time', () => {
  const data = { left: 120, eaten: 1900, share: 0.9, next: { slot: 'evening_snack', budget: 120 } };
  deepEqual(widgetProps(data, text, number, app).meal, 'widget.nextNoTime {"meal":"widget.meals.evening_snack"}');
});

Deno.test('no next meal: the calories left and the camera, no meal or budget', () => {
  const props = widgetProps({ left: 0, eaten: 2100, share: 1, next: null }, text, number, app);
  deepEqual([props.left, props.meal, props.budget, props.snap], ['#0', '', '', 'widget.snap']);
});

Deno.test('signed out or no plan: the empty widget has no number, only the name, and opens the app', () => {
  deepEqual(widgetProps(null, text, number, app), {
    left: '',
    leftLabel: '',
    eaten: '',
    eatenShort: '',
    leftShort: '',
    eatenLine: '',
    leftLine: '',
    share: 0,
    meal: '',
    budget: '',
    snap: '',
    name: 'Dilim AI',
    todayUrl: 'dilimai:///',
    cameraUrl: 'dilimai:///',
    accent: 'lime',
    line: '',
  });
});
