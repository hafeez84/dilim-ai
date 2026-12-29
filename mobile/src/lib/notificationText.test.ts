// Run from the project root: deno test -A mobile/src/
import { deepEqual, equal } from 'node:assert/strict';

import { notificationKey, notificationTone, type Sex, type ToneSetting } from './notificationText.ts';

Deno.test('D147: "Bana göre" picks the tone from board 02, in Turkish only', () => {
  const cases: [Sex, ToneSetting, string, string][] = [
    ['female', 'personal', 'tr', 'female'],
    ['male', 'personal', 'tr', 'male'],
    ['unspecified', 'personal', 'tr', 'neutral'], // "Belirtmek istemiyorum"
    ['female', 'neutral', 'tr', 'neutral'], // "Nötr"
    ['male', 'neutral', 'tr', 'neutral'],
    ['unspecified', 'neutral', 'tr', 'neutral'],
    // The tones are Turkish only: English and German keep the neutral line for everyone.
    ['female', 'personal', 'en', 'neutral'],
    ['male', 'personal', 'en', 'neutral'],
    ['female', 'personal', 'de', 'neutral'],
    ['male', 'personal', 'de', 'neutral'],
    ['male', 'neutral', 'de', 'neutral'],
  ];
  for (const [sex, setting, language, tone] of cases) equal(notificationTone(sex, setting, language), tone, `${sex} ${setting} ${language}`);
});

Deno.test('the key of a reminder in reminders.json: neutral under notification, a tone under tones', () => {
  equal(notificationKey('pre_meal', 'dinner', 'neutral'), 'notification.pre_meal.dinner');
  equal(notificationKey('pre_meal', 'dinner', 'female'), 'tones.female.pre_meal.dinner');
  equal(notificationKey('weigh_in', undefined, 'male'), 'tones.male.weigh_in');
  equal(notificationKey('move', undefined, 'neutral'), 'notification.move');
});

/** { a: { b: 'x' } } → ['a.b'] */
const keys = (value: unknown, prefix = ''): string[] =>
  typeof value === 'object' && value !== null ? Object.entries(value).flatMap(([k, v]) => keys(v, prefix ? `${prefix}.${k}` : k)) : [prefix];

Deno.test('every reminder has a women\'s and a men\'s line in Turkish, the neutral line in English and German', () => {
  for (const lang of ['tr', 'en', 'de']) {
    const json = JSON.parse(Deno.readTextFileSync(new URL(`../i18n/${lang}/reminders.json`, import.meta.url)));
    const neutral = keys(json.notification).sort();
    deepEqual(keys(json.tones.female).sort(), neutral, `${lang} female`);
    deepEqual(keys(json.tones.male).sort(), neutral, `${lang} male`);
    if (lang !== 'tr') deepEqual(json.tones.female, json.notification, `${lang}: no tone yet (copy deck)`);
  }
});
