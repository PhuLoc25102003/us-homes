'use client';

import type { ClientTurn, HomeOpinion, Turn } from '@homes/shared';
import { CircleDashed, Heart, X } from 'lucide-react';
import Image from 'next/image';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { AppLink } from '@/components/common/app-link';
import { HomeOpinionButtons } from '@/components/common/home-opinion';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { cn, formatUsd } from '@/lib/utils';
import { useReceivedOpinion } from '../hooks';

type HomesReceived = Extract<ClientTurn, { kind: 'homes' }>;
type HomesSent = Extract<Turn, { kind: 'homes' }>;
type Home = HomesReceived['homes'][number];
/** Cuộc trò chuyện của khách, kèm mã trong link nếu họ không đăng nhập. */
export interface Chat {
  threadId: string;
  token?: string;
}

const ANSWERS = {
  liked: { icon: Heart, className: 'font-medium text-primary' },
  passed: { icon: X, className: 'text-text-muted' },
  none: { icon: CircleDashed, className: 'text-text-muted' },
};

function Answer({ opinion }: { opinion: HomeOpinion }) {
  const { t } = useTranslation();
  const { icon: Icon, className } = ANSWERS[opinion ?? 'none'];
  return (
    <p className={cn('flex items-center gap-2 text-small', className)}>
      <Icon aria-hidden className="size-5 shrink-0" />
      {t(`homeSet.answers.${opinion ?? 'none'}`)}
    </p>
  );
}

/** Ảnh, giá và địa chỉ. Nhà đã gỡ thì không còn trang để mở. */
function HomeSummary({ home, isRemoved = false }: { home: Home; isRemoved?: boolean }) {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const address = `${home.addressLine}, ${home.city}`;
  if (isRemoved) {
    return <p className="text-small text-text-muted">{t('inbox.removedHome', { address })}</p>;
  }
  return (
    <AppLink
      href={toPath(routes.listing(home))}
      className="group flex min-h-11 items-center gap-3 rounded-md"
    >
      <span className="relative h-16 w-24 shrink-0 overflow-hidden rounded-md bg-surface-muted">
        {home.coverPhotoUrl ? (
          <Image src={home.coverPhotoUrl} alt="" fill sizes="96px" className="object-cover" />
        ) : null}
      </span>
      <span className="min-w-0">
        <span className="block font-semibold">{formatUsd(home.priceUsd)}</span>
        <span className="block text-small break-words group-hover:underline">{address}</span>
        <span className="block text-small text-text-muted">
          {`${t('listing.beds', { count: home.beds })}, ${t('listing.baths', { count: home.baths })}`}
        </span>
      </span>
    </AppLink>
  );
}

/** Một lần gửi nhà, nằm giữa cuộc trò chuyện. Hai phía thấy cùng một hình. */
function Offer({
  title,
  message,
  hasHomes,
  children,
}: {
  title: string;
  message: string;
  hasHomes: boolean;
  children: ReactNode;
}) {
  return (
    <>
      <p className="mt-1 font-medium">{title}</p>
      {message ? (
        <p dir="auto" className="mt-1 break-words whitespace-pre-line">
          {message}
        </p>
      ) : null}
      {hasHomes ? (
        <ul className="mt-3 divide-y divide-border rounded-lg border border-border bg-surface *:flex *:flex-col *:gap-3 *:p-3">
          {children}
        </ul>
      ) : null}
    </>
  );
}

function ReceivedHome({ chat, set, home }: { chat: Chat; set: HomesReceived; home: Home }) {
  const { t } = useTranslation();
  const opinion = useReceivedOpinion(chat, set, home.id);
  return (
    <li>
      <HomeSummary home={home} />
      <HomeOpinionButtons
        address={home.addressLine}
        opinion={home.opinion}
        onChoose={(next) =>
          opinion.mutate(
            { next, previous: home.opinion },
            { onError: () => toast.error(t('forYou.failed')) },
          )
        }
      />
    </li>
  );
}

/** Phía khách: trả lời từng căn ngay ở đây. */
export function ReceivedHomes({ chat, set }: { chat: Chat; set: HomesReceived }) {
  const { t } = useTranslation();
  return (
    <Offer
      title={t('sent.homes', { count: set.homes.length })}
      message={set.message}
      hasHomes={set.homes.length > 0}
    >
      {set.homes.map((home) => (
        <ReceivedHome key={home.id} chat={chat} set={set} home={home} />
      ))}
    </Offer>
  );
}

/** Phía nhân viên: khách đã xem chưa, thích căn nào. */
export function SentHomes({ set: { homes, message, openedAt } }: { set: HomesSent }) {
  const { t } = useTranslation();
  return (
    <>
      <Offer
        title={t('homeSet.count', { count: homes.length })}
        message={message}
        hasHomes={homes.length > 0}
      >
        {homes.map(({ isRemoved, ...home }) => (
          <li key={home.id}>
            <HomeSummary home={home} isRemoved={isRemoved} />
            <Answer opinion={home.opinion} />
          </li>
        ))}
      </Offer>
      <p className="mt-2 text-small text-text-muted">
        {t(openedAt ? 'homeSet.opened' : 'homeSet.notOpened')}
      </p>
    </>
  );
}
