import Link from 'next/link';
import type { Locale } from '@/lib/i18n/config';
import { localePath } from '@/lib/locale-path';

interface Props {
  locale: Locale;
  t: (key: string) => string;
}

const LINKS = [
  ['/privacy', 'legal.privacy'],
  ['/terms', 'legal.terms'],
  ['/privacy/choices', 'legal.choices'],
] as const;

export function SiteFooter({ locale, t }: Props) {
  return (
    <footer className="mt-12 border-t border-border bg-surface-muted">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-6 text-small text-text-muted">
        <ul className="flex flex-wrap gap-x-4">
          {LINKS.map(([path, key]) => (
            <li key={path}>
              <Link
                href={localePath(locale, path)}
                className="inline-flex min-h-11 items-center underline"
              >
                {t(key)}
              </Link>
            </li>
          ))}
        </ul>
        <p>{t('footer.equal')}</p>
        <p>
          © {new Date().getFullYear()} {t('site.name')}. {t('footer.rights')}
        </p>
      </div>
    </footer>
  );
}
