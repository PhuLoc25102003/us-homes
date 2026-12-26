'use client';

import type { Thread, ThreadLead } from '@homes/shared';
import { ChevronDown } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { AppLink } from '@/components/common/app-link';
import { AssignAgent } from '@/components/common/assign-agent';
import { CoveringNote } from '@/components/common/covering-note';
import { FollowUp } from '@/components/common/follow-up';
import { Avatar } from '@/components/common/person';
import { Button } from '@/components/ui/button';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { useAssignLead, useLeadFollowUp } from '../hooks';
import { ContactButtons, HomeLine, MessageTour } from './message-parts';

export interface LeadViewer {
  id: string;
  /** Ký cuối tin nhắn soạn sẵn. */
  name: string;
  /** Quản lý thấy khách của cả công ty và chuyển được cho người khác. */
  canAssign: boolean;
}

/** Trả lời khách này thì họ đọc ở đâu. */
export function ClientKind({ thread }: { thread: Thread }) {
  const { t } = useTranslation();
  const hasEmail = thread.leads.some(({ email }) => email);
  return t(
    thread.hasAccount ? 'inbox.hasAccount' : hasEmail ? 'inbox.guest' : 'inbox.guestNoEmail',
  );
}

function HandledBy({ thread, viewer }: { thread: Thread; viewer: LeadViewer }) {
  const { name, agent, leads } = thread;
  // Chuyển một tin là chuyển cả cuộc.
  const assign = useAssignLead(leads[0]?.id ?? '');
  if (viewer.canAssign) return <AssignAgent about={name} agent={agent} assign={assign} />;
  return agent && agent.id !== viewer.id ? <CoveringNote name={agent.name} /> : null;
}

function AskedHomeWork({
  lead,
  about,
  isOpen,
}: {
  lead: ThreadLead;
  about: string;
  isOpen: boolean;
}) {
  const { t } = useTranslation();
  const { id, listing, status, outcome, note, remindOn } = lead;
  return (
    <details open={isOpen} className="fold group/home border-t border-border">
      <summary className="flex cursor-pointer list-none items-center gap-2 rounded-md py-3 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1">
          <HomeLine listing={listing} label={t(`inbox.status.${status}`)} />
        </span>
        <ChevronDown
          aria-hidden
          className="size-5 shrink-0 text-text-muted transition-transform group-open/home:rotate-180"
        />
      </summary>
      <div className="flex flex-col gap-2 pb-4">
        <MessageTour {...lead} />
        <FollowUp
          about={about}
          {...{ status, outcome, note, remindOn }}
          followUp={useLeadFollowUp(id)}
        />
      </div>
    </details>
  );
}

const unique = (values: (string | null)[]) => [
  ...new Set(values.filter((value) => value !== null)),
];

interface Props {
  thread: Thread;
  viewer: LeadViewer;
}

/** Khách là ai, liên hệ thế nào, đã hỏi những căn nào và việc nội bộ của từng căn. */
export function ClientPanel({ thread, viewer }: Props) {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const { name, photoUrl, leads, samePhone } = thread;
  const emails = unique(leads.map(({ email }) => email));
  const phones = unique(leads.map(({ phone }) => phone));
  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center gap-3 pe-12 2xl:pe-0">
        <Avatar name={name} photoUrl={photoUrl} className="size-14 text-body" />
        <div className="min-w-0">
          <p className="text-h3 font-semibold break-words">{name}</p>
          <p className="text-small text-text-muted">
            <ClientKind thread={thread} />
          </p>
        </div>
      </div>
      {emails.length + phones.length > 0 ? (
        <div className="flex flex-col gap-2">
          {emails.map((email) => (
            <ContactButtons key={email} email={email} phone={null} />
          ))}
          {phones.map((phone) => (
            <ContactButtons key={phone} email={null} phone={phone} />
          ))}
        </div>
      ) : null}
      {samePhone.length > 0 ? (
        <div className="rounded-lg bg-surface-muted p-4">
          <p className="text-small">{t('inbox.samePhone')}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {samePhone.map((other) => (
              <Button key={other.id} asChild variant="secondary" className="max-w-full">
                <AppLink href={toPath(routes.client(other.id))}>
                  <span className="truncate">{other.name}</span>
                </AppLink>
              </Button>
            ))}
          </div>
        </div>
      ) : null}
      <div className="flex flex-col">
        <h3 className="font-semibold">{t('inbox.homesAsked', { count: leads.length })}</h3>
        <p className="mt-1 mb-3 text-small text-text-muted">{t('inbox.team')}</p>
        {leads.map((lead, index) => (
          <AskedHomeWork
            key={lead.id}
            lead={lead}
            about={leads.length > 1 ? `${name}, ${lead.listing.addressLine}` : name}
            isOpen={index === 0}
          />
        ))}
        <div className="border-t border-border pt-4 empty:hidden">
          <HandledBy thread={thread} viewer={viewer} />
        </div>
      </div>
    </div>
  );
}
