// Run from the project root: deno test -A mobile/src/
// The pink look (D148, build-state/light-palette.md "Pink look"): the default from board 02's
// answer, the theme screen's choice over it, and `colors` following the switch.
import { equal } from 'node:assert/strict';

import { accentFor, applyAccent, colors, pills } from './tokens.ts';

Deno.test('the accent follows board 02 until the theme screen chooses one', () => {
  equal(accentFor('female', null), 'pink');
  equal(accentFor('male', null), 'lime');
  equal(accentFor('unspecified', null), 'lime');
  equal(accentFor(undefined, null), 'lime');
  equal(accentFor('female', 'lime'), 'lime');
  equal(accentFor('male', 'pink'), 'pink');
});

Deno.test('colors and pills follow the switch, everything else stays', () => {
  const canvas = colors.canvas;
  const spring = colors.season.spring;
  applyAccent('pink');
  equal(colors.accent, '#F472B6');
  equal(colors.onAccent, '#111412');
  equal(colors.accentInk, '#BE185D');
  equal(colors.accentInkOnSelected, '#BE185D');
  equal(colors.selected, 'rgba(244, 114, 182, 0.18)');
  equal(colors.selectedLine, '#EC4899');
  equal(colors.accentTint, 'rgba(244, 114, 182, 0.14)');
  equal(colors.accentTintLine, 'rgba(236, 72, 153, 0.45)');
  equal(colors.fat, '#8B5CF6');
  equal(colors.fatInk, '#6D28D9');
  equal(colors.fatTint, 'rgba(139, 92, 246, 0.14)');
  equal(pills.all.color, '#BE185D');
  equal(pills.all.background, 'rgba(244, 114, 182, 0.14)');
  equal(pills.leave.color, '#6D28D9');
  equal(pills.leave.background, 'rgba(139, 92, 246, 0.14)');
  equal(colors.markSkin, '#A3E635'); // the mark keeps its lime
  equal(colors.canvas, canvas);
  equal(colors.season.spring, spring);

  applyAccent('lime');
  equal(colors.accent, '#A3E635');
  equal(colors.accentInk, '#4D7C0F');
  equal(colors.accentInkOnSelected, '#3F6212');
  equal(colors.selected, 'rgba(163, 230, 53, 0.18)');
  equal(colors.selectedLine, '#84CC16');
  equal(colors.fat, '#EC4899');
  equal(colors.fatInk, '#BE185D');
  equal(pills.all.color, '#4D7C0F');
  equal(pills.leave.color, '#BE185D');
});
