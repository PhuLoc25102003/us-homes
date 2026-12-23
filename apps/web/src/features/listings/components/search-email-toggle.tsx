'use client';

import type { SavedSearch } from '@homes/shared';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { useSetSearchEmail } from '../hooks';
import { EmailToggle } from './email-toggle';

/** Không hiện khi server chưa gửi được email. */
export function SearchEmailToggle({ search, name }: { search: SavedSearch; name: string }) {
  const { t } = useTranslation();
  const setEmail = useSetSearchEmail(search.id);
  if (search.email === 'unavailable') return null;

  const isOn = search.email === 'on';
  return (
    <EmailToggle
      isOn={isOn}
      text={t(isOn ? 'searches.emailOn' : 'searches.emailOff')}
      label={t(isOn ? 'searches.emailOnNamed' : 'searches.emailNamed', { name })}
      isPending={setEmail.isPending}
      onClick={() =>
        setEmail.mutate(!isOn, {
          onSuccess: () =>
            toast.success(t(isOn ? 'searches.emailStopped' : 'searches.emailStarted')),
          onError: () => toast.error(t('searches.emailFailed')),
        })
      }
    />
  );
}
