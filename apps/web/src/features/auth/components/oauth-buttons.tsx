import type { OAuthError, OAuthProvider } from '@homes/shared';
import Image from 'next/image';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { FieldError } from '@/components/ui/field';
import type { Locale } from '@/lib/i18n/config';
import type { Translate } from '@/lib/i18n/server';
import { oauthStartUrl } from '../queries';

const APPLE_PATH =
  'M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701';

/** Logo, màu và chữ theo quy định nhận diện của từng hãng: không đổi sang màu thương hiệu. */
const LOGOS: Record<OAuthProvider, ReactNode> = {
  google: <Image src="/images/auth/google.svg" alt="" width={20} height={20} unoptimized />,
  apple: (
    <svg aria-hidden viewBox="0 0 24 24" className="size-5 fill-current">
      <path d={APPLE_PATH} />
    </svg>
  ),
};

interface Props {
  providers: OAuthProvider[];
  locale: Locale;
  t: Translate;
}

/** Vì sao lần đăng nhập bằng Google, Apple vừa rồi không được. */
export function OAuthErrorNote({ error, t }: { error: OAuthError; t: Translate }) {
  return (
    <div className="mb-8 rounded-md bg-danger-soft px-4 py-3">
      <FieldError>{t(`oauth.errors.${error}`)}</FieldError>
    </div>
  );
}

/** Không nơi nào có khoá thì không hiện gì, form email vẫn dùng được. */
export function OAuthButtons({ providers, locale, t }: Props) {
  if (providers.length === 0) return null;
  return (
    <div className="mt-3 flex flex-col gap-3">
      <p className="mb-3 flex items-center gap-4 text-small text-text-muted before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">
        {t('oauth.or')}
      </p>
      {providers.map((provider) => (
        <Button key={provider} asChild variant={provider}>
          {/* Link thường, không phải `AppLink`: trình duyệt phải rời web sang API rồi sang hãng. */}
          <a href={oauthStartUrl(provider, locale)}>
            {LOGOS[provider]}
            {t(`oauth.${provider}`)}
          </a>
        </Button>
      ))}
    </div>
  );
}
