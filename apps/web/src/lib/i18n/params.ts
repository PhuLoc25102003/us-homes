import { notFound } from 'next/navigation';
import { isLocale, type Locale } from './config';

/** Lấy `locale` từ params của route, locale lạ thì 404. */
export async function requireLocale(params: Promise<{ locale: string }>): Promise<Locale> {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return locale;
}
