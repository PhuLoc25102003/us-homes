import { generateKeyPairSync } from 'node:crypto';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { JwtService } from '@nestjs/jwt';
import type { OidcProviderConfig } from '../../src/infrastructure/oidc/oidc-providers';

const CLIENT_ID = 'test-client';

/** Máy chủ OpenID Connect tối thiểu, ký ID token thật để test đi hết luồng mà không ra mạng. */
export async function startFakeOidc() {
  const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const jwt = new JwtService();
  /** Nội dung ID token của lần đổi mã kế tiếp. */
  let claims: Record<string, unknown> = {};
  const tokenRequests: URLSearchParams[] = [];

  const server = createServer((request, response) => {
    void (async () => {
      const chunks: Buffer[] = [];
      for await (const chunk of request) chunks.push(chunk as Buffer);
      const json = (body: unknown) =>
        response.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(body));
      if (request.url === '/.well-known/openid-configuration') {
        json({
          issuer,
          authorization_endpoint: `${issuer}/authorize`,
          token_endpoint: `${issuer}/token`,
          jwks_uri: `${issuer}/jwks`,
          code_challenge_methods_supported: ['S256'],
          id_token_signing_alg_values_supported: ['RS256'],
        });
      } else if (request.url === '/jwks') {
        json({ keys: [{ ...publicKey.export({ format: 'jwk' }), kid: 'k1', alg: 'RS256' }] });
      } else {
        tokenRequests.push(new URLSearchParams(Buffer.concat(chunks).toString()));
        const idToken = await jwt.signAsync(claims, {
          algorithm: 'RS256',
          privateKey: privateKey.export({ type: 'pkcs8', format: 'pem' }) as string,
          keyid: 'k1',
          issuer,
          audience: CLIENT_ID,
          expiresIn: '5m',
        });
        json({ access_token: 'unused', token_type: 'Bearer', id_token: idToken });
      }
    })();
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  const issuer = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

  const provider = (usesFormPost: boolean): OidcProviderConfig => ({
    issuer,
    clientId: CLIENT_ID,
    clientSecret: () => Promise.resolve('test-secret'),
    scope: 'openid email',
    usesFormPost,
  });
  return {
    providers: { google: provider(false), apple: provider(true) },
    tokenRequests,
    respondWith: (next: Record<string, unknown>) => (claims = next),
    close: () => new Promise((done) => server.close(done)),
  };
}
