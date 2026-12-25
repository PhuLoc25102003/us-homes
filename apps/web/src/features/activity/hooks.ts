'use client';

import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { browserApi } from '@/lib/api/client';
import { activityOptions, listingActivityOptions, type ActivityFilter } from './queries';

export const useActivity = (filter: ActivityFilter) =>
  useQuery({ ...activityOptions(filter, browserApi), placeholderData: keepPreviousData });

export const useListingActivity = (id: string) =>
  useInfiniteQuery(listingActivityOptions(id, browserApi));
