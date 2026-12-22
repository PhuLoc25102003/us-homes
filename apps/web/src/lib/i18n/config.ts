import { createInstance, type i18n } from 'i18next';
import { initReactI18next } from 'react-i18next';

export const LOCALES = ['en', 'es'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'en';

export type Resources = Record<string, unknown>;

export function isLocale(value: string | undefined): value is Locale {
  return LOCALES.includes(value as Locale);
}

/** Chỉ tải bản dịch của ngôn ngữ đang dùng, không đóng gói mọi ngôn ngữ vào bundle. */
export async function loadResources(locale: Locale): Promise<Resources> {
  const mod = (await import(`./locales/${locale}/common.json`)) as { default: Resources };
  return mod.default;
}

/** Tạo instance riêng cho mỗi request (server) hoặc một lần ở client. */
export function createI18n(locale: Locale, resources: Resources): i18n {
  const instance = createInstance();
  void instance.use(initReactI18next).init({
    lng: locale,
    fallbackLng: DEFAULT_LOCALE,
    resources: { [locale]: { translation: resources } },
    interpolation: { escapeValue: false },
    initAsync: false,
  });
  return instance;
}
