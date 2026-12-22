import type { CurrentUserData } from '../decorators/current-user.decorator';

export interface ResourceOwner {
  agentId: string | null;
  brokerageId: string | null;
}

/** Agent sửa nhà của mình, quản lý sửa nhà của công ty mình, ADMIN sửa mọi nhà. */
export function canManageListing(owner: ResourceOwner, user: CurrentUserData): boolean {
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
