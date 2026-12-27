'use client';

import {
  LISTING_STATUSES,
  MAX_INT,
  type ListingStatus as Status,
  type ManagedListing,
} from '@homes/shared';
import { ChevronDown } from 'lucide-react';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Select } from '@/components/ui/select';
import { formatUsd } from '@/lib/utils';
import { useSaveListing } from '../hooks';
import { parseNumber } from '../listing-form-values';
import { ListingStatus } from './listing-status';

/** Giá và trạng thái trong danh sách. Bấm vào để đổi, không phải mở trang sửa nhà. */
export function QuickEdit({ listing }: { listing: ManagedListing }) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const label = t('quick.edit', { address: listing.addressLine });
  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          className="relative -mx-2 h-auto flex-wrap justify-start gap-x-2 gap-y-1 rounded-md px-2 text-start @5xl:flex-nowrap"
        >
          <span className="inline-flex items-center gap-1 text-h3 font-semibold tracking-tight @5xl:min-w-30 @5xl:text-body">
            {formatUsd(listing.priceUsd)}
            <ChevronDown aria-hidden className="size-4 text-text-muted" />
          </span>
          <ListingStatus status={listing.status} />
          <span className="sr-only">{label}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent aria-label={label}>
        <QuickEditForm listing={listing} onDone={() => setIsOpen(false)} />
      </PopoverContent>
    </Popover>
  );
}

function QuickEditForm({ listing, onDone }: { listing: ManagedListing; onDone: () => void }) {
  const { t } = useTranslation();
  const id = useId();
  const save = useSaveListing();
  const [price, setPrice] = useState(String(listing.priceUsd));
  const [status, setStatus] = useState<Status>(listing.status);
  const [isPriceWrong, setIsPriceWrong] = useState(false);
  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        const priceUsd = parseNumber(price);
        if (!Number.isInteger(priceUsd) || !priceUsd || priceUsd < 1 || priceUsd > MAX_INT) {
          setIsPriceWrong(true);
          document.getElementById(`${id}-price`)?.focus();
          return;
        }
        save.mutate(
          { id: listing.id, values: { priceUsd, status } },
          {
            onSuccess: () => {
              toast.success(t('manage.saved', { address: listing.addressLine }));
              onDone();
            },
          },
        );
      }}
    >
      <Field>
        <FieldLabel htmlFor={`${id}-price`}>{t('manage.fields.priceUsd')}</FieldLabel>
        <Input
          id={`${id}-price`}
          inputMode="numeric"
          autoComplete="off"
          required
          invalid={isPriceWrong}
          aria-describedby={isPriceWrong ? `${id}-price-error` : undefined}
          value={price}
          onChange={(event) => {
            setIsPriceWrong(false);
            setPrice(event.target.value);
          }}
        />
        <FieldError id={`${id}-price-error`}>
          {isPriceWrong ? t('manage.errors.priceUsd') : null}
        </FieldError>
      </Field>
      <Field>
        <FieldLabel htmlFor={`${id}-status`}>{t('manage.status')}</FieldLabel>
        <Select
          id={`${id}-status`}
          value={status}
          onValueChange={setStatus}
          options={LISTING_STATUSES.map((value) => ({
            value,
            label: t(`listing.status.${value}`),
          }))}
        />
      </Field>
      <FieldError>{save.isError ? t('manage.saveError') : null}</FieldError>
      <Button type="submit" loading={save.isPending}>
        {t('manage.save')}
      </Button>
    </form>
  );
}
