// Run from the project root: deno test -A mobile/src/
import { deepEqual, equal } from 'node:assert/strict';

import {
  accusative,
  ago,
  genitive,
  groupMenuRows,
  initial,
  inviteLink,
  memberLine,
  REPORT_REASONS,
  tokenFrom,
  validComment,
  validDescription,
  validGroupName,
  validPost,
  type ReportReason,
} from './groupsView.ts';

const ZONE = 'Europe/Istanbul';
const NOW = '2026-12-16T12:00:00+03:00';

const age = (createdAt: string | Date, now: string | Date = NOW, lang: 'tr' | 'en' | 'de' = 'tr') =>
  ago(createdAt, now, lang, ZONE);

Deno.test('ago: under a minute is now, then minutes, then hours on the same calendar day', () => {
  equal(age('2026-12-16T11:59:01+03:00'), 'şimdi'); // 59 seconds
  equal(age('2026-12-16T11:59:00+03:00'), '1 dakika önce'); // 60 seconds
  equal(age('2026-12-16T11:55:00+03:00'), '5 dakika önce');
  equal(age('2026-12-16T11:01:00+03:00'), '59 dakika önce');
  equal(age('2026-12-16T11:00:00+03:00'), '1 saat önce'); // 60 minutes
  equal(age('2026-12-16T10:00:00+03:00'), '2 saat önce');
  // 23 hours, still the same calendar day.
  equal(age('2026-12-16T00:00:00+03:00', '2026-12-16T23:00:00+03:00'), '23 saat önce');
});

Deno.test('ago: the previous calendar day is Dün, also when less than 24 hours have passed', () => {
  equal(age('2026-12-15T23:50:00+03:00', '2026-12-16T00:10:00+03:00'), 'Dün');
  equal(age('2026-12-15T20:00:00Z', '2026-12-16T00:10:00+03:00'), 'Dün'); // 23:00 the evening before
  // Same calendar day in the zone, though the UTC day differs: hours, not yesterday.
  equal(age('2026-12-15T22:30:00Z', '2026-12-16T04:30:00+03:00'), '3 saat önce');
});

Deno.test('ago: older than yesterday is the day and month', () => {
  equal(age('2026-12-14T12:00:00+03:00'), '14 Aralık');
  equal(age('2026-12-01T09:00:00+03:00'), '1 Aralık');
});

Deno.test('ago: English', () => {
  equal(age('2026-12-16T11:59:01+03:00', NOW, 'en'), 'now');
  equal(age('2026-12-16T11:59:00+03:00', NOW, 'en'), '1 minute ago');
  equal(age('2026-12-16T11:55:00+03:00', NOW, 'en'), '5 minutes ago');
  equal(age('2026-12-16T11:00:00+03:00', NOW, 'en'), '1 hour ago');
  equal(age('2026-12-16T10:00:00+03:00', NOW, 'en'), '2 hours ago');
  equal(age('2026-12-15T23:50:00+03:00', '2026-12-16T00:10:00+03:00', 'en'), 'Yesterday');
  equal(age('2026-12-14T12:00:00+03:00', NOW, 'en'), '14 December');
});

Deno.test('ago: German', () => {
  equal(age('2026-12-16T11:59:01+03:00', NOW, 'de'), 'jetzt');
  equal(age('2026-12-16T11:59:00+03:00', NOW, 'de'), 'vor 1 Minute');
  equal(age('2026-12-16T11:55:00+03:00', NOW, 'de'), 'vor 5 Minuten');
  equal(age('2026-12-16T11:00:00+03:00', NOW, 'de'), 'vor 1 Stunde');
  equal(age('2026-12-16T10:00:00+03:00', NOW, 'de'), 'vor 2 Stunden');
  equal(age('2026-12-15T23:50:00+03:00', '2026-12-16T00:10:00+03:00', 'de'), 'Gestern');
  equal(age('2026-12-14T12:00:00+03:00', NOW, 'de'), '14. Dezember');
});

Deno.test('ago: takes Date objects as well as ISO strings, and a clock that runs backwards is now', () => {
  equal(age(new Date('2026-12-16T10:00:00+03:00'), new Date(NOW)), '2 saat önce');
  equal(age('2026-12-16T12:01:00+03:00'), 'şimdi');
});

