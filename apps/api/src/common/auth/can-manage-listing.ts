import { isImportedListing } from '@homes/shared';
import type { CurrentUserData } from '../decorators/current-user.decorator';

export interface ResourceOwner {
  agentId: string | null;
  brokerageId: string | null;
}

export interface ListingOwner extends ResourceOwner {
  source: string;
}

/**
 * Agent sửa nhà của mình, quản lý sửa nhà của công ty mình, ADMIN sửa mọi nhà. Nhà từ MLS thì không
 * ai sửa được trên web.
 */
export function canManageListing(owner: ListingOwner, user: CurrentUserData): boolean {
  if (isImportedListing(owner.source)) return false;
  return owner.agentId === user.id || managesCompanyOf(owner, user);
}

/** Quản lý đụng tới mọi thứ của công ty mình, ADMIN tới mọi công ty. */
function managesCompanyOf(owner: ResourceOwner, user: CurrentUserData): boolean {
  if (user.role === 'ADMIN') return true;
  return (
    user.role === 'BROKER_ADMIN' &&
    user.brokerageId !== null &&
    owner.brokerageId === user.brokerageId
  );
}

/** Không gồm chính mình: tự gỡ bảo vệ của mình phải qua trang tài khoản, có hỏi mật khẩu. */
export function canManageStaff(member: ResourceOwner, user: CurrentUserData): boolean {
  return member.agentId !== user.id && managesCompanyOf(member, user);
}
