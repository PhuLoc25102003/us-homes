import type { OAuthError } from '@homes/shared';
import { FieldError } from '@/components/ui/field';
import type { Translate } from '@/lib/i18n/server';

/** Vì sao lần đăng nhập bằng Google, Apple vừa rồi không được. */
export function OAuthErrorNote({ error, t }: { error: OAuthError; t: Translate }) {
  return (
    <div className="mb-8 rounded-md bg-danger-soft px-4 py-3">
      <FieldError>{t(`oauth.errors.${error}`)}</FieldError>
    </div>
  );
}
