import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './locales/en.json';
import hi from './locales/hi.json';
import mr from './locales/mr.json';

export const SUPPORTED_LANGUAGES = [
  { code: 'en', nativeName: 'English', shortLabel: 'EN' },
  { code: 'hi', nativeName: 'हिन्दी', shortLabel: 'HI' },
  { code: 'mr', nativeName: 'मराठी', shortLabel: 'MR' },
];

export const VALID_LANGUAGE_CODES = SUPPORTED_LANGUAGES.map((l) => l.code);
const GUEST_STORAGE_KEY = 'stockwise_lang_guest';
const LAST_ACTIVE_STORAGE_KEY = 'stockwise_lang_active';

export function getUserLanguageStorageKey(userId) {
  return userId ? `stockwise_lang_${userId}` : GUEST_STORAGE_KEY;
}

export function getStoredLanguage(userId) {
  if (typeof window === 'undefined') return 'en';
  const userKey = getUserLanguageStorageKey(userId);
  const candidate =
    window.localStorage.getItem(userKey) ||
    window.localStorage.getItem(LAST_ACTIVE_STORAGE_KEY) ||
    'en';
  return VALID_LANGUAGE_CODES.includes(candidate) ? candidate : 'en';
}

export function persistLanguageLocally(lang, userId) {
  if (typeof window === 'undefined' || !VALID_LANGUAGE_CODES.includes(lang)) return;
  window.localStorage.setItem(getUserLanguageStorageKey(userId), lang);
  window.localStorage.setItem(LAST_ACTIVE_STORAGE_KEY, lang);
  document.documentElement.lang = lang;
}

const initialLanguage = getStoredLanguage(null);

i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    hi: { translation: hi },
    mr: { translation: mr },
  },
  lng: initialLanguage,
  fallbackLng: 'en',
  interpolation: {
    escapeValue: false,
  },
});

if (typeof document !== 'undefined') {
  document.documentElement.lang = initialLanguage;
}

export default i18n;

