import {
  applyDecorators,
  ExecutionContext,
  HttpStatus,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import {
  InjectThrottlerOptions,
  InjectThrottlerStorage,
  SkipThrottle,
  Throttle,
  ThrottlerGuard,
  type ThrottlerLimitDetail,
  type ThrottlerModuleOptions,
  type ThrottlerRequest,
  type ThrottlerStorage,
} from '@nestjs/throttler';
import { emailSchema, ERROR_CODES } from '@homes/shared';
import type { FastifyReply, FastifyRequest } from 'fastify';
import '../../common/decorators/current-user.decorator';
import { AppError } from '../../common/errors/app-error';
import type { Env } from '../../config/env';

export const ONE_MINUTE_MS = 60_000;
/** Mặc định của `RATE_LIMIT_REGISTER_PER_MINUTE`. */
export const REGISTER_LIMIT_PER_IP = 3;
const REGISTER_KEY = 'registerThrottle';
const LOGIN_KEY = 'loginThrottle';
const ACCOUNT_CHANGE_LIMIT_PER_USER = 5;
/** Đủ cho người nhắn từng câu ngắn, vẫn chặn được máy gửi liên tục. */
const CHAT_LIMIT_PER_USER = 20;
const LOGIN_LIMIT_PER_ACCOUNT = 5;
/** Số mail mà người lạ có thể làm gửi tới một địa chỉ, tính chung mọi IP. */
const MAILS_PER_ADDRESS = { limit: 3, ttl: 15 * ONE_MINUTE_MS };

/**
 * Số lần thử mật khẩu của một email, tính chung mọi IP, để đổi IP liên tục cũng không dò được.
 * Phải cao hơn số lần một IP thử được trong cùng thời gian (5 lần mỗi phút), nếu không thì một
 * người lạ khoá được cách đăng nhập bằng mật khẩu của người khác.
 */
export const LOGINS_PER_EMAIL = { limit: 100, ttl: 15 * ONE_MINUTE_MS };

/** Guard chạy trước pipe nên body lúc này chưa được validate. */
function emailOf(request: Record<string, unknown>): string {
  const body = request.body as { email?: unknown } | null | undefined;
  const email = emailSchema.safeParse(body?.email);
  return email.success ? email.data : '';
}
/** Email sai định dạng thì tính theo IP, để không dồn mọi người vào một hạn mức. */
const mailAddress = (request: Record<string, unknown>) => emailOf(request) || String(request.ip);
const ipAndEmail = (request: Record<string, unknown>) =>
  `${String(request.ip)}:${emailOf(request)}`;

const perUser = (limit: number) =>
  applyDecorators(
    SkipThrottle({ account: true }),
    Throttle({
      ip: {
        limit,
        ttl: ONE_MINUTE_MS,
        getTracker: (request: Record<string, unknown>) =>
          (request as unknown as FastifyRequest).user?.id ?? String(request.ip),
      },
    }),
  );

/** Sửa cách đăng nhập phải kiểm tra mật khẩu hoặc mã, nên giới hạn theo từng người dùng. */
export const AccountThrottle = () => perUser(ACCOUNT_CHANGE_LIMIT_PER_USER);
/** Khách và chủ nhà nhắn cho agent. */
export const ChatThrottle = () => perUser(CHAT_LIMIT_PER_USER);

/**
 * `account` chặn dò mật khẩu của một email. `ip` giới hạn tổng số lần thử,
 * vì mỗi lần đăng nhập đều tốn một lượt argon2 dù email có tồn tại hay không. Mức của `ip` lấy từ
 * `RATE_LIMIT_LOGIN_PER_MINUTE`. `email` chỉ tính ở route có `@LoginThrottle()`.
 */
export const authThrottleOptions = (loginLimitPerIp: number) => ({
  throttlers: [
    { name: 'ip', ttl: ONE_MINUTE_MS, limit: loginLimitPerIp },
    {
      name: 'account',
      ttl: ONE_MINUTE_MS,
      limit: LOGIN_LIMIT_PER_ACCOUNT,
      getTracker: ipAndEmail,
    },
    { name: 'email', ...LOGINS_PER_EMAIL, getTracker: mailAddress },
  ],
});

/** Route nhận mật khẩu: thêm hạn mức theo email, tính chung mọi IP. */
export const LoginThrottle = () => SetMetadata(LOGIN_KEY, true);

/** Route làm gửi mail tới địa chỉ trong body. `ip` giữ mức mặc định của đăng nhập. */
export const MailThrottle = () =>
  Throttle({ account: { ...MAILS_PER_ADDRESS, getTracker: mailAddress } });

/** Giới hạn form công khai theo IP, đọc từ `RATE_LIMIT_REGISTER_PER_MINUTE` khi chạy. */
export const RegisterThrottle = () =>
  applyDecorators(
    SetMetadata(REGISTER_KEY, true),
    SkipThrottle({ account: true }),
    Throttle({ ip: { limit: REGISTER_LIMIT_PER_IP, ttl: ONE_MINUTE_MS } }),
  );

/** Đăng ký vừa là form công khai, vừa gửi mail. */
export const SignupThrottle = () =>
  applyDecorators(
    SetMetadata(REGISTER_KEY, true),
    Throttle({
      ip: { limit: REGISTER_LIMIT_PER_IP, ttl: ONE_MINUTE_MS },
      account: { ...MAILS_PER_ADDRESS, getTracker: mailAddress },
    }),
  );

@Injectable()
export class AuthThrottlerGuard extends ThrottlerGuard {
  constructor(
    @InjectThrottlerOptions() options: ThrottlerModuleOptions,
    @InjectThrottlerStorage() storage: ThrottlerStorage,
    reflector: Reflector,
    private readonly config: ConfigService<Env, true>,
  ) {
    super(options, storage, reflector);
  }

  protected override handleRequest(request: ThrottlerRequest): Promise<boolean> {
    const handler = request.context.getHandler();
    if (request.throttler.name === 'email' && !this.reflector.get(LOGIN_KEY, handler)) {
      return Promise.resolve(true);
    }
    if (this.reflector.get(REGISTER_KEY, handler) && request.throttler.name === 'ip') {
      const limit = this.config.get('RATE_LIMIT_REGISTER_PER_MINUTE', { infer: true });
      return super.handleRequest({ ...request, limit });
    }
    return super.handleRequest(request);
  }

  protected override throwThrottlingException(
    context: ExecutionContext,
    { timeToBlockExpire }: ThrottlerLimitDetail,
  ): Promise<void> {
    void context
      .switchToHttp()
      .getResponse<FastifyReply>()
      .header('Retry-After', timeToBlockExpire);
    throw new AppError(
      ERROR_CODES.TOO_MANY_REQUESTS,
      'Too many attempts. Please wait a minute and try again.',
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }
}
