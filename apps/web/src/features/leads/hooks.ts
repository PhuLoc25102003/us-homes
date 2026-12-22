'use client';

import { useInfiniteQuery } from '@tanstack/react-query';
import { browserApi } from '@/lib/api/client';
import { leadsOptions } from './queries';

export function useLeads() {
  return useInfiniteQuery(leadsOptions(browserApi));
}
