'use client';

import { LocateFixed } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useLocate } from '../hooks';
import { nearbyArea, type NearbyArea } from '../local-homes';
import { NOWHERE } from '../place';
import { PlaceSearch } from './place-search';

const PROBLEMS = {
  denied: 'nearby.denied',
  unavailable: 'nearby.unavailable',
  wholeState: 'nearby.wholeState',
} as const;

/**
 * Chọn nơi để xem nhà gần đó: vị trí của máy, hoặc gõ thành phố hay ZIP. Trình duyệt chỉ hỏi quyền khi
 * khách bấm nút. Lời nhắc có chỗ sẵn nên hiện ra không đẩy phần bên dưới.
 */
export function AreaPicker({ onChosen }: { onChosen?: () => void }) {
  const { t } = useTranslation();
  const [problem, setProblem] = useState<keyof typeof PROBLEMS | null>(null);
  const choose = (area: NearbyArea) => {
    nearbyArea.choose(area);
    onChosen?.();
  };
  const locate = useLocate({ onFound: choose, onFailed: setProblem });

  return (
    <div className="flex w-full max-w-md flex-col gap-3">
      <Button
        size="lg"
        loading={locate.isPending}
        onClick={() => {
          setProblem(null);
          locate.mutate();
        }}
      >
        {locate.isPending ? null : <LocateFixed aria-hidden className="size-5" />}
        {t('nearby.useLocation')}
      </Button>
      <PlaceSearch
        place={NOWHERE}
        className="flex-none lg:max-w-none"
        onChange={({ city, state, zip }) => {
          if (zip) choose({ zip });
          else if (city) choose({ city, ...(state ? { state } : {}) });
          else if (state) setProblem('wholeState');
        }}
      />
      <p
        role="status"
        className={cn(
          'min-h-[4lh] sm:min-h-[3lh] text-small',
          problem ? 'text-danger' : 'text-text-muted',
        )}
      >
        {t(problem ? PROBLEMS[problem] : 'nearby.privacy')}
      </p>
    </div>
  );
}
