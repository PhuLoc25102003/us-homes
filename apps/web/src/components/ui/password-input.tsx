'use client';

import { Eye, EyeOff } from 'lucide-react';
import { useState, type ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import { Input } from './input';

/** Ô mật khẩu có nút hiện chữ, để người dùng tự kiểm tra trước khi gửi. */
export function PasswordInput({ className, ...props }: Omit<ComponentProps<typeof Input>, 'type'>) {
  const { t } = useTranslation();
  const [isVisible, setIsVisible] = useState(false);
  const Icon = isVisible ? EyeOff : Eye;
  return (
    <div className="relative">
      <Input {...props} type={isVisible ? 'text' : 'password'} className={cn('pr-12', className)} />
      <button
        type="button"
        aria-label={t(isVisible ? 'login.hide' : 'login.show')}
        onClick={() => setIsVisible(!isVisible)}
        className="absolute inset-y-0 right-1 grid w-11 cursor-pointer place-items-center rounded-md text-text-muted hover:text-text"
      >
        <Icon aria-hidden className="size-5" />
      </button>
    </div>
  );
}
