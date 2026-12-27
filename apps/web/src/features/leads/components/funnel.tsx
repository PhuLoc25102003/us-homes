'use client';

import { FUNNEL_DAYS, type Overview } from '@homes/shared';
import { useTranslation } from 'react-i18next';
import { PANEL } from '@/components/common/frame';
import { cn } from '@/lib/utils';

const STEPS = ['wrote', 'answered', 'toured', 'bought'] as const;

/** Khách gần đây đi được tới bước nào. Mọi thanh so với số khách đã nhắn, nên nhìn là thấy hụt ở đâu. */
export function Funnel({ funnel }: Pick<Overview, 'funnel'>) {
  const { t, i18n } = useTranslation();
  if (funnel.wrote === 0) return null;
  const percent = new Intl.NumberFormat(i18n.language, { style: 'percent' });
  return (
    <section className={cn(PANEL, 'sm:p-5')}>
      <h2 className="text-h3 font-semibold">{t('overview.funnel.title')}</h2>
      <p className="mt-1 text-small text-text-muted">
        {t('overview.funnel.hint', { count: FUNNEL_DAYS })}
      </p>
      <ol className="mt-5 flex flex-col gap-4">
        {STEPS.map((step) => {
          const share = funnel[step] / funnel.wrote;
          return (
            <li
              key={step}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 sm:grid-cols-[9rem_minmax(0,1fr)_6rem]"
            >
              <span>{t(`overview.funnel.${step}`)}</span>
              <span className="flex items-baseline justify-end gap-2 tabular-nums sm:order-last">
                <span className="text-h3 font-semibold">{funnel[step]}</span>
                <span className="w-10 text-end text-small text-text-muted">
                  {percent.format(share)}
                </span>
              </span>
              <span
                aria-hidden
                className="col-span-2 h-6 overflow-clip rounded-sm bg-surface-muted sm:col-span-1"
              >
                <span
                  className="block h-full rounded-e-sm bg-chart-1"
                  style={{ width: `${share * 100}%` }}
                />
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
