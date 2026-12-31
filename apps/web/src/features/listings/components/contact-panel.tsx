'use client';

import { SquarePen } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { AppLink } from '@/components/common/app-link';
import { SHEET } from '@/components/common/frame';
import { Button } from '@/components/ui/button';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { useMe } from '@/lib/use-me';
import { cn } from '@/lib/utils';
import { useManagedListing } from '../hooks';
import { useIsOpenHouseGuest } from '../open-house-guest';
import { ContactAgentForm } from './contact-agent-form';

/** Form liên hệ. Người đang phụ trách căn nhà thì thấy đường tới trang sửa: họ không nhắn cho chính mình. */
export function ContactPanel({ listingId }: { listingId: string }) {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const { data: me } = useMe();
  // Máy của agent đặt ở cửa cho khách ghi tên: vẫn phải là form.
  const isGuest = useIsOpenHouseGuest();
  // API trả lỗi khi nhà không thuộc quyền người này: họ vẫn thấy form như mọi khách.
  const managed = useManagedListing(listingId, {
    enabled: Boolean(!isGuest && me && me.role !== 'BUYER'),
    retry: false,
  });
  if (isGuest || !managed.data) return <ContactAgentForm listingId={listingId} />;
  return (
    <section className={cn(SHEET, 'flex flex-col gap-3 sm:p-6')}>
      <h2 className="font-display text-h1 font-light text-balance">{t('listing.yours')}</h2>
      <p className="text-text-muted">{t('listing.yoursHint')}</p>
      <Button asChild>
        <AppLink href={toPath(routes.editHome(listingId))}>
          <SquarePen aria-hidden className="size-5" />
          {t('listing.editThis')}
        </AppLink>
      </Button>
    </section>
  );
}
