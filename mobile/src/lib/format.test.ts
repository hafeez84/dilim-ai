// Run from the project root: deno test -A mobile/src/
import { equal, throws } from 'node:assert/strict';

import {
  cmToFeetInches,
  feetInchesToCm,
  formatLongDate,
  formatNumber,
  formatShortDate,
  formatWeekdayDate,
  kgToLb,
  lbToKg,
} from './format.ts';

Deno.test('formatNumber: thousands separator and decimal mark per language', () => {
  // Reference user (spec.md): 92,0 kg; 1.600 and 2.050 kcal.
  equal(formatNumber(92, 'tr', 1), '92,0');
  equal(formatNumber(1600, 'tr'), '1.600');
  equal(formatNumber(2050, 'tr'), '2.050');
  equal(formatNumber(92, 'de', 1), '92,0');
  equal(formatNumber(1600, 'de'), '1.600');
  equal(formatNumber(92, 'en', 1), '92.0');
  equal(formatNumber(1600, 'en'), '1,600');
  equal(formatNumber(2050, 'en'), '2,050');

  equal(formatNumber(999, 'tr'), '999');
  equal(formatNumber(1234567.891, 'tr', 2), '1.234.567,89');
  equal(formatNumber(1234567.891, 'en', 2), '1,234,567.89');
  equal(formatNumber(1234567.891, 'de', 2), '1.234.567,89');
  equal(formatNumber(849.99, 'tr', 2), '849,99');
  equal(formatNumber(0.25, 'tr', 2), '0,25');
  equal(formatNumber(90.94, 'tr', 1), '90,9');
  equal(formatNumber(1599.6, 'tr'), '1.600');
  equal(formatNumber(-1.1, 'tr', 1), '-1,1');
  equal(formatNumber(-1100, 'en'), '-1,100');
  equal(formatNumber(-0.04, 'tr', 1), '0,0');
  equal(formatNumber(0, 'en'), '0');
});

Deno.test('formatLongDate', () => {
  equal(formatLongDate('2027-06-03', 'tr'), '3 Haziran 2027');
  equal(formatLongDate('2027-06-03', 'en'), '3 June 2027');
  equal(formatLongDate('2027-06-03', 'de'), '3. Juni 2027');
  equal(formatLongDate('2027-03-20', 'tr'), '20 Mart 2027');
  equal(formatLongDate('2027-11-18', 'tr'), '18 Kasım 2027');
  equal(formatLongDate('2027-03-20', 'de'), '20. März 2027');
  equal(formatLongDate('2026-12-17', 'en'), '17 December 2026');
});

Deno.test('formatWeekdayDate', () => {
  // Story day: Monday 28 December 2026. Plan start: Thursday 17 December 2026.
  equal(formatWeekdayDate('2026-12-28', 'tr'), 'Pazartesi, 28 Aralık');
  equal(formatWeekdayDate('2026-12-28', 'en'), 'Monday, 28 December');
  equal(formatWeekdayDate('2026-12-28', 'de'), 'Montag, 28. Dezember');
  equal(formatWeekdayDate('2026-12-17', 'tr'), 'Perşembe, 17 Aralık');
  equal(formatWeekdayDate('2026-12-17', 'en'), 'Thursday, 17 December');
  equal(formatWeekdayDate('2026-12-17', 'de'), 'Donnerstag, 17. Dezember');
  // Leap day and the turn of the year.
  equal(formatWeekdayDate('2028-02-29', 'tr'), 'Salı, 29 Şubat');
  equal(formatWeekdayDate('2027-01-03', 'en'), 'Sunday, 3 January');
  equal(formatWeekdayDate('2027-01-02', 'de'), 'Samstag, 2. Januar');
});

Deno.test('formatShortDate', () => {
  equal(formatShortDate('2026-12-28', 'tr'), '28 Ara');
  equal(formatShortDate('2026-12-28', 'en'), '28 Dec');
  equal(formatShortDate('2026-12-28', 'de'), '28. Dez.');
  equal(formatShortDate('2027-08-01', 'tr'), '1 Ağu');
  equal(formatShortDate('2027-05-09', 'de'), '9. Mai');
});

Deno.test('dates reject anything but YYYY-MM-DD', () => {
  throws(() => formatLongDate('2026-12-28T10:00:00Z', 'tr'));
  throws(() => formatShortDate('28.12.2026', 'tr'));
  throws(() => formatWeekdayDate('2026-13-01', 'en'));
  throws(() => formatWeekdayDate('2026-02-30', 'en'));
});

Deno.test('kg and lb, to one decimal', () => {
  equal(kgToLb(92), 202.8);
  equal(kgToLb(80), 176.4);
  equal(kgToLb(90.9), 200.4);
  equal(lbToKg(202.8), 92);
  equal(lbToKg(176.4), 80);
  equal(lbToKg(150), 68);
  equal(formatNumber(kgToLb(92), 'en', 1), '202.8');
});

Deno.test('cm and feet with inches, to whole units', () => {
  // 178 cm is 70.08 in.
  const height = cmToFeetInches(178);
  equal(height.feet, 5);
  equal(height.inches, 10);
  equal(feetInchesToCm(5, 10), 178);
  // 182.5 cm is 71.85 in: rounds up to 6 ft 0 in, never 5 ft 12 in.
  const tall = cmToFeetInches(182.5);
  equal(tall.feet, 6);
  equal(tall.inches, 0);
  equal(feetInchesToCm(6, 0), 183);
  equal(cmToFeetInches(152.4).feet, 5);
  equal(cmToFeetInches(152.4).inches, 0);
});
