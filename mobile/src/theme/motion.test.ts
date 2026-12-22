// Run from the project root: deno test -A mobile/src/
import { equal, ok } from "node:assert/strict";

import { blinkAfter, burstDots, easeOut, enterDelay, motion, tweenAt } from "./motion.ts";

Deno.test("the motion values are those of D131", () => {
  equal(motion.press.duration, 120);
  equal(motion.press.scale, 0.97);
  equal(motion.enter.duration, 220);
  equal(motion.enter.rise, 8);
  equal(motion.enter.stagger, 40);
  equal(motion.enter.staggered, 6);
  equal(motion.progress.duration, 600);
  equal(motion.success.duration, 300);
});

Deno.test("ease-out starts at 0, ends at 1 and slows down", () => {
  equal(easeOut(0), 0);
  equal(easeOut(1), 1);
  ok(easeOut(0.5) > 0.5);
});

Deno.test("a list is staggered by 40 ms for at most 6 items", () => {
  equal(enterDelay(0), 0);
  equal(enterDelay(1), 40);
  equal(enterDelay(5), 200);
  equal(enterDelay(6), 200);
  equal(enterDelay(20), 200);
});

Deno.test("a moving number ends on exactly the target", () => {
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

Deno.test("a moving number stays between the two values on the way", () => {
  const duration = motion.progress.duration;
  let before = 1280;
  for (let elapsed = 0; elapsed < duration; elapsed += 16) {
    const value = tweenAt(1280, 1760, elapsed, duration);
    ok(value >= before && value <= 1760, `${value} at ${elapsed} ms`);
    before = value;
  }
  equal(tweenAt(1280, 1760, 0, duration), 1280);
});

Deno.test("with Reduce Motion (no duration) the end value is there at once", () => {
  equal(tweenAt(0, 2050, 0, 0), 2050);
  equal(tweenAt(1280, 1760, 0, 0), 1760);
});

Deno.test("the sign-up character blinks every 3 to 5 s, eyes shut about 120 ms (D132)", () => {
  equal(blinkAfter(0), 3000);
  equal(blinkAfter(1), 5000);
  for (const random of [0.001, 0.25, 0.5, 0.75, 0.999]) {
    const after = blinkAfter(random);
    ok(after >= 3000 && after <= 5000, `${after} ms`);
  }
  // Out-of-range input still lands inside the interval.
  equal(blinkAfter(-1), 3000);
  equal(blinkAfter(2), 5000);
  equal(motion.character.blink.shut, 120);
});

Deno.test("a hop rises about 6 points and lands in 300 ms, happy for about 700 ms (D132)", () => {
  equal(motion.character.hop.duration, 300);
  equal(motion.character.hop.rise, 6);
  equal(motion.character.hop.happy, 700);
  ok(motion.character.hop.happy > motion.character.hop.duration);
});

Deno.test("the welcome sequence is over within about 1.4 s (D132)", () => {
  const w = motion.welcome;
  const ends = [
    motion.character.drop.duration + 2 * motion.character.drop.bounceDuration,
    w.rows + 3 * w.rowStep + w.chip + motion.success.duration,
    w.headline + motion.enter.duration,
    w.text + motion.enter.duration,
    w.actions + motion.enter.duration,
  ];
  ok(Math.max(...ends) <= 1400, `${Math.max(...ends)} ms`);
  // In order: the mark, the card's rows, then the headline, the texts and the buttons.
  ok(w.rows < w.headline && w.headline <= w.text && w.text <= w.actions);
});

Deno.test("plan ready: about ten dots burst once in about 900 ms (D132)", () => {
  equal(motion.burst.count, 10);
  equal(motion.burst.duration, 900);
  const p = motion.planReady;
  // All of it within about a second of the screen opening: nothing waits on it.
  ok(p.start + p.button + motion.enter.duration <= 1000);
  ok(p.start + p.burst + motion.burst.duration <= 1400);
});

Deno.test("the burst dots are the same for the same count: no randomness in render", () => {
  const a = burstDots(10);
  const b = burstDots(10);
  equal(a.length, 10);
  equal(JSON.stringify(a), JSON.stringify(b));
  // Every one moving outwards, in the four colours in turn, below, left of and above the character.
  for (const [i, dot] of a.entries()) {
    const distance = Math.hypot(dot.x, dot.y);
    ok(
      distance >= motion.burst.near - 0.001 && distance <= motion.burst.far + 0.001,
      `${distance}`,
    );
    equal(dot.tone, i % 4);
  }
  ok(a.some((d) => d.x < 0) && a.some((d) => d.y > 0) && a.some((d) => d.y < 0));
  // Board 18: the 56-point character is in the top right corner of the scrolling area, 16 points
  // below its top: no dot may fly past its right edge or above that top, where it would be cut off.
  const half = 56 / 2;
  const r = motion.burst.dot / 2;
  for (const dot of a) {
    ok(dot.x + r <= half, `x ${dot.x}`);
    ok(dot.y - r >= -(half + 16), `y ${dot.y}`);
  }
  equal(burstDots(0).length, 0);
});

Deno.test("the plan ready numbers count up to exactly the rules' numbers", () => {
  const duration = motion.progress.duration;
  // Board 18: 2.050 kcal, 140 g protein, 220 g carbohydrate, 68 g fat.
  for (const value of [2050, 140, 220, 68]) {
    equal(Math.round(tweenAt(0, value, duration, duration)), value);
    ok(Math.round(tweenAt(0, value, duration / 2, duration)) < value);
  }
});
