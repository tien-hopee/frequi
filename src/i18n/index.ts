import { createI18n } from 'vue-i18n';
import en from './locales/en';
import type { MessageSchema } from './locales/en';
import vi from './locales/vi';

export const SUPPORTED_LOCALES = ['en', 'vi'] as const;
export type AppLocale = (typeof SUPPORTED_LOCALES)[number];

export const LOCALE_LABELS: Record<AppLocale, string> = {
  en: 'English',
  vi: 'Tiếng Việt',
};

export function isAppLocale(value: unknown): value is AppLocale {
  return typeof value === 'string' && (SUPPORTED_LOCALES as readonly string[]).includes(value);
}

/**
 * Language used the first time the UI opens, before the user picks one in Settings.
 * `browserLanguages` is navigator.languages, e.g. ['vi-VN', 'en-US'].
 */
export function detectInitialLocale(browserLanguages: readonly string[]): AppLocale {
  // Only the browser's first choice counts: 'vi-VN' -> 'vi', anything else -> English.
  const primary = browserLanguages[0]?.toLowerCase().split('-')[0];
  return isAppLocale(primary) ? primary : 'en';
}

export const i18n = createI18n<[MessageSchema], AppLocale, false>({
  legacy: false,
  locale: 'en',
  fallbackLocale: 'en',
  messages: { en, vi },
});

export function setI18nLocale(locale: AppLocale) {
  i18n.global.locale.value = locale;
  document.documentElement.lang = locale;
}
