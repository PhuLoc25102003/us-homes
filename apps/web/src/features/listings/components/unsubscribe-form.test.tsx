import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { expect, it } from 'vitest';
import { apiUrl, server } from '@/test/server';
import { UnsubscribeForm } from './unsubscribe-form';

it.each([
  ['searches', '/saved-searches/unsubscribe'],
  ['prices', '/saved-homes/unsubscribe'],
] as const)('chỉ huỷ sau khi bấm nút, gửi đúng mã trong link: %s', async (list, path) => {
  const tokens: (string | null)[] = [];
  server.use(
    http.post(apiUrl(path), ({ request }) => {
      tokens.push(new URL(request.url).searchParams.get('token'));
      return new HttpResponse(null, { status: 204 });
    }),
  );
  render(
    <QueryClientProvider client={new QueryClient()}>
      <UnsubscribeForm token="a-token" list={list} />
    </QueryClientProvider>,
  );
  expect(tokens).toEqual([]);
  await userEvent.click(screen.getByRole('button', { name: 'Stop these emails' }));
  expect(await screen.findByRole('status')).toHaveTextContent('Done.');
  expect(tokens).toEqual(['a-token']);
});
