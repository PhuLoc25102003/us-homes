'use client';

import { useQuery } from '@tanstack/react-query';
import { browserApi } from './api/client';
import { meOptions } from './api/me';

/** Người đang xem trang. `null` là khách, `undefined` là chưa biết. */
export function useMe() {
  return useQuery(meOptions(browserApi));
}
