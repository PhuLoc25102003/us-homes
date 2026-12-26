'use client';

import type { SellerRequest } from '@homes/shared';
import { House, Link, Unlink } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { AppLink } from '@/components/common/app-link';
import { ComposerTool } from '@/components/common/composer-tool';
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

type Sale = Pick<SellerRequest, 'id' | 'address'>;

/** Gắn căn nhà đã đăng vào yêu cầu, để chủ nhà tự xem được số liệu của nó. Đứng trong khung viết. */
export function LinkHome({ id, address }: Sale) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <ComposerTool icon={Link} name={t('mySale.link')} />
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

/** Căn nhà đã gắn, và nút bỏ gắn. */
export function LinkedHome({ id, home }: { id: string; home: NonNullable<SellerRequest['home']> }) {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const unlink = useSetSaleHome(id);
  return (
    <div className="flex items-center gap-1">
      <AppLink
        href={toPath(routes.editHome(home.id))}
        className="inline-flex min-h-11 min-w-0 flex-1 items-center gap-2 underline"
      >
        <House aria-hidden className="size-5 shrink-0 text-primary" />
        <span className="min-w-0 break-words">
          {`${home.addressLine}, ${home.city}, ${home.state}`}
        </span>
      </AppLink>
      <Button
        variant="ghost"
        size="icon"
        aria-label={t('mySale.unlink')}
        title={t('mySale.unlink')}
        className="shrink-0 text-text-muted"
        loading={unlink.isPending}
        onClick={() =>
          unlink.mutate(null, {
            onSuccess: () => toast.success(t('mySale.unlinked')),
            onError: () => toast.error(t('mySale.linkFailed')),
          })
        }
      >
        {unlink.isPending ? null : <Unlink aria-hidden className="size-5" />}
      </Button>
    </div>
  );
}