Deno.test('initial: the first letter in upper case with the Turkish i and ı', () => {
  equal(initial('ilker'), 'İ');
  equal(initial('ışık'), 'I');
  equal(initial('Deniz'), 'D');
  equal(initial('ömer'), 'Ö');
  equal(initial('  elif'), 'E');
  equal(initial(null), '?');
  equal(initial(''), '?');
  equal(initial('   '), '?');
});

Deno.test('genitive: vowel harmony of the last vowel, n after a vowel', () => {
  equal(genitive('Elif'), "Elif'in");
  equal(genitive('Murat'), "Murat'ın");
  equal(genitive('Onur'), "Onur'un");
  equal(genitive('Gül'), "Gül'ün");
  // A name ending in a vowel takes the buffer n.
  equal(genitive('Ayşe'), "Ayşe'nin");
  equal(genitive('Ali'), "Ali'nin");
  equal(genitive('Arda'), "Arda'nın");
  equal(genitive('Banu'), "Banu'nun");
  // The last vowel decides, not the first; upper-case I is ı, İ is i (by hand).
  equal(genitive('Işık'), "Işık'ın");
  equal(genitive('İnci'), "İnci'nin");
  // A name without a vowel takes the -in form.
  equal(genitive('Lyn'), "Lyn'in");
});

Deno.test('accusative: vowel harmony of the last vowel, y after a vowel', () => {
  equal(accusative('Elif'), "Elif'i");
  equal(accusative('Murat'), "Murat'ı");
  equal(accusative('Onur'), "Onur'u");
  equal(accusative('Gül'), "Gül'ü");
  equal(accusative('Ayşe'), "Ayşe'yi");
  equal(accusative('Arda'), "Arda'yı");
  equal(accusative('Banu'), "Banu'yu");
  equal(accusative('Işık'), "Işık'ı");
  equal(accusative('İnci'), "İnci'yi");
  equal(accusative('Lyn'), "Lyn'i");
});

Deno.test('inviteLink and tokenFrom: the private group link, and only its own token', () => {
  const token = '0123456789abcdef0123456789abcdef';
  equal(inviteLink(token), `dilimai://groups/join?token=${token}`);
  equal(tokenFrom(inviteLink(token)), token);
  equal(tokenFrom(`dilimai://groups/join?from=share&token=${token}`), token);
  equal(tokenFrom(`dilimai://groups/join?token=${token}&from=share`), token);
  equal(tokenFrom(`dilimai:///groups/join?token=${token}`), token); // some clients drop the host
  equal(tokenFrom(`dilimai://groups/join?token=${token}#top`), token);

  equal(tokenFrom(`dilimai://groups/other?token=${token}`), null); // another path
  equal(tokenFrom(`dilimai://groups/join`), null); // no token
  equal(tokenFrom(`dilimai://groups/join?token=`), null); // empty token
  equal(tokenFrom(`dilimai://groups/join?token=${token.toUpperCase()}`), null); // not lower case
  equal(tokenFrom(`dilimai://groups/join?token=${token.slice(0, 31)}`), null); // 31 characters
  equal(tokenFrom(`dilimai://groups/join?token=${token}0`), null); // 33 characters
  equal(tokenFrom(`dilimai://groups/join?token=${token.slice(0, 31)}g`), null); // not hex
  equal(tokenFrom(`https://dilim.ai/groups/join?token=${token}`), null); // not the app's scheme
});

Deno.test('memberLine: the member count and the description in three languages', () => {
  equal(memberLine(128, 'ilk haftalar, ilk sorular', 'tr'), '128 üye · ilk haftalar, ilk sorular');
  equal(memberLine(128, null, 'tr'), '128 üye');
  equal(memberLine(128, '', 'tr'), '128 üye');
  equal(memberLine(128, '   ', 'tr'), '128 üye');
  equal(memberLine(1, null, 'tr'), '1 üye');

  equal(memberLine(128, 'first weeks, first questions', 'en'), '128 members · first weeks, first questions');
  equal(memberLine(1, null, 'en'), '1 member');
  equal(memberLine(2, null, 'en'), '2 members');

  equal(memberLine(128, 'erste Wochen, erste Fragen', 'de'), '128 Mitglieder · erste Wochen, erste Fragen');
  equal(memberLine(1, null, 'de'), '1 Mitglied');
  equal(memberLine(2, null, 'de'), '2 Mitglieder');

  // The app's own number formatting: 1.600 in Turkish and German, 1,600 in English.
  equal(memberLine(1600, null, 'tr'), '1.600 üye');
  equal(memberLine(1600, null, 'en'), '1,600 members');
  equal(memberLine(1600, null, 'de'), '1.600 Mitglieder');
});

