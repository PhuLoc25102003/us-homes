'use client';

import { SEARCH_GROUP_INVITE_DAYS } from '@homes/shared';
import { UserPlus } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { LinkDialog } from '@/components/common/link-dialog';
import { Button } from '@/components/ui/button';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { tokenUrl } from '@/lib/utils';
import { useInviteToGroup } from '../hooks';

/** Nút tạo link mời và hộp để gửi link đó. */
export function GroupInvite({ isFirst }: { isFirst: boolean }) {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const invite = useInviteToGroup();
  const [link, setLink] = useState('');
  const [isOpen, setIsOpen] = useState(false);

  const make = () =>
    invite.mutate(undefined, {
      onSuccess: (token) => {
        setLink(tokenUrl(toPath(routes.searchTogether), token));
        setIsOpen(true);
      },
      onError: () => toast.error(t('together.inviteFailed')),
    });

  return (
    <>
      <Button variant={isFirst ? 'primary' : 'secondary'} loading={invite.isPending} onClick={make}>
        <UserPlus aria-hidden className="size-5" />
        {t(isFirst ? 'together.invite' : 'together.inviteMore')}
      </Button>
      <LinkDialog
        isOpen={isOpen}
        onOpenChange={setIsOpen}
        link={link}
        title={t('together.linkTitle')}
        hint={t('together.linkHint', { count: SEARCH_GROUP_INVITE_DAYS })}
        label={t('together.linkLabel')}
        shareTitle={t('together.title')}
      />
    </>
  );
}
