import { createInstance, type i18n } from 'i18next';
import { initReactI18next } from 'react-i18next';

/** Ngôn ngữ nhiều người ở Mỹ nói nhất. Thứ tự này là thứ tự trong menu chọn. */
export const LOCALES = ['en', 'es', 'zh', 'tl', 'vi', 'ar', 'fr', 'ko'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'en';
/** Các ngôn ngữ có tiền tố trong URL, như `/es/homes`. */
export const PREFIXED_LOCALES = LOCALES.filter((locale) => locale !== DEFAULT_LOCALE);

export type Resources = Record<string, unknown>;

/**
 * Nhóm chữ mà trình duyệt không cần ở trang công khai: của khu tài khoản, trang đăng nhập, trang mở từ
 * link riêng, hoặc chỉ Server Component dùng. Trang nào cần thì bọc bằng `AllTexts`.
 * `public-texts.test.ts` báo lỗi khi trang công khai dùng một nhóm ở đây.
 */
const PRIVATE_GROUPS = new Set(
  `site contact linkDialog report footer validation overview siteOverview brokerages inbox profile
  verifyEmail forgotPassword resetPassword settings twoFactor staff unsubscribe photoEditor note
  visit compare users activity assign devices brokerage remind reply visitTime client myVisit
  homeSet forYou quick bulk needs draft csv away results calendar leave rooms chat manage`.split(
    /\s+/,
  ),
);

/** `true` là những chữ mọi trang đều nhận, `false` là phần còn lại. */
export const textsFor = (isPublic: boolean, resources: Resources): Resources =>
  Object.fromEntries(
    Object.entries(resources).filter(([group]) => PRIVATE_GROUPS.has(group) !== isPublic),
  );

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
