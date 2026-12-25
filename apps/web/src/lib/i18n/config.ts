import { createInstance, type i18n } from 'i18next';
import { initReactI18next } from 'react-i18next';

/** Ngôn ngữ nhiều người ở Mỹ nói nhất. Thứ tự này là thứ tự trong menu chọn. */
export const LOCALES = ['en', 'es', 'zh', 'tl', 'vi', 'ar', 'fr', 'ko'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'en';
/** Các ngôn ngữ có tiền tố trong URL, như `/es/homes`. */
export const PREFIXED_LOCALES = LOCALES.filter((locale) => locale !== DEFAULT_LOCALE);

export type Resources = Record<string, unknown>;

export function isLocale(value: string | undefined): value is Locale {
  return LOCALES.includes(value as Locale);
}

/** Chỉ tải bản dịch của ngôn ngữ đang dùng, không đóng gói mọi ngôn ngữ vào bundle. */
export async function loadResources(locale: Locale): Promise<Resources> {
  const mod = (await import(`./locales/${locale}/common.json`)) as { default: Resources };
  return mod.default;
}

/** Địa chỉ, tên người, số tiền chèn vào câu tiếng Ả Rập giữ đúng chiều chữ của chính nó. */
const isolate = (value: string) => (/[\p{L}$]/u.test(value) ? `\u2068${value}\u2069` : value);

/** Tạo instance riêng cho mỗi request (server) hoặc một lần ở client. */
export function createI18n(locale: Locale, resources: Resources): i18n {
  const instance = createInstance();
  void instance.use(initReactI18next).init({
    lng: locale,
    fallbackLng: DEFAULT_LOCALE,
    resources: { [locale]: { translation: resources } },
    interpolation:
      instance.dir(locale) === 'rtl'
        ? { escapeValue: true, escape: isolate }
        : { escapeValue: false },
    initAsync: false,
  });
  return instance;
}
