'use client';

import type { AuthUser } from '@homes/shared';
import Image from 'next/image';
import { useState } from 'react';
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

/** Ảnh của một người. Chưa có, chưa được xem hoặc tải hỏng thì là chữ cái đầu của tên. */
export function Avatar({
  name,
  photoUrl,
  className,
}: {
  name: string;
  photoUrl: string | null;
  className?: string;
}) {
  const [brokenUrl, setBrokenUrl] = useState<string | null>(null);
  if (!photoUrl || photoUrl === brokenUrl) return <Initials name={name} className={className} />;
  return (
    <Image
      src={photoUrl}
      alt=""
      width={56}
      height={56}
      onError={() => setBrokenUrl(photoUrl)}
      className={cn('size-10 shrink-0 rounded-full bg-surface-muted object-cover', className)}
    />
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
