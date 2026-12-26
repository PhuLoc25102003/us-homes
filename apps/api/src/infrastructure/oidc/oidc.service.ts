import { Inject, Injectable } from '@nestjs/common';
import type { OAuthProvider } from '@homes/shared';
import type { Configuration } from 'openid-client' with { 'resolution-mode': 'import' };
import { OIDC_PROVIDERS, type OidcProviderConfig, type OidcProviders } from './oidc-providers';

/** Ngắn hơn hạn của khoá JWT gửi Apple, để không dùng khoá đã hết hạn. */
const CONFIG_TTL_MS = 10 * 60_000;

/** Phần phải nhớ ở trình duyệt giữa lúc đi và lúc về. */
export interface OidcFlow {
  state: string;
  nonce: string;
  verifier: string;
}

export interface OidcIdentity {
  subject: string;
  email: string | null;
  isEmailVerified: boolean;
  name: string | null;
  /** Chỉ Google có. */
  photoUrl: string | null;
}

/** Google trả boolean, Apple có lúc trả chuỗi `"true"`. */
const isTrue = (claim: unknown) => claim === true || claim === 'true';
const textOrNull = (claim: unknown) => (typeof claim === 'string' && claim ? claim : null);

/** Web chỉ tải ảnh từ máy chủ ảnh của Google, nên địa chỉ khác thì bỏ. */
const googlePhoto = (claim: unknown) =>
  typeof claim === 'string' && claim.startsWith('https://lh3.googleusercontent.com/')
    ? claim
    : null;

/** Luồng OpenID Connect với Google và Apple. Kiểm `state`, `nonce`, PKCE là việc của openid-client. */
@Injectable()
export class OidcService {
  private readonly configs = new Map<OAuthProvider, { config: Configuration; expiresAt: number }>();

  constructor(@Inject(OIDC_PROVIDERS) private readonly providers: OidcProviders) {}

  provider(name: OAuthProvider): OidcProviderConfig | undefined {
    return this.providers[name];
  }

  async start(name: OAuthProvider, provider: OidcProviderConfig, redirectUri: string) {
    // Gói này chỉ có bản ESM.
    const oidc = await import('openid-client');
    const config = await this.configuration(name, provider);
    const flow: OidcFlow = {
      state: oidc.randomState(),
      nonce: oidc.randomNonce(),
      verifier: oidc.randomPKCECodeVerifier(),
    };
    const url = oidc.buildAuthorizationUrl(config, {
      redirect_uri: redirectUri,
      scope: provider.scope,
      state: flow.state,
      nonce: flow.nonce,
      ...(provider.usesFormPost ? { response_mode: 'form_post' } : {}),
      // Apple không khai báo hỗ trợ PKCE; `state` và `nonce` vẫn được kiểm.
      ...(config.serverMetadata().supportsPKCE()
        ? {
            code_challenge: await oidc.calculatePKCECodeChallenge(flow.verifier),
            code_challenge_method: 'S256',
          }
        : {}),
    });
    return { url: url.href, flow };
  }

  /** `callback` là địa chỉ gọi về kèm tham số nhà cung cấp gửi. Sai bất kỳ bước nào thì ném lỗi. */
  async finish(
    name: OAuthProvider,
    provider: OidcProviderConfig,
    callback: URL,
    flow: OidcFlow,
  ): Promise<OidcIdentity> {
    const oidc = await import('openid-client');
    const config = await this.configuration(name, provider);
    const tokens = await oidc.authorizationCodeGrant(config, callback, {
      expectedState: flow.state,
      expectedNonce: flow.nonce,
      idTokenExpected: true,
      ...(config.serverMetadata().supportsPKCE() ? { pkceCodeVerifier: flow.verifier } : {}),
    });
    const claims = tokens.claims();
    if (!claims) throw new Error('ID token is missing');
    return {
      subject: claims.sub,
      email: textOrNull(claims.email),
      isEmailVerified: isTrue(claims.email_verified),
      name: textOrNull(claims.name),
      photoUrl: googlePhoto(claims.picture),
    };
  }

  private async configuration(name: OAuthProvider, provider: OidcProviderConfig) {
    const cached = this.configs.get(name);
    if (cached && cached.expiresAt > Date.now()) return cached.config;
    const oidc = await import('openid-client');
    const issuer = new URL(provider.issuer);
    const config = await oidc.discovery(
      issuer,
      provider.clientId,
      undefined,
      oidc.ClientSecretPost(await provider.clientSecret()),
      // Chỉ máy chủ giả trong test mới dùng http; Google và Apple luôn là https.
      { execute: issuer.protocol === 'http:' ? [oidc.allowInsecureRequests] : [] },
    );
    this.configs.set(name, { config, expiresAt: Date.now() + CONFIG_TTL_MS });
    return config;
  }
}
