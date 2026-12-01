import { describe, it, expect, afterEach } from 'vitest';
import { detectInitialLocale, i18n, isAppLocale, setI18nLocale } from '@/i18n';
import en from '@/i18n/locales/en';
import vi from '@/i18n/locales/vi';

function flattenKeys(obj: object, prefix = ''): string[] {
  return Object.entries(obj).flatMap(([key, value]) =>
    typeof value === 'object' && value !== null
      ? flattenKeys(value, `${prefix}${key}.`)
      : [`${prefix}${key}`],
  );
}

function flattenValues(obj: object): string[] {
  return Object.values(obj).flatMap((value) =>
    typeof value === 'object' && value !== null ? flattenValues(value) : [String(value)],
  );
}

describe('locale messages', () => {
  it('vi has exactly the same keys as en', () => {
    expect(flattenKeys(vi).sort()).toEqual(flattenKeys(en).sort());
  });

  it('no message is empty', () => {
    expect(flattenValues(en).filter((v) => v.trim() === '')).toEqual([]);
    expect(flattenValues(vi).filter((v) => v.trim() === '')).toEqual([]);
  });
});

describe('setI18nLocale', () => {
  afterEach(() => setI18nLocale('en'));

  it('switches translations and the document language', () => {
    setI18nLocale('vi');
    expect(i18n.global.t('nav.settings')).toBe('Cài đặt');
    expect(document.documentElement.lang).toBe('vi');

    setI18nLocale('en');
    expect(i18n.global.t('nav.settings')).toBe('Settings');
    expect(document.documentElement.lang).toBe('en');
  });

  it('fills placeholders', () => {
    setI18nLocale('vi');
    expect(i18n.global.t('backtest.compare', { count: 3 })).toBe('So sánh (3)');
  });
});

describe('detectInitialLocale', () => {
  it('uses the browser first language when supported', () => {
    expect(detectInitialLocale(['vi-VN', 'en-US'])).toBe('vi');
    expect(detectInitialLocale(['VI'])).toBe('vi');
    expect(detectInitialLocale(['en-GB', 'vi'])).toBe('en');
  });

  it('falls back to English for unsupported or missing languages', () => {
    expect(detectInitialLocale(['fr-FR', 'vi-VN'])).toBe('en');
    expect(detectInitialLocale([])).toBe('en');
  });
});

describe('isAppLocale', () => {
  it('accepts supported codes only', () => {
    expect(isAppLocale('en')).toBe(true);
    expect(isAppLocale('vi')).toBe(true);
    expect(isAppLocale('fr')).toBe(false);
    expect(isAppLocale(undefined)).toBe(false);
  });
});
