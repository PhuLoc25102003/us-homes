import 'server-only';
import { createI18n, loadResources, type Locale, type Resources } from './config';

export type Translate = (key: string, options?: Record<string, unknown>) => string;

/**
 * Dịch trong Server Component: `const { t, resources } = await getT(locale)`.
 * Ngôn ngữ lấy từ `params.locale` của URL, không đọc cookie, để trang công khai vẫn render tĩnh.
 */
export async function getT(locale: Locale) {
  const resources: Resources = await loadResources(locale);
  const instance = createI18n(locale, resources);
  const t: Translate = (key, options = {}) => String(instance.t(key, options));
  return { t, locale, resources, dir: instance.dir(locale) };
}
