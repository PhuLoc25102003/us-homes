'use client';

import { useTranslation } from 'react-i18next';
import { AccountError } from '@/components/common/account-error';
import { MessageListSkeleton } from '@/components/common/message-list';
import { EmptyState } from '@/components/common/state-views';
import { useClient } from '../hooks';
import { HomeSets } from './home-sets';
import { ClientMessages, type LeadViewer } from './lead-list';
import { ContactButtons } from './message-parts';
import { SendHomes } from './send-homes';

/** Mọi thứ về một khách: cách liên hệ, nhà đã gửi, tin nhắn, buổi hẹn và ghi chú. */
export function ClientProfile({ id, viewer }: { id: string; viewer: LeadViewer }) {
  const { t } = useTranslation();
  const client = useClient(id);
  if (client.isPending) return <MessageListSkeleton label={t('states.loading')} />;
  if (client.isMissing) {
    return <EmptyState title={t('client.missingTitle')} description={t('client.missingHint')} />;
  }
  if (!client.data) {
    return (
      <AccountError
        error={client.error ?? new Error('No data')}
        onRetry={() => void client.refetch()}
      />
    );
  }
  return (
    <>
      <div className="flex flex-wrap gap-2">
        <SendHomes client={client.data} />
        <ContactButtons {...client.data} />
      </div>
      <section aria-labelledby="sent-homes" className="flex flex-col gap-4">
        <h2 id="sent-homes" className="font-display text-h1 font-light text-balance">
          {t('homeSet.sent')}
        </h2>
        <HomeSets clientId={id} />
      </section>
      <section aria-labelledby="client-messages" className="flex flex-col gap-4">
        <div>
          <h2 id="client-messages" className="font-display text-h1 font-light text-balance">
            {t('client.messages')}
          </h2>
          <p className="mt-1 max-w-[65ch] text-text-muted">{t('client.messagesHint')}</p>
        </div>
        <ClientMessages id={id} viewer={viewer} />
      </section>
    </>
  );
}
