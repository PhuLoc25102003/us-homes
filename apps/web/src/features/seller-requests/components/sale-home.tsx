'use client';

import type { SellerRequest } from '@homes/shared';
import { House } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { AppLink } from '@/components/common/app-link';
import { HomeField } from '@/components/common/home-field';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { FieldError } from '@/components/ui/field';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { useSetSaleHome } from '../hooks';

function PickHome({ id, onLinked }: { id: string; onLinked: () => void }) {
  const { t } = useTranslation();
  const [listingId, setListingId] = useState('');
  const link = useSetSaleHome(id);
  return (
    <form
      className="mt-6 flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        link.mutate(listingId, {
          onSuccess: () => {
            toast.success(t('mySale.linked'));
            onLinked();
          },
        });
      }}
    >
      <HomeField label={t('mySale.pickHome')} value={listingId} onChange={setListingId} />
      <FieldError>{link.isError ? t('mySale.linkFailed') : null}</FieldError>
      <Button type="submit" className="sm:self-end" loading={link.isPending} disabled={!listingId}>
        {t('mySale.link')}
      </Button>
    </form>
  );
}

/** Căn nhà đã đăng từ yêu cầu này. Gắn vào thì chủ nhà tự xem được số liệu của nó. */
export function SaleHome({ id, address, home }: Pick<SellerRequest, 'id' | 'address' | 'home'>) {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const [isOpen, setIsOpen] = useState(false);
  const unlink = useSetSaleHome(id);
  if (home) {
    return (
      <div className="flex flex-wrap items-center gap-x-4">
        <AppLink
          href={toPath(routes.editHome(home.id))}
          className="inline-flex min-h-11 items-center gap-2 underline"
        >
          <House aria-hidden className="size-5 shrink-0 text-primary" />
          {`${home.addressLine}, ${home.city}, ${home.state}`}
        </AppLink>
        <Button
          variant="ghost"
          loading={unlink.isPending}
          onClick={() =>
            unlink.mutate(null, {
              onSuccess: () => toast.success(t('mySale.unlinked')),
              onError: () => toast.error(t('mySale.linkFailed')),
            })
          }
        >
          {t('mySale.unlink')}
        </Button>
      </div>
    );
  }
  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant="secondary">
          <House aria-hidden className="size-5" />
          {t('mySale.link')}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-xl">
        <DialogTitle className="font-display text-h1 font-light">{t('mySale.link')}</DialogTitle>
        <DialogDescription className="mt-2 text-text-muted">
          {`${address}. ${t('mySale.linkHint')}`}
        </DialogDescription>
        <PickHome id={id} onLinked={() => setIsOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}
