'use client';

import type { HomeOpinion } from '@homes/shared';
import { Heart, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const CHOICES = [
  { value: 'liked', icon: Heart, chosen: 'border-primary bg-primary-soft text-primary' },
  { value: 'passed', icon: X, chosen: 'bg-surface-muted' },
] as const;

interface Props {
  address: string;
  opinion: HomeOpinion;
  onChoose: (next: HomeOpinion) => void;
  className?: string;
}

/** Khách thích căn này hay không. Bấm lại lần nữa là rút câu trả lời. */
export function HomeOpinionButtons({ address, opinion, onChoose, className }: Props) {
  const { t } = useTranslation();
  return (
    <div
      role="group"
      aria-label={t('forYou.about', { address })}
      className={cn('flex flex-wrap gap-2 *:flex-auto', className)}
    >
      {CHOICES.map(({ value, icon: Icon, chosen }) => {
        const isChosen = opinion === value;
        return (
          <Button
            key={value}
            variant="secondary"
            aria-pressed={isChosen}
            className={cn(isChosen && chosen)}
            onClick={() => onChoose(isChosen ? null : value)}
          >
            <Icon
              aria-hidden
              className={cn('size-5', isChosen && value === 'liked' && 'fill-current')}
            />
            {t(`forYou.${value}`)}
          </Button>
        );
      })}
    </div>
  );
}
