'use client';

import { Mail, Phone } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { AppLink } from '@/components/common/app-link';
import { LocalTime } from '@/components/common/local-time';
import { MessageItem, MessageList } from '@/components/common/message-list';
import { Button } from '@/components/ui/button';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { formatUsPhone } from '@/lib/utils';
import { useLeads } from '../hooks';

export function LeadList() {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  return (
    <MessageList
      query={useLeads()}
      emptyTitle={t('inbox.buyersEmptyTitle')}
      emptyHint={t('inbox.buyersEmptyHint')}
    >
      {({ id, name, email, phone, message, createdAt, listing }) => {
        const address = `${listing.addressLine}, ${listing.city}, ${listing.state}`;
        return (
          <MessageItem key={id}>
            <div className="flex flex-wrap items-baseline justify-between gap-x-4">
              <h2 className="text-h3 font-semibold break-words">{name}</h2>
              <LocalTime value={createdAt} className="text-small text-text-muted" />
            </div>
            {listing.isRemoved ? (
              <p className="text-small text-text-muted">{t('inbox.removedHome', { address })}</p>
            ) : (
              <AppLink
                href={toPath(routes.listing(listing))}
                className="inline-flex min-h-11 items-center self-start text-small underline"
              >
                {address}
              </AppLink>
            )}
            {message ? (
              <p className="max-w-[65ch] break-words whitespace-pre-line">{message}</p>
            ) : null}
            <div className="flex flex-wrap gap-2">
              <Button asChild variant="secondary" className="max-w-full">
                <a href={`mailto:${email}`}>
                  <Mail aria-hidden className="size-5 shrink-0" />
                  <span className="truncate">{email}</span>
                </a>
              </Button>
              {phone ? (
                <Button asChild variant="secondary">
                  <a href={`tel:${phone}`}>
                    <Phone aria-hidden className="size-5" />
                    {formatUsPhone(phone)}
                  </a>
                </Button>
              ) : null}
            </div>
          </MessageItem>
        );
      }}
    </MessageList>
  );
}
