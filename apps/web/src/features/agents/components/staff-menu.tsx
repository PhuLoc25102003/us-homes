'use client';

import type { StaffMember } from '@homes/shared';
import { Ellipsis } from 'lucide-react';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { ChangeStaffRole } from './change-staff-role';
import { RemoveStaff } from './remove-staff';
import { ResetStaffMfa } from './reset-staff-mfa';

/** Hộp hỏi lại mở từ menu. Menu đã đóng nên nơi mở phải tự lấy lại con trỏ, bằng `onClosed`. */
export interface MenuDialogProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  onClosed: () => void;
}

type Action = 'role' | 'remove' | 'mfa';
const ITEM = 'w-full justify-start rounded-md text-start';

interface Props {
  member: Pick<StaffMember, 'id' | 'name' | 'role' | 'mfaEnabled'>;
  /** Quản lý công ty. ADMIN chỉ gỡ được xác thực hai lớp. */
  canManage: boolean;
}

/** Việc làm với một nhân viên, gom vào một nút để danh sách dài vẫn dễ đọc. */
export function StaffMenu({ member: { id, name, role, mfaEnabled }, canManage }: Props) {
  const { t } = useTranslation();
  const trigger = useRef<HTMLButtonElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [action, setAction] = useState<Action | null>(null);
  const ask = (next: Action) => {
    setIsOpen(false);
    setAction(next);
  };
  const dialog = (of: Action) => ({
    isOpen: action === of,
    onOpenChange: (open: boolean) => setAction(open ? of : null),
  });
  const focusMenu = () => trigger.current?.focus();
  const nextRole = role === 'AGENT' ? 'BROKER_ADMIN' : 'AGENT';
  return (
    <>
      <Popover open={isOpen} onOpenChange={setIsOpen}>
        <PopoverTrigger asChild>
          <Button
            ref={trigger}
            variant="ghost"
            size="icon"
            aria-label={t('staff.actions', { name })}
          >
            <Ellipsis aria-hidden className="size-5" />
          </Button>
        </PopoverTrigger>
        <PopoverContent
          align="end"
          aria-label={t('staff.actions', { name })}
          className="flex w-64 flex-col p-2"
          // Hộp hỏi lại đang mở ra: không giành con trỏ của nó.
          onCloseAutoFocus={(event) => action && event.preventDefault()}
        >
          {canManage ? (
            <>
              <Button
                variant="ghost"
                className={ITEM}
                aria-label={t(`staff.make.${nextRole}.for`, { name })}
                onClick={() => ask('role')}
              >
                {t(`staff.make.${nextRole}.action`)}
              </Button>
              <Button
                variant="ghost"
                className={ITEM}
                aria-label={t('staff.removeFor', { name })}
                onClick={() => ask('remove')}
              >
                {t('staff.remove')}
              </Button>
            </>
          ) : null}
          {mfaEnabled ? (
            <Button
              variant="ghost"
              className={ITEM}
              aria-label={t('staff.resetFor', { name })}
              onClick={() => ask('mfa')}
            >
              {t('staff.reset')}
            </Button>
          ) : null}
        </PopoverContent>
      </Popover>
      {canManage ? (
        <>
          <ChangeStaffRole
            id={id}
            name={name}
            role={role}
            {...dialog('role')}
            onClosed={focusMenu}
          />
          <RemoveStaff id={id} name={name} {...dialog('remove')} onClosed={focusMenu} />
        </>
      ) : null}
      <ResetStaffMfa id={id} name={name} {...dialog('mfa')} onClosed={focusMenu} />
    </>
  );
}
