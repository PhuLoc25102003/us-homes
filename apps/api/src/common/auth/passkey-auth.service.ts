import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { ERROR_CODES, type AddPasskeyInput, type Passkey } from '@homes/shared';
import type { PasskeyLoginInput } from '@homes/shared';
import type { FastifyRequest } from 'fastify';
import { AppError } from '../errors/app-error';
import type { BetterAuth } from './better-auth';
import {
  accountLocked,
  BETTER_AUTH,
  codeOf,
  headersOf,
  type SessionResult,
} from './session.service';

const failed = (status: HttpStatus) => () =>
  new AppError(ERROR_CODES.PASSKEY_FAILED, 'The passkey could not be used', status);
const notFound = () =>
  new AppError(ERROR_CODES.NOT_FOUND, 'Passkey not found', HttpStatus.NOT_FOUND);
const wrongPassword = () =>
  new AppError(ERROR_CODES.PASSWORD_INVALID, 'Incorrect password', HttpStatus.BAD_REQUEST);

/** Phần passkey của Better Auth. Lỗi của thư viện được đổi thành `AppError`. */
@Injectable()
export class PasskeyAuthService {
  constructor(@Inject(BETTER_AUTH) private readonly auth: BetterAuth) {}

  async assertPassword(password: string, request: FastifyRequest): Promise<void> {
    await this.run(wrongPassword, () =>
      this.auth.api.verifyPassword({ body: { password }, headers: headersOf(request) }),
    );
  }

  /** Lúc mở phiên này. */
  async signedInAt(request: FastifyRequest): Promise<Date | null> {
    const session = await this.auth.api.getSession({ headers: headersOf(request) });
    return session && new Date(session.session.createdAt);
  }

  async list(request: FastifyRequest): Promise<Passkey[]> {
    const rows = await this.auth.api.listPasskeys({ headers: headersOf(request) });
    return rows.map(({ id, name, createdAt }) => ({
      id,
      name: name ?? null,
      createdAt: createdAt ? new Date(createdAt).toISOString() : null,
    }));
  }

  /** Cookie giữ mã thử thách 5 phút, dùng một lần. */
  async startAdding(request: FastifyRequest) {
    const { response, headers } = await this.auth.api.generatePasskeyRegistrationOptions({
      headers: headersOf(request),
      returnHeaders: true,
    });
    return { options: response, cookies: headers.getSetCookie() };
  }

  async add(credential: AddPasskeyInput['credential'], request: FastifyRequest): Promise<string> {
    const { id } = await this.run(failed(HttpStatus.BAD_REQUEST), () =>
      this.auth.api.verifyPasskeyRegistration({
        body: { response: { ...credential, clientExtensionResults: {} } },
        headers: headersOf(request),
      }),
    );
    return id;
  }

  /** Passkey của người khác coi như không tồn tại. */
  async remove(id: string, request: FastifyRequest): Promise<void> {
    await this.run(notFound, () =>
      this.auth.api.deletePasskey({ body: { id }, headers: headersOf(request) }),
    );
  }

  async startLogin() {
    const { response, headers } = await this.auth.api.generatePasskeyAuthenticationOptions({
      // Không gửi cookie: trình duyệt tự cho chọn tài khoản, không giới hạn ở phiên đang mở.
      headers: new Headers(),
      returnHeaders: true,
    });
    return { options: response, cookies: headers.getSetCookie() };
  }

  async login(
    credential: PasskeyLoginInput['credential'],
    request: FastifyRequest,
  ): Promise<SessionResult> {
    const { response, headers } = await this.run(failed(HttpStatus.UNAUTHORIZED), () =>
      this.auth.api.verifyPasskeyAuthentication({
        body: { response: { ...credential, clientExtensionResults: {} } },
        headers: headersOf(request),
        returnHeaders: true,
      }),
    );
    return { userId: response.user.id, cookies: headers.getSetCookie() };
  }

  private async run<T>(toError: () => AppError, use: () => Promise<T>): Promise<T> {
    try {
      return await use();
    } catch (error) {
      const code = codeOf(error);
      if (code === null) throw error;
      throw code === ERROR_CODES.ACCOUNT_LOCKED ? accountLocked() : toError();
    }
  }
}
