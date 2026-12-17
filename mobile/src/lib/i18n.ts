/// <reference types="expo/types" />
// (types for require.context, also on a fresh clone where expo-env.d.ts is not generated yet)
import { getLocales } from 'expo-localization';
import { createInstance, type Resource } from 'i18next';
import { initReactI18next } from 'react-i18next';

import { languages, type Lang } from './format';

// Every src/i18n/<lang>/<area>.json is a namespace named after its file (decisions.md D9), so a
// new area adds files only. Metro resolves require.context at build time.
const files = require.context('../i18n', true, /\.json$/);

const resources: Resource = {};
for (const path of files.keys()) {
  const [, lang, ns] = /^\.\/(\w+)\/([\w-]+)\.json$/.exec(path) ?? [];
  if (lang && ns) resources[lang] = { ...resources[lang], [ns]: files(path) };
}

const isLang = (code: string | null | undefined): code is Lang => languages.some((l) => l === code);

/** The phone's language when the app has it, otherwise Turkish. */
const phone = getLocales()[0]?.languageCode;
const start: Lang = isLang(phone) ? phone : 'tr';

const i18n = createInstance();
void i18n.use(initReactI18next).init({
  resources,
  lng: start,
  fallbackLng: 'tr',
  supportedLngs: languages,
  ns: Object.keys(resources.tr ?? {}),
  defaultNS: 'common',
  interpolation: { escapeValue: false },
});

export function changeLanguage(lang: Lang) {
  return i18n.changeLanguage(lang);
}
