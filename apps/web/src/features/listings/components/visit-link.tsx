'use client';

import { hasVisit, MAX_RATING, problemsOf, type SavedHome } from '@homes/shared';
import { ClipboardCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { AppLink } from '@/components/common/app-link';
import { Button } from '@/components/ui/button';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';

/** Mở sổ đi xem của một nhà đã lưu. Đã ghi rồi thì hiện điểm và số vấn đề. */
export function VisitLink({ home }: { home: SavedHome }) {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const summary = [
    home.rating === null ? null : t('visit.score', { rating: home.rating, max: MAX_RATING }),
    hasVisit(home) ? t('visit.problems', { count: problemsOf(home.checks).length }) : null,
  ].filter(Boolean);
  return (
    <Button asChild variant="ghost" className="h-auto min-w-0 justify-start px-2 text-start">
      <AppLink href={toPath(routes.visitNotes(home.id))}>
        <ClipboardCheck aria-hidden className="size-5 shrink-0" />
        <span>
          {summary.length > 0 ? summary.join(', ') : t('visit.title')}
          <span className="sr-only">
            {summary.length > 0 ? `, ${t('visit.title')}` : ''}, {home.addressLine}
          </span>
        </span>
      </AppLink>
    </Button>
  );
}
