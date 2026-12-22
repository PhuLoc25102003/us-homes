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
    <footer className="on-brand mt-12 text-small group-has-[[data-full-bleed]]/body:mt-0">
      <div className="gutter flex flex-col gap-x-16 gap-y-6 py-12 lg:flex-row lg:justify-between">
        <div className="flex flex-col gap-3">
          <p className="text-h2 font-bold tracking-tight">{t('site.name')}</p>
          <p className="text-brand-muted">
            © {new Date().getFullYear()} {t('site.name')}. {t('footer.rights')} {t('footer.equal')}.
          </p>
        </div>
        <ul className="flex flex-col gap-x-8 sm:flex-row sm:flex-wrap">
          {LINKS.map(([path, key]) => (
            <li key={path}>
              <AppLink
                href={localePath(locale, path)}
                className="inline-flex min-h-11 items-center underline-offset-4 hover:underline"
              >
                {t(key)}
              </AppLink>
            </li>
          ))}
        </ul>
      </div>
    </footer>
  );
}
