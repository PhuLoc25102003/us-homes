import { createHash, randomBytes } from 'node:crypto';
import { HttpStatus, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ERROR_CODES,
  type AcceptStaffInviteInput,
  type CreateStaffInviteInput,
  type StaffInvite,
  type StaffInviteOffer,
  type StaffRole,
} from '@homes/shared';
import { passwordHash } from '../../common/auth/password-hash';
import { ok } from '../../common/base/pagination';
import type { CurrentUserData } from '../../common/decorators/current-user.decorator';
import { AppError, forbiddenError } from '../../common/errors/app-error';
import type { Env } from '../../config/env';
import { webPageUrl } from '../../config/web-url';
import { AuditService } from '../../infrastructure/audit/audit.service';
import { MailService } from '../../infrastructure/mail/mail.service';
import { staffInviteMail } from '../../infrastructure/mail/staff-invite-mail';
import { canJoin, type InviteRow, StaffInvitesRepository } from './staff-invites.repository';

const INVITE_MS = 7 * 86_400_000;
const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

const toInvite = ({ id, email, role, expiresAt }: InviteRow): StaffInvite => ({
  id,
  email,
  role: role as StaffRole,
  isExpired: expiresAt <= new Date(),
});

const linkInvalid = () =>
  new AppError(
    ERROR_CODES.LINK_INVALID,
    'This invite is invalid or has expired',
    HttpStatus.BAD_REQUEST,
  );
const unavailable = () =>
  new AppError(ERROR_CODES.CONFLICT, 'This account cannot join a brokerage', HttpStatus.CONFLICT);

@Injectable()
export class StaffInvitesService {
  constructor(
    private readonly invites: StaffInvitesRepository,
    private readonly audit: AuditService,
    private readonly mail: MailService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  async list({ brokerageId }: CurrentUserData) {
    return ok(brokerageId ? (await this.invites.list(brokerageId)).map(toInvite) : []);
  }

  /** Chỉ báo khi người đó đã ở công ty này. Email đang làm nơi khác thì không nói ra. */
  async create({ email, role, locale }: CreateStaffInviteInput, user: CurrentUserData, ip: string) {
    const { brokerageId } = user;
    if (!brokerageId) throw forbiddenError();
    const account = await this.invites.findAccount(email);
    if (account?.brokerageId === brokerageId && account.role !== 'BUYER' && !account.deletedAt) {
      throw new AppError(
        ERROR_CODES.CONFLICT,
        'This person is already on your staff',
        HttpStatus.CONFLICT,
      );
    }
    const token = randomBytes(32).toString('base64url');
    const { invite, brokerageName } = await this.invites.save({
      brokerageId,
      email,
      role,
      tokenHash: hashToken(token),
      expiresAt: new Date(Date.now() + INVITE_MS),
    });
    await this.record('staff.invite', user, ip, invite.id, { role });
    const url = webPageUrl(
      this.config.get('CORS_ORIGINS', { infer: true }),
      locale,
      `/join?token=${token}`,
    );
    this.mail.send(staffInviteMail(email, locale, brokerageName, url));
    return ok(toInvite(invite));
  }

  async cancel(id: string, user: CurrentUserData, ip: string) {
    await this.invites.remove(id);
    await this.record('staff.invite.cancel', user, ip, id);
  }

  async offer(token: string): Promise<{ data: StaffInviteOffer }> {
    const invite = await this.invites.findOpen(hashToken(token), new Date());
    if (!invite) throw linkInvalid();
    const account = await this.invites.findAccount(invite.email);
    if (account && !canJoin(account)) throw unavailable();
    return ok({
      brokerageName: invite.brokerage.name,
      email: invite.email,
      role: invite.role as StaffRole,
      needsAccount: !account?.emailVerified,
    });
  }

  /** Mã nằm trong mail nên người gửi là chủ hộp thư. Không mở phiên: họ vẫn phải đăng nhập. */
  async accept({ token, account }: AcceptStaffInviteInput, ip: string) {
    const result = await this.invites.accept(
      hashToken(token),
      new Date(),
      account && { ...account, password: await passwordHash.hash(account.password) },
    );
    if (result.status === 'invalid') throw linkInvalid();
    if (result.status === 'unavailable') throw unavailable();
    if (result.status === 'needs-account') {
      throw new AppError(
        ERROR_CODES.UNPROCESSABLE_ENTITY,
        'Enter your name and a password',
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    }
    const { userId, brokerageId, role } = result;
    await this.record('staff.join', { id: userId, brokerageId }, ip, userId, { role });
  }

  private record(
    action: 'staff.invite' | 'staff.invite.cancel' | 'staff.join',
    { id, brokerageId }: Pick<CurrentUserData, 'id' | 'brokerageId'>,
    ip: string,
    entityId: string,
    meta?: { role: StaffRole },
  ) {
    return this.audit.record({
      actorId: id,
      brokerageId,
      action,
      entity: action === 'staff.join' ? 'user' : 'staffInvite',
      entityId,
      ip,
      meta,
    });
  }
}
