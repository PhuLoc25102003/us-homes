'use client';

import { useQueryClient } from '@tanstack/react-query';
import type { AuthUser } from '@homes/shared';
import { useState, type ReactNode } from 'react';
import { authKeys } from '../queries';

/**
 * Đưa người dùng đã đọc ở server vào cache trước khi nội dung bên trong render. `HydrationBoundary` không
 * làm được ở đây: header đã tạo sẵn query `me`, nên nó chờ tới sau khi render xong và trang chớp khung chờ.
 */
export function SeedMe({ user, children }: { user: AuthUser | null; children: ReactNode }) {
  const queryClient = useQueryClient();
  useState(() => {
    if (user && !queryClient.getQueryData(authKeys.me)) queryClient.setQueryData(authKeys.me, user);
  });
  return children;
}
