'use client';

import type { ListingCard } from '@homes/shared';
import { EyeOff } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Tooltip } from '@/components/ui/tooltip';
import { hiddenHomes } from '../local-homes';

/** Đủ lâu để đọc và kịp bấm hoàn tác. */
const TOAST_MS = 8000;

/** Bỏ một nhà khỏi kết quả tìm. Không hỏi lại vì hoàn tác được ngay, và xem lại được ở `HiddenHomes`. */
export function HideButton({ listing }: { listing: ListingCard }) {
  const { t } = useTranslation();
  const { id, addressLine: address } = listing;
  const hide = () => {
    hiddenHomes.add(id);
    toast(t('hidden.done', { address }), {
      description: t('hidden.where'),
      duration: TOAST_MS,
      action: { label: t('saved.undo'), onClick: () => hiddenHomes.remove(id) },
    });
  };
  return (
    <Tooltip label={t('hidden.tip')}>
      <Button
        variant="secondary"
        size="icon"
        className="ms-auto"
        aria-label={t('hidden.hide', { address })}
        onClick={hide}
      >
        <EyeOff aria-hidden className="size-5" />
      </Button>
    </Tooltip>
  );
}
