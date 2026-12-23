'use client';

import type { Brokerage, ManagedListingDetail } from '@homes/shared';
import Image from 'next/image';
import { QRCodeSVG } from 'qrcode.react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { AccountError } from '@/components/common/account-error';
import { PrintButton } from '@/components/common/print-button';
import { LoadingState } from '@/components/common/state-views';
import { TabNav } from '@/components/common/tab-nav';
import { Skeleton } from '@/components/ui/skeleton';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { cn, formatNumber, formatUsd } from '@/lib/utils';
import { useManagedListing } from '../hooks';
import { OPEN_HOUSE_ANCHOR } from '../open-house-guest';
import { OpenHouseTime } from './open-house-time';

const SMALL_PHOTOS = 3;
/** Tờ in chỉ đủ chỗ cho vài buổi gần nhất. */
const MAX_DATES = 3;

/**
 * Một trang giấy Letter. Luôn nền trắng, kể cả khi web đang ở nền tối, và cao đúng một trang khi in.
 */
function Sheet({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <article
      className={cn(
        'mx-auto flex w-full max-w-[7.5in] scheme-light flex-col gap-5 rounded-lg border border-border bg-surface p-5 text-text sm:min-h-[10in] sm:p-8 print:h-[9.9in] print:min-h-0 print:max-w-none print:overflow-hidden print:rounded-none print:border-0 print:p-0',
        className,
      )}
    >
      {children}
    </article>
  );
}

function Facts({ home }: { home: ManagedListingDetail }) {
  const { t } = useTranslation();
  return (
    <p className="text-h3">
      {t('listing.beds', { count: home.beds })} · {t('listing.baths', { count: home.baths })}
      {home.sqft ? ` · ${t('listing.sqft', { value: formatNumber(home.sqft) })}` : ''}
    </p>
  );
}

function Dates({ home }: { home: ManagedListingDetail }) {
  const { t } = useTranslation();
  if (home.openHouses.length === 0) return null;
  return (
    <div className="rounded-md bg-primary-soft px-4 py-3">
      <p className="font-semibold">{t('openHouse.title')}</p>
      <ul>
        {home.openHouses.slice(0, MAX_DATES).map((openHouse) => (
          <li key={openHouse.id}>
            <OpenHouseTime openHouse={openHouse} />
          </li>
        ))}
      </ul>
    </div>
  );
}

interface SignedProps {
  home: ManagedListingDetail;
  brokerage: Brokerage | null;
}

/** Quảng cáo nhà phải nêu công ty môi giới và số giấy phép. */
function SignedBy({ home: { agent, attribution }, brokerage }: SignedProps) {
  const { t } = useTranslation();
  const name = attribution.listingBrokerage ?? brokerage?.name;
  const license =
    brokerage?.licenseNumber && brokerage.name === name
      ? t('footer.license', {
          state: brokerage.licenseState ?? '',
          number: brokerage.licenseNumber,
        })
      : null;
  return (
    <div className="flex min-w-0 items-center gap-4">
      {agent?.photoUrl ? (
        <Image
          src={agent.photoUrl}
          alt=""
          width={72}
          height={72}
          loading="eager"
          className="size-18 shrink-0 rounded-full object-cover"
        />
      ) : null}
      <div className="min-w-0 text-small">
        {agent ? (
          <p>
            <span className="block text-h3 font-semibold">{agent.displayName}</span>
            {agent.licenseNumber ? t('agents.license', { number: agent.licenseNumber }) : null}
          </p>
        ) : null}
        {name ? <p>{[name, license].filter(Boolean).join(', ')}</p> : null}
        <p className="text-text-muted">{t('footer.equal')}</p>
      </div>
    </div>
  );
}

