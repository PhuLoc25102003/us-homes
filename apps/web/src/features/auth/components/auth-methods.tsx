'use client';

import type { OAuthProvider } from '@homes/shared';
import Image from 'next/image';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { useLocale } from '@/lib/use-locale';
import { oauthStartUrl } from '../queries';
import { noteMethod } from '../remembered-accounts';
import { usePasskeySupport } from '../use-passkey-support';
import { PasskeyLogin } from './passkey-login';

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

/** Đường kẻ có chữ "or" ở giữa. */
export function OrDivider() {
  const { t } = useTranslation();
  return (
    <p className="my-4 flex items-center gap-6 text-small text-text-muted before:h-px before:flex-1 before:bg-border-strong after:h-px after:flex-1 after:bg-border-strong">
      {t('oauth.or')}
    </p>
  );
}

interface Props {
  /** Hãng đã có khoá. */
  providers: OAuthProvider[];
  /** Có thì thêm nút passkey: chỉ dùng để đăng nhập, không tạo được tài khoản. */
  passkey?: { onDone?: () => void };
}

/** Các cách vào không cần email, đứng trên ô email. Không có cách nào thì không hiện gì. */
export function AuthMethods({ providers, passkey }: Props) {
  const { t } = useTranslation();
  const locale = useLocale();
  const hasPasskey = usePasskeySupport() && passkey !== undefined;
  if (providers.length === 0 && !hasPasskey) return null;
  return (
    <>
      <div className="flex flex-col gap-3">
        {providers.map((provider) => (
          <Button key={provider} asChild variant={provider} size="lg">
            {/* Link thường, không phải `AppLink`: trình duyệt phải rời web sang API rồi sang hãng. */}
            <a href={oauthStartUrl(provider, locale)} onClick={() => noteMethod(provider)}>
              {LOGOS[provider]}
              {t(`oauth.${provider}`)}
            </a>
          </Button>
        ))}
        {hasPasskey ? <PasskeyLogin onDone={passkey.onDone} /> : null}
      </div>
      <OrDivider />
    </>
  );
}
