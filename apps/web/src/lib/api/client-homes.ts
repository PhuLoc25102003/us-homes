import type { ListingStatus } from '@homes/shared';
import { queryOptions } from '@tanstack/react-query';
import { accountKey } from './account-key';
import { toHttpError } from './http-error';
import type { Api } from './types';

/** Vài nhà khớp nhất trong những nhà mình quản lý, để chọn khi làm việc với khách. */
export function clientHomesOptions(text: string, status: ListingStatus | undefined, api: Api) {
  return queryOptions({
    queryKey: [...accountKey, 'client-homes', text, status ?? ''],
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.GET('/api/v1/listings/managed', {
        params: { query: { text, status, limit: 5 } },
        signal,
      });
      if (!data) throw toHttpError(response.status, error);
      return data.data;
    },
  });
}
