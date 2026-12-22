'use client';

import type { SavedSearch } from '@homes/shared';
import { Bell, BellRing } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { useSetSearchEmail } from '../hooks';

/** Không hiện khi server chưa gửi được email. */
export function SearchEmailToggle({ search, name }: { search: SavedSearch; name: string }) {
  const { t } = useTranslation();
  const setEmail = useSetSearchEmail(search.id);
  if (search.email === 'unavailable') return null;

  const isOn = search.email === 'on';
  const Icon = isOn ? BellRing : Bell;
  const onClick = () =>
    setEmail.mutate(!isOn, {
      onSuccess: () => toast.success(t(isOn ? 'searches.emailStopped' : 'searches.emailStarted')),
      onError: () => toast.error(t('searches.emailFailed')),
    });
  return (
    <Button
      variant="ghost"
      aria-pressed={isOn}
      aria-label={t('searches.emailNamed', { name })}
      loading={setEmail.isPending}
      onClick={onClick}
    >
      <Icon aria-hidden className="size-5" />
      {t(isOn ? 'searches.emailOn' : 'searches.emailOff')}
    </Button>
  );
}
