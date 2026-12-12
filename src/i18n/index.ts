// All interface text lives in ./locales/<lang>.json. Add a language by adding a file and
// registering it in `resources`; RTL languages flip the layout automatically.
import { getLocales } from 'expo-localization';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { I18nManager } from 'react-native';

import en from './locales/en.json';

export const resources = {
  en: { translation: en },
} as const;

export type Language = keyof typeof resources;
export const supportedLanguages = Object.keys(resources) as Language[];

const RTL_LANGUAGES = ['ar', 'he', 'fa', 'ur', 'yi'];
export const isRTLLanguage = (lang: string) => RTL_LANGUAGES.some((l) => lang.startsWith(l));

export function detectLanguage(): Language {
  for (const locale of getLocales()) {
    const code = locale.languageCode as Language | null;
    if (code && supportedLanguages.includes(code)) return code;
  }
  return 'en';
}

const language = detectLanguage();

i18n.use(initReactI18next).init({
  resources,
  lng: language,
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
  returnNull: false,
});

// Mirror the layout for right-to-left languages. React Native applies this on the next launch,
// so the app reloads once the first time a user switches to or from an RTL language.
export function applyLayoutDirection(lang: string = i18n.language) {
  const rtl = isRTLLanguage(lang);
  I18nManager.allowRTL(true);
  if (I18nManager.isRTL !== rtl) {
    I18nManager.forceRTL(rtl);
    return true; // caller should reload (expo-updates reloadAsync in production builds)
  }
  return false;
}

/** Locale-aware formatting helpers. */
export const formatDate = (iso: string) =>
  new Intl.DateTimeFormat(i18n.language, { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(iso));

export const formatNumber = (n: number) => new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 2 }).format(n);

export default i18n;
