import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import type { Metadata } from 'next';
import { BackLink } from '@/components/common/back-link';
import { PageHeading } from '@/components/common/page-heading';
import { meOptions } from '@/features/auth/queries';
import { ClientProfile } from '@/features/leads/components/client-profile';
import { clientOptions, homeSetsOptions, leadsOptions } from '@/features/leads/queries';
import { assigneesOptions } from '@/lib/api/assignees';
import { sessionApi } from '@/lib/api/server';
import { requireLocale } from '@/lib/i18n/params';
import { getT } from '@/lib/i18n/server';
import { localePath } from '@/lib/locale-path';
import { getQueryClient } from '@/lib/query-client';
import { routes } from '@/lib/routes';

type Props = PageProps<'/[locale]/account/inbox/[id]'>;

/** Tiêu đề không có tên khách: tên tab nằm lại trong lịch sử trình duyệt. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { t } = await getT(await requireLocale(params));
  return { title: t('client.profile'), robots: { index: false, follow: false } };
}

export default async function ClientPage({ params }: Props) {
  const locale = await requireLocale(params);
  const { id } = await params;
  const { t } = await getT(locale);
  const queryClient = getQueryClient();
  const api = await sessionApi();
  const [client, user] = await Promise.all([
    queryClient.fetchQuery(clientOptions(id, api)).catch(() => null),
    queryClient.fetchQuery(meOptions(api)).catch(() => null),
  ]);
  const canAssign = user?.role === 'BROKER_ADMIN';
  // Không mở được khách này thì phần dưới cũng không có gì để hiện.
  if (client) {
    await Promise.all([
      queryClient.prefetchInfiniteQuery(leadsOptions({ sameClientAs: id }, api)),
      queryClient.prefetchInfiniteQuery(homeSetsOptions(id, api)),
      canAssign && queryClient.prefetchQuery(assigneesOptions(api)),
    ]);
  }
  return (
    <>
      <PageHeading
        title={client?.name ?? t('client.profile')}
        back={<BackLink href={localePath(locale, routes.inbox)} label={t('inbox.title')} />}
      />
      <HydrationBoundary state={dehydrate(queryClient)}>
        <ClientProfile
          id={id}
          viewer={{ id: user?.id ?? '', name: user?.displayName ?? '', canAssign }}
        />
      </HydrationBoundary>
    </>
  );
}
