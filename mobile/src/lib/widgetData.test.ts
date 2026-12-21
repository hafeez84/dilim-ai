// Run from the project root: deno test -A mobile/src/
import { deepEqual } from 'node:assert/strict';

import { PARAMS } from '../../../supabase/functions/_shared/rules.ts';
import { widgetData, widgetProps, type DaySummary } from './widgetData.ts';

/** Deniz on the boards' story day (28 December 2026), as Today's summary gives it: 2,050 kcal
 * target, 1,280 eaten, 770 left, dinner next at 19:30 with a 650 kcal budget - boards 21 and 66. */
const storyDay: DaySummary = {
  date: '2026-12-28',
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
    next: { slot: 'dinner', time: '19:30', budget: 650 },
  });
});

Deno.test('no next meal once every meal is logged', () => {
  deepEqual(widgetData({ ...storyDay, next: null }, clock), { left: 770, next: null });
});

Deno.test("left is Today's own: 0 once the target is passed", () => {
  deepEqual(widgetData({ ...storyDay, left: 0 }, clock), { left: 0, next: storyDay.next });
});

Deno.test("the next meal is dropped once its window has passed (rules.md's slotOpenMinutes)", () => {
  const close = dinner + PARAMS.slotOpenMinutes;
  deepEqual(widgetData(storyDay, { ...clock, time: at(close) }).next?.slot, 'dinner');
  deepEqual(widgetData(storyDay, { ...clock, time: at(close + 1) }).next, null);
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
    meal: 'widget.next {"meal":"widget.meals.dinner","time":"19:30"}',
    budget: 'widget.budget {"kcal":"#650"}',
    snap: 'widget.snap',
    name: 'Dilim AI',
    todayUrl: 'dilimai:///',
    cameraUrl: 'dilimai:///scan',
  });
});

Deno.test('the evening snack is named without a time', () => {
  const data = { left: 120, next: { slot: 'evening_snack', budget: 120 } };
  deepEqual(widgetProps(data, text, number, app).meal, 'widget.nextNoTime {"meal":"widget.meals.evening_snack"}');
});

Deno.test('no next meal: the calories left and the camera, no meal or budget', () => {
  const props = widgetProps({ left: 0, next: null }, text, number, app);
  deepEqual([props.left, props.meal, props.budget, props.snap], ['#0', '', '', 'widget.snap']);
});

Deno.test('signed out or no plan: the empty widget has no number, only the name, and opens the app', () => {
  deepEqual(widgetProps(null, text, number, app), {
    left: '',
    leftLabel: '',
    meal: '',
    budget: '',
    snap: '',
    name: 'Dilim AI',
    todayUrl: 'dilimai:///',
    cameraUrl: 'dilimai:///',
  });
});
