import { HttpStatus } from '@nestjs/common';
import { ERROR_CODES } from '@homes/shared';
import type { CurrentUserData } from '../../common/decorators/current-user.decorator';
import { AppError } from '../../common/errors/app-error';
import { awayOn, usToday } from '../../common/base/weeks';
import type { LeadScope, OwnLeadScope } from './leads.repository';

/** Khách của chính mình, hoặc của cả công ty với quản lý. Dùng cho số liệu và file tải về. */
export const scopeOf = (user: CurrentUserData): OwnLeadScope =>
  user.role === 'BROKER_ADMIN' && user.brokerageId
    ? { brokerageId: user.brokerageId }
    : { assignedAgentId: user.id };

/** Đồng nghiệp đang nghỉ mà người này trực thay. */
export const coveredBy = (userId: string, brokerageId: string) => ({
  awayCoverId: userId,
  brokerageId,
  ...awayOn(usToday()),
});

/**
 * Khách đang phải lo: như `scopeOf`, thêm khách của đồng nghiệp đang nghỉ mà mình trực thay. Hết kỳ
 * nghỉ, hoặc một trong hai người rời công ty, thì không thấy nữa.
 */
export function workScopeOf(user: CurrentUserData): LeadScope {
  const own = scopeOf(user);
  if (!user.brokerageId || 'brokerageId' in own) return own;
  const { brokerageId } = user;
  const assignee = coveredBy(user.id, brokerageId);
  // `AND` để ghép được với điều kiện `OR` khác.
  return { AND: [{ OR: [own, { brokerageId, assignee }] }] };
}

export const leadNotFound = () =>
  new AppError(ERROR_CODES.LEAD_NOT_FOUND, 'Lead not found', HttpStatus.NOT_FOUND);

export const linkInvalid = () =>
  new AppError(ERROR_CODES.LINK_INVALID, 'This link no longer works', HttpStatus.BAD_REQUEST);
