// Run from the project root: deno test -A mobile/src/
import { equal, ok } from 'node:assert/strict';

import { easeOut, enterDelay, motion, tweenAt } from './motion.ts';

Deno.test('the motion values are those of D131', () => {
  equal(motion.press.duration, 120);
  equal(motion.press.scale, 0.97);
  equal(motion.enter.duration, 220);
  equal(motion.enter.rise, 8);
  equal(motion.enter.stagger, 40);
  equal(motion.enter.staggered, 6);
  equal(motion.progress.duration, 600);
  equal(motion.success.duration, 300);
});

Deno.test('ease-out starts at 0, ends at 1 and slows down', () => {
  equal(easeOut(0), 0);
  equal(easeOut(1), 1);
  ok(easeOut(0.5) > 0.5);
});

Deno.test('a list is staggered by 40 ms for at most 6 items', () => {
  equal(enterDelay(0), 0);
  equal(enterDelay(1), 40);
  equal(enterDelay(5), 200);
  equal(enterDelay(6), 200);
  equal(enterDelay(20), 200);
});

Deno.test('a moving number ends on exactly the target', () => {
  const duration = motion.progress.duration;
  // The story day: 1.280 kcal eaten, then a 480 kcal dinner logged.
  equal(tweenAt(1280, 1760, duration, duration), 1760);
  equal(tweenAt(1280, 1760, duration * 3, duration), 1760);
  // From zero on the first load, to the rules' target of 2.050.
  equal(tweenAt(0, 2050, duration, duration), 2050);
  // A value no float sum would land on by itself.
  equal(tweenAt(0.1, 770.3, duration, duration), 770.3);
  // Down as well as up (a meal deleted).
  equal(tweenAt(1760, 1280, duration, duration), 1280);
});

Deno.test('a moving number stays between the two values on the way', () => {
  const duration = motion.progress.duration;
  let before = 1280;
  for (let elapsed = 0; elapsed < duration; elapsed += 16) {
    const value = tweenAt(1280, 1760, elapsed, duration);
    ok(value >= before && value <= 1760, `${value} at ${elapsed} ms`);
    before = value;
  }
  equal(tweenAt(1280, 1760, 0, duration), 1280);
});

Deno.test('with Reduce Motion (no duration) the end value is there at once', () => {
  equal(tweenAt(0, 2050, 0, 0), 2050);
  equal(tweenAt(1280, 1760, 0, 0), 1760);
});
