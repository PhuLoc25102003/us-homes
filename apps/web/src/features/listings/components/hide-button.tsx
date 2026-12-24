'use client';

import type { ListingCard } from '@homes/shared';
import { Eye, EyeOff } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { hiddenHomes } from '../local-homes';

/** Bỏ một nhà khỏi kết quả tìm, hoặc cho nó hiện lại. */
export function HideButton({ listing, isHidden }: { listing: ListingCard; isHidden: boolean }) {
  const { t } = useTranslation();
  const { id, addressLine: address } = listing;
  const hide = () => {
    hiddenHomes.add(id);
    toast(t('hidden.done', { address }), {
      action: { label: t('saved.undo'), onClick: () => hiddenHomes.remove(id) },
    });
  };
  const Icon = isHidden ? Eye : EyeOff;
  return (
    <Button
      variant="secondary"
      size="icon"
      className="ms-auto"
      aria-label={t(isHidden ? 'hidden.unhide' : 'hidden.hide', { address })}
      onClick={isHidden ? () => hiddenHomes.remove(id) : hide}
    >
      <Icon aria-hidden className="size-5" />
    </Button>
  );
}
