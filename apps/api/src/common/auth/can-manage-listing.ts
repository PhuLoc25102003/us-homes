import type { CurrentUserData } from '../decorators/current-user.decorator';

export interface ResourceOwner {
  agentId: string | null;
  brokerageId: string | null;
}

/** Agent sửa nhà của mình, quản lý sửa nhà của công ty mình, ADMIN sửa mọi nhà. */
export function canManageListing(owner: ResourceOwner, user: CurrentUserData): boolean {
  if (user.role === 'ADMIN' || owner.agentId === user.id) return true;
  return (
    user.role === 'BROKER_ADMIN' &&
    user.brokerageId !== null &&
    owner.brokerageId === user.brokerageId
  );
}
