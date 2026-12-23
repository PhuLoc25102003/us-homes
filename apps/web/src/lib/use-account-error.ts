'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { HttpError } from './api/http-error';
import { routes } from './routes';
import { useLocalePath } from './use-locale-path';

/**
 * Phân loại lỗi tải dữ liệu dưới `/account`. 401 là hết phiên, nên chuyển
 * sang trang đăng nhập.
 */
export function useAccountError(error: Error): 'signed-out' | 'needs-mfa' | 'forbidden' | 'failed' {
  const router = useRouter();
  const loginPath = useLocalePath()(routes.login);
  const status = error instanceof HttpError ? error.status : null;

  useEffect(() => {
    if (status === 401) router.replace(loginPath);
  }, [status, router, loginPath]);

  if (status === 401) return 'signed-out';
  if (error instanceof HttpError && error.code === 'MFA_REQUIRED') return 'needs-mfa';
  return status === 403 ? 'forbidden' : 'failed';
}
