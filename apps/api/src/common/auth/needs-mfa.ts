import type { ConfigService } from '@nestjs/config';
import { MFA_REQUIRED_ROLES, type Role } from '@homes/shared';
import type { Env } from '../../config/env';

/** Vai trò này phải bật xác thực hai lớp mới vào được khu làm việc. */
export const needsMfa = (role: Role, config: ConfigService<Env, true>): boolean =>
  config.get('STAFF_MFA_REQUIRED', { infer: true }) && MFA_REQUIRED_ROLES.includes(role);
