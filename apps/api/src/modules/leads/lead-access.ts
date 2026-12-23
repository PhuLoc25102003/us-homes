import { HttpStatus } from '@nestjs/common';
import { ERROR_CODES } from '@homes/shared';
import type { CurrentUserData } from '../../common/decorators/current-user.decorator';
import { AppError } from '../../common/errors/app-error';
import type { LeadScope } from './leads.repository';

export const scopeOf = (user: CurrentUserData): LeadScope =>
  user.role === 'BROKER_ADMIN' && user.brokerageId
    ? { brokerageId: user.brokerageId }
    : { assignedAgentId: user.id };

export const leadNotFound = () =>
  new AppError(ERROR_CODES.LEAD_NOT_FOUND, 'Lead not found', HttpStatus.NOT_FOUND);

export const linkInvalid = () =>
  new AppError(ERROR_CODES.LINK_INVALID, 'This link no longer works', HttpStatus.BAD_REQUEST);
