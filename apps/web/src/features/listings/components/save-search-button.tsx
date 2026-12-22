'use client';

import type { SavedSearchFilters } from '@homes/shared';
import { Bookmark } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { useAuthPrompt } from '@/components/common/auth-prompt';
import { Button } from '@/components/ui/button';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { useSaveSearch } from '../hooks';
import { toastWithLink } from './toast-with-link';

/** Lưu bộ lọc đang dùng. Lưu lại lần nữa không tạo bản thứ hai. */
export function SaveSearchButton({ filters }: { filters: SavedSearchFilters }) {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const { setPrompt } = useAuthPrompt();
  const save = useSaveSearch({
    onSaved: () =>
      toastWithLink(t('searches.saved'), {
        href: toPath(routes.savedHomes),
        label: t('searches.view'),
      }),
    onFailed: (reason) => {
      if (reason !== 'signed-out') {
        toast.error(t(reason === 'limit' ? 'searches.limit' : 'searches.saveFailed'));
        return;
      }
      setPrompt({ mode: 'login', reason: t('searches.loginRequired') });
    },
  });
  return (
    <Button variant="ghost" loading={save.isPending} onClick={() => save.mutate(filters)}>
      <Bookmark aria-hidden className="size-4" />
      {t('searches.save')}
    </Button>
  );
}
