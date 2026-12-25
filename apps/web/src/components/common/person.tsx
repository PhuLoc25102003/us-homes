'use client';

import type { AuthUser } from '@homes/shared';
import { useTranslation } from 'react-i18next';
import { cn, initials } from '@/lib/utils';

/** Chữ cái đầu của tên trong hình tròn, để mắt bám theo từng người trong danh sách. */
export function Initials({ name, className }: { name: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        'grid size-10 shrink-0 place-items-center rounded-full bg-surface-muted text-small font-medium',
        className,
      )}
    >
      {initials(name)}
    </span>
  );
}

/** Vai trò: nhân viên có màu, người mua thì xám. */
export function RoleBadge({ role }: { role: AuthUser['role'] }) {
  const { t } = useTranslation();
  return (
    <span
      className={cn(
        'inline-block rounded-full px-2.5 py-1 text-tiny font-medium',
        role === 'BUYER' ? 'bg-surface-muted text-text-muted' : 'bg-primary-soft text-primary',
      )}
    >
      {t(`staff.roles.${role}`)}
    </span>
  );
}