function HomeSheet({ link, ...signed }: SignedProps & { link: string }) {
  const { t } = useTranslation();
  const { home } = signed;
  const [cover, ...photos] = home.photos;
  return (
    <Sheet>
      {cover ? (
        <div className="relative h-60 overflow-hidden rounded-md sm:h-auto sm:min-h-[3.4in] sm:flex-1">
          <Image
            src={cover.url}
            alt={cover.alt}
            fill
            loading="eager"
            sizes="7.5in"
            className="object-cover"
          />
        </div>
      ) : null}
      {photos.length >= SMALL_PHOTOS ? (
        <div className="grid shrink-0 grid-cols-3 gap-3">
          {photos.slice(0, SMALL_PHOTOS).map((photo) => (
            <div
              key={photo.url}
              className="relative aspect-3/2 overflow-hidden rounded-md max-sm:aspect-square"
            >
              <Image
                src={photo.url}
                alt={photo.alt}
                fill
                loading="eager"
                sizes="2.5in"
                className="object-cover"
              />
            </div>
          ))}
        </div>
      ) : null}
      <div>
        <h2 className="font-display text-h1 font-light">{home.addressLine}</h2>
        <p className="text-text-muted">{`${home.city}, ${home.state} ${home.postalCode}`}</p>
      </div>
      <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1">
        <p className="text-h1 font-semibold">{formatUsd(home.priceUsd)}</p>
        <Facts home={home} />
      </div>
      {home.description ? <p className="line-clamp-4">{home.description}</p> : null}
      <Dates home={home} />
      <div className="mt-auto flex items-end justify-between gap-6 border-t border-border-strong pt-5 max-sm:flex-col max-sm:items-start">
        <SignedBy {...signed} />
        <div className="flex shrink-0 items-center gap-4">
          <p className="max-w-36 text-small font-medium sm:text-end">{t('flyer.scan')}</p>
          <QRCodeSVG value={link} size={112} title={t('flyer.qrTitle')} role="img" />
        </div>
      </div>
    </Sheet>
  );
}

/** Đặt ở cửa buổi mở cửa: khách quét rồi tự để lại tên, khỏi chép tay. */
function SignSheet({ link, ...signed }: SignedProps & { link: string }) {
  const { t } = useTranslation();
  const { home } = signed;
  return (
    <Sheet className="text-center">
      <div>
        <h2 className="font-display text-city font-light">{t('flyer.welcome')}</h2>
        <p className="mt-3 text-h2">{home.addressLine}</p>
        <p className="text-text-muted">{`${home.city}, ${home.state} ${home.postalCode}`}</p>
      </div>
      <div className="my-auto flex flex-col items-center gap-6 py-4">
        <QRCodeSVG
          value={link}
          size={336}
          title={t('flyer.qrTitle')}
          role="img"
          className="h-auto w-full max-w-84"
        />
        <p className="max-w-[24ch] text-h1 font-semibold text-balance">{t('flyer.signIn')}</p>
        <p className="max-w-[45ch] text-text-muted">{t('flyer.signInHint')}</p>
      </div>
      <div className="flex justify-center border-t border-border-strong pt-5 text-start">
        <SignedBy {...signed} />
      </div>
    </Sheet>
  );
}

interface Props {
  id: string;
  sheet: 'flyer' | 'sign';
  brokerage: Brokerage | null;
  siteUrl: string;
}

export function Flyer({ id, sheet, brokerage, siteUrl }: Props) {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const query = useManagedListing(id);
  if (query.isPending) {
    return (
      <LoadingState label={t('states.loading')}>
        <Skeleton className="mx-auto h-[10in] max-w-[7.5in]" />
      </LoadingState>
    );
  }
  if (!query.data) return <AccountError error={query.error} onRetry={() => void query.refetch()} />;
  const home = query.data;
  const link = new URL(toPath(routes.listing(home)), siteUrl);
  const signLink = new URL(link);
  signLink.hash = OPEN_HOUSE_ANCHOR;
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4 print:hidden">
        <TabNav
          label={t('flyer.title')}
          tabs={[
            {
              href: toPath(routes.flyer(id)),
              label: t('flyer.home'),
              isCurrent: sheet === 'flyer',
            },
            {
              href: toPath(routes.openHouseSign(id)),
              label: t('flyer.sign'),
              isCurrent: sheet === 'sign',
            },
          ]}
        />
        <PrintButton />
        {home.agent ? null : <p className="w-full text-text-muted">{t('flyer.noAgent')}</p>}
      </div>
      {sheet === 'sign' ? (
        <SignSheet home={home} brokerage={brokerage} link={signLink.toString()} />
      ) : (
        <HomeSheet home={home} brokerage={brokerage} link={link.toString()} />
      )}
    </>
  );
}
