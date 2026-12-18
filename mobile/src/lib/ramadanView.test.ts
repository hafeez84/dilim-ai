// Run from the project root: deno test -A mobile/src/
import { equal } from 'node:assert/strict';

import { asksDoctorFirst } from './ramadanView.ts';

Deno.test('D80: the doctor-first question is for a user with a health condition switching the mode on', () => {
  equal(asksDoctorFirst(['diabetes'], true), true);
  equal(asksDoctorFirst(['pregnancy_breastfeeding', 'thyroid'], true), true);
  equal(asksDoctorFirst(['diabetes'], false), false); // switching off never asks
  equal(asksDoctorFirst([], true), false); // the reference user
});
