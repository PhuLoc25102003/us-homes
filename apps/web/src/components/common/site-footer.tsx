import { AppLink } from '@/components/common/app-link';
import type { Locale } from '@/lib/i18n/config';
import { localePath } from '@/lib/locale-path';
import { routes } from '@/lib/routes';

interface Props {
  locale: Locale;
  t: (key: string) => string;
}

const LINKS = [
  [routes.privacy, 'legal.privacy'],
  [routes.terms, 'legal.terms'],
  [routes.privacyChoices, 'legal.choices'],
] as const;

export function SiteFooter({ locale, t }: Props) {
  return (
    <footer className="mt-12 border-t border-border bg-surface-muted">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-6 text-small text-text-muted">
        <ul className="flex flex-wrap gap-x-4">
          {LINKS.map(([path, key]) => (
            <li key={path}>
              <AppLink
                href={localePath(locale, path)}
                className="inline-flex min-h-11 items-center underline"
              >
                {t(key)}
              </AppLink>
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
