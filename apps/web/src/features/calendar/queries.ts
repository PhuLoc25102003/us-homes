import type { CalendarDaysQuery, CalendarQuery } from '@homes/shared';
import { queryOptions } from '@tanstack/react-query';
import { accountKey } from '@/lib/api/account-key';
import { toHttpError } from '@/lib/api/http-error';
import type { Api } from '@/lib/api/types';

export const calendarKeys = { all: [...accountKey, 'calendar'] as const };

/** Việc đến từ nhiều trang khác, nên mở lịch là hỏi lại. */
const staleTime = 0;

export function calendarDaysOptions(query: CalendarDaysQuery, api: Api) {
  return queryOptions({
    queryKey: [...calendarKeys.all, 'days', query],
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.GET('/api/v1/calendar/days', {
        params: { query },
        signal,
      });
      if (!data) throw toHttpError(response.status, error);
      return data.data;
    },
    staleTime,
  });
}

export function calendarOptions(query: CalendarQuery, api: Api) {
  return queryOptions({
    queryKey: [...calendarKeys.all, 'day', query],
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.GET('/api/v1/calendar', {
        params: { query },
        signal,
      });
      if (!data) throw toHttpError(response.status, error);
      return data.data;
    },
    staleTime,
  });
}
