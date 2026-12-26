'use client';

import { MAX_SET_HOMES, type Client, type ManagedListing } from '@homes/shared';
import { HousePlus, X } from 'lucide-react';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { ComposerTool } from '@/components/common/composer-tool';
import { DebouncedInput } from '@/components/common/debounced-input';
import { LinkDialog } from '@/components/common/link-dialog';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { routes } from '@/lib/routes';
import { useClientHomes } from '@/lib/use-client-homes';
import { useLocalePath } from '@/lib/use-locale-path';
import { formatUsd, tokenUrl } from '@/lib/utils';
import { useHomeSets, useSendHomes } from '../hooks';

interface Sent {
  link: string;
  emailed: boolean;
}

/**
 * Chọn vài căn gửi cho khách, hiện ngay trong cuộc trò chuyện và gửi kèm mail. Chỉ đưa link khi mail
 * không đi được, như khách gọi điện không để lại email: lúc đó agent phải tự nhắn.
 */
export function SendHomes({ client }: { client: Pick<Client, 'id' | 'name'> }) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const [link, setLink] = useState<string | null>(null);
  const { name } = client;
  return (
    <>
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogTrigger asChild>
          <ComposerTool icon={HousePlus} name={t('homeSet.send')} short={t('reply.tool.homes')} />
        </DialogTrigger>
        <DialogContent className="max-w-3xl">
          <DialogTitle className="font-display text-h1 font-light break-words">
            {t('homeSet.sendTo', { name })}
          </DialogTitle>
          <DialogDescription className="mt-2 text-text-muted">
            {t('homeSet.hint')}
          </DialogDescription>
          <SendForm
            clientId={client.id}
            onSent={(next) => {
              setIsOpen(false);
              if (next.emailed) toast.success(t('homeSet.linkTitle'));
              else setLink(next.link);
            }}
          />
        </DialogContent>
      </Dialog>
      <LinkDialog
        isOpen={link !== null}
        onOpenChange={() => setLink(null)}
        link={link ?? ''}
        title={t('homeSet.linkTitle')}
        hint={t('visitTime.notEmailed', { name })}
        label={t('visitTime.linkLabel')}
        shareTitle={t('forYou.title')}
      />
    </>
  );
}

function SendForm({ clientId, onSent }: { clientId: string; onSent: (sent: Sent) => void }) {
  const { t } = useTranslation();
  const id = useId();
  const toPath = useLocalePath();
  const send = useSendHomes(clientId);
  const [picked, setPicked] = useState<ManagedListing[]>([]);
  const [message, setMessage] = useState('');
  const [isMissingHome, setIsMissingHome] = useState(false);
  const toggle = (home: ManagedListing) => {
    setIsMissingHome(false);
    setPicked((homes) =>
      homes.some((other) => other.id === home.id)
        ? homes.filter((other) => other.id !== home.id)
        : [...homes, home],
    );
  };
  return (
    <form
      noValidate
      className="mt-6 grid gap-x-8 gap-y-4 sm:grid-cols-2"
      onSubmit={(event) => {
        event.preventDefault();
        if (picked.length === 0) {
          setIsMissingHome(true);
          return;
        }
        send.mutate(
          { listingIds: picked.map((home) => home.id), message },
          {
            onSuccess: ({ token, emailed }) =>
              onSent({ link: tokenUrl(toPath(routes.homesForYou), token), emailed }),
          },
        );
      }}
    >
      <HomePicker clientId={clientId} picked={picked} onToggle={toggle} />
      <div className="flex min-w-0 flex-col gap-4">
        <div className="flex flex-col gap-2">
          <p role="status" className="text-small font-medium">
            {t('homeSet.picked', { chosen: picked.length, max: MAX_SET_HOMES })}
          </p>
          <ul className="flex flex-col gap-1 empty:hidden">
            {picked.map((home) => (
              <li
                key={home.id}
                className="flex items-center justify-between gap-2 rounded-md bg-primary-soft ps-3 font-medium"
              >
                <span className="min-w-0 py-2 break-words">{home.addressLine}</span>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={t('homeSet.remove', { address: home.addressLine })}
                  onClick={() => toggle(home)}
                >
                  <X aria-hidden className="size-5" />
                </Button>
              </li>
            ))}
          </ul>
          <FieldError>{isMissingHome ? t('homeSet.chooseOne') : null}</FieldError>
        </div>
        <Field>
          <FieldLabel htmlFor={`${id}-message`}>{t('homeSet.message')}</FieldLabel>
          <Textarea
            id={`${id}-message`}
            rows={5}
            maxLength={500}
            value={message}
            onChange={(event) => setMessage(event.target.value)}
          />
        </Field>
      </div>
      <div className="flex flex-col gap-2 sm:col-span-2 sm:items-end">
        <FieldError>
          {send.isError ? t(send.isHomeGone ? 'homeSet.homeGone' : 'homeSet.failed') : null}
        </FieldError>
        <Button type="submit" loading={send.isPending}>
          {t('homeSet.send')}
        </Button>
      </div>
    </form>
  );
}

interface HomePickerProps {
  clientId: string;
  picked: ManagedListing[];
  onToggle: (home: ManagedListing) => void;
}

/** Gõ để tìm, mỗi lần hiện năm nhà khớp nhất. Nhà đã chọn nằm riêng một cột nên tìm tiếp không mất. */
function HomePicker({ clientId, picked, onToggle }: HomePickerProps) {
  const { t } = useTranslation();
  const id = useId();
  const [text, setText] = useState('');
  const homes = useClientHomes(text, 'active');
  const sets = useHomeSets(clientId);
  const sentBefore = new Set(
    sets.data?.pages.flatMap((page) =>
      page.data.flatMap((set) => set.homes.map((home) => home.id)),
    ),
  );
  const isFull = picked.length >= MAX_SET_HOMES;
  return (
    <fieldset className="flex min-w-0 flex-col gap-2">
      <legend className="mb-1 text-small font-medium">{t('client.homeSearch')}</legend>
      <label htmlFor={id} className="sr-only">
        {t('client.homeSearch')}
      </label>
      <DebouncedInput
        id={id}
        type="search"
        placeholder={t('client.homeSearch')}
        value={text}
        onCommit={setText}
      />
      {homes.isPending ? <Skeleton className="h-28" /> : null}
      {homes.isError ? (
        <div role="alert" className="flex flex-wrap items-center gap-2 text-small">
          {t('client.homesFailed')}
          <Button variant="secondary" onClick={() => void homes.refetch()}>
            {t('states.retry')}
          </Button>
        </div>
      ) : null}
      {homes.data?.length === 0 ? (
        <p role="status" className="text-small text-text-muted">
          {t('homeSet.noneForSale')}
        </p>
      ) : null}
      <div className="flex flex-col empty:hidden" aria-busy={homes.isPlaceholderData || undefined}>
        {homes.data?.map((home) => {
          const isPicked = picked.some((other) => other.id === home.id);
          return (
            <label
              key={home.id}
              className="flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-3 py-2 hover:bg-surface-muted has-checked:font-medium has-disabled:cursor-default has-disabled:opacity-50"
            >
              <input
                type="checkbox"
                className="size-5 shrink-0"
                checked={isPicked}
                disabled={isFull && !isPicked}
                onChange={() => onToggle(home)}
              />
              <span className="min-w-0 break-words">
                {home.addressLine}, {home.city}, {home.state}
                <span className="block text-small font-normal text-text-muted">
                  {formatUsd(home.priceUsd)}
                  {sentBefore.has(home.id) ? ` · ${t('homeSet.sentBefore')}` : null}
                </span>
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
