'use client';

import type { ListingStatus } from '@homes/shared';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { browserApi } from './api/client';
import { clientHomesOptions } from './api/client-homes';

export function useClientHomes(text: string, status?: ListingStatus) {
  return useQuery({
    ...clientHomesOptions(text, status, browserApi),
    placeholderData: keepPreviousData,
  });
}
