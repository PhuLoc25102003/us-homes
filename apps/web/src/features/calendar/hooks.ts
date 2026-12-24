'use client';

import type { CalendarDaysQuery, CalendarQuery, CreateCalendarNoteInput } from '@homes/shared';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { browserApi } from '@/lib/api/client';
import { toHttpError } from '@/lib/api/http-error';
import { calendarDaysOptions, calendarKeys, calendarOptions } from './queries';

export function useCalendarDays(query: CalendarDaysQuery) {
  return useQuery({
    ...calendarDaysOptions(query, browserApi),
    placeholderData: keepPreviousData,
  });
}

export function useCalendar(query: CalendarQuery) {
  return useQuery(calendarOptions(query, browserApi));
}

export function useAddNote() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: CreateCalendarNoteInput) => {
      const { error, response } = await browserApi.POST('/api/v1/calendar/notes', { body: input });
      if (!response.ok) throw toHttpError(response.status, error);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: calendarKeys.all }),
  });
}

export function useRemoveNote() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error, response } = await browserApi.DELETE('/api/v1/calendar/notes/{id}', {
        params: { path: { id } },
      });
      if (!response.ok) throw toHttpError(response.status, error);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: calendarKeys.all }),
  });
}