Deno.test('groupMenuRows: share for a private group, then delete for the owner or leave', () => {
  const owner = 'owner-1';
  const member = 'member-1';
  // A public group: a member can only leave.
  deepEqual(groupMenuRows({ is_private: false, owner_id: owner }, member), ['leave']);
  // A private group: the invite link can be shared again, then leave.
  deepEqual(groupMenuRows({ is_private: true, owner_id: owner }, member), ['share', 'leave']);
  // The owner of a private group can delete it instead of leaving.
  deepEqual(groupMenuRows({ is_private: true, owner_id: owner }, owner), ['share', 'delete']);
  // The owner of a public group can delete it too; a group without an owner is left.
  deepEqual(groupMenuRows({ is_private: false, owner_id: owner }, owner), ['delete']);
  deepEqual(groupMenuRows({ is_private: true, owner_id: null }, member), ['share', 'leave']);
});

Deno.test('REPORT_REASONS: board 96 order and the database values', () => {
  deepEqual(REPORT_REASONS, ['harmful_advice', 'harassment', 'spam', 'inappropriate', 'other']);
  const first: ReportReason = REPORT_REASONS[0];
  equal(first, 'harmful_advice');
});

Deno.test('validGroupName: 1 to 40 characters after trimming', () => {
  equal(validGroupName('Ofis ekibi'), true);
  equal(validGroupName('  Ofis ekibi  '), true);
  equal(validGroupName(''), false);
  equal(validGroupName('   '), false);
  equal(validGroupName('a'.repeat(40)), true);
  equal(validGroupName('a'.repeat(41)), false);
  equal(validGroupName(`  ${'a'.repeat(40)}  `), true);
  equal(validGroupName(`  ${'a'.repeat(41)}  `), false);
  // Code points, as char_length counts them: 40 emoji are 80 UTF-16 units.
  equal(validGroupName('😀'.repeat(40)), true);
  equal(validGroupName('😀'.repeat(41)), false);
});

Deno.test('validDescription: empty, or 1 to 100 characters after trimming', () => {
  equal(validDescription(''), true);
  equal(validDescription('   '), true);
  equal(validDescription('ilk haftalar'), true);
  equal(validDescription('a'.repeat(100)), true);
  equal(validDescription('a'.repeat(101)), false);
  equal(validDescription(`  ${'a'.repeat(100)}  `), true);
  equal(validDescription(`  ${'a'.repeat(101)}  `), false);
  equal(validDescription('😀'.repeat(100)), true);
  equal(validDescription('😀'.repeat(101)), false);
});

Deno.test('validPost: 1 to 500 characters by code point', () => {
  equal(validPost('a'), true);
  equal(validPost('a'.repeat(500)), true);
  equal(validPost('a'.repeat(501)), false);
  equal(validPost(''), false);
  equal(validPost('😀'), true);
  equal(validPost('😀'.repeat(500)), true);
  equal(validPost('😀'.repeat(501)), false);
  // The text sent is the trimmed one.
  equal(validPost(`     ${'a'.repeat(499)}`), true);
  equal(validPost(`  ${'a'.repeat(500)}  `), true);
  equal(validPost(`  ${'a'.repeat(501)}  `), false);
  equal(validPost('   '), false);
});

Deno.test('validComment: 1 to 300 characters by code point', () => {
  equal(validComment('a'), true);
  equal(validComment('a'.repeat(300)), true);
  equal(validComment('a'.repeat(301)), false);
  equal(validComment(''), false);
  equal(validComment('😀'), true);
  equal(validComment('😀'.repeat(300)), true);
  equal(validComment('😀'.repeat(301)), false);
  equal(validComment(`  ${'a'.repeat(300)}  `), true);
  equal(validComment(`  ${'a'.repeat(301)}  `), false);
  equal(validComment('   '), false);
});
