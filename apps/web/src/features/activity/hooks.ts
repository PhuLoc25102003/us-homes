'use client';

import { useInfiniteQuery } from '@tanstack/react-query';
import { browserApi } from '@/lib/api/client';
import { activityOptions, listingActivityOptions, type ActivityFilter } from './queries';

export const useActivity = (filter: ActivityFilter) =>
  useInfiniteQuery(activityOptions(filter, browserApi));

export const useListingActivity = (id: string) =>
  useInfiniteQuery(listingActivityOptions(id, browserApi));
