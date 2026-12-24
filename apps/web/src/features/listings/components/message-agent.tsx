'use client';

import type { ListingCard } from '@homes/shared';
import { MessageSquare } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { ContactAgentForm } from './contact-agent-form';

interface Props {
  name: string;
  /** Nhà đang bán của agent này. Tin nào cũng gắn với một căn. */
  homes: Pick<ListingCard, 'id' | 'addressLine' | 'city'>[];
}

/** Nhắn cho agent từ trang của họ. */
export function MessageAgent({ name, homes }: Props) {
  const { t } = useTranslation();
  const title = t('agents.message', { name });
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="highlight" className="max-sm:w-full sm:self-start">
          <MessageSquare aria-hidden className="size-5" />
          {title}
        </Button>
      </DialogTrigger>
      <DialogContent aria-describedby={undefined}>
        <DialogTitle className="mb-6 font-display text-h1 font-light break-words">
          {title}
        </DialogTitle>
        <ContactAgentForm
          homes={homes.map(({ id, addressLine, city }) => ({
            value: id,
            label: `${addressLine}, ${city}`,
          }))}
        />
      </DialogContent>
    </Dialog>
  );
}
