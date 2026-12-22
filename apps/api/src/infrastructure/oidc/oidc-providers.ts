import { JwtService } from '@nestjs/jwt';
import type { ConfigService } from '@nestjs/config';
import type { OAuthProvider } from '@homes/shared';
import type { Env } from '../../config/env';

export const OIDC_PROVIDERS = Symbol('OIDC_PROVIDERS');

export interface OidcProviderConfig {
  issuer: string;
  clientId: string;
  /** Google cho sẵn một chuỗi; Apple bắt ký JWT ngắn hạn. */
  clientSecret: () => Promise<string>;
  scope: string;
  /** Apple chỉ gửi email và tên bằng POST. */
  usesFormPost: boolean;
}

/** Chỉ có những nơi đã đủ khoá. */
export type OidcProviders = Partial<Record<OAuthProvider, OidcProviderConfig>>;

const APPLE_ISSUER = 'https://appleid.apple.com';

export function readOidcProviders(config: ConfigService<Env, true>): OidcProviders {
  const read = (key: keyof Env) => String(config.get(key, { infer: true }));
  const providers: OidcProviders = {};

  const googleSecret = read('GOOGLE_CLIENT_SECRET');
  if (read('GOOGLE_CLIENT_ID') && googleSecret) {
    providers.google = {
      issuer: 'https://accounts.google.com',
      clientId: read('GOOGLE_CLIENT_ID'),
      clientSecret: () => Promise.resolve(googleSecret),
      scope: 'openid email profile',
      usesFormPost: false,
    };
  }

  const clientId = read('APPLE_CLIENT_ID');
  const teamId = read('APPLE_TEAM_ID');
  const keyId = read('APPLE_KEY_ID');
  const privateKey = read('APPLE_PRIVATE_KEY').replaceAll('\\n', '\n');
  if (clientId && teamId && keyId && privateKey) {
    providers.apple = {
      issuer: APPLE_ISSUER,
      clientId,
      clientSecret: () =>
        new JwtService().signAsync(
          {},
          {
            algorithm: 'ES256',
            privateKey,
            keyid: keyId,
            issuer: teamId,
            subject: clientId,
            audience: APPLE_ISSUER,
            expiresIn: '1h',
          },
        ),
      scope: 'openid name email',
      usesFormPost: true,
    };
  }
  return providers;
}
