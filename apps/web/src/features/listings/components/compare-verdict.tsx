'use client';

import { PANEL } from '@/components/common/frame';
import type { ListingDetail } from '@homes/shared';
import { Check, CircleHelp, Minus } from 'lucide-react';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { cn, formatNumber, formatUsd } from '@/lib/utils';
import {
  monthlyPayment,
  PRIORITIES,
  type MatchFact,
  type Priority,
  type Verdict,
} from '../compare';
import { PILL } from '@/components/common/choice-pills';

const FACT_ICONS = {
  best: { Icon: Check, className: 'text-primary' },
  behind: { Icon: Minus, className: 'text-text-muted' },
  unknown: { Icon: CircleHelp, className: 'text-text-muted' },
};

/** Hỏi khách cần gì nhất, rồi nói căn nào hợp hơn, được gì và mất gì. */
export function CompareVerdict({
  verdict,
  comparable,
  priorities,
  onChange,
}: {
  verdict: Verdict<ListingDetail>;
  /** Điều có đủ số liệu để so. Điều còn lại thì tắt nút và nói vì sao. */
  comparable: Priority[];
  priorities: Priority[];
  onChange: (priorities: Priority[]) => void;
}) {
  const { t } = useTranslation();
  const id = useId();
  const off = PRIORITIES.filter((priority) => !comparable.includes(priority));
  const canRank = verdict.kind !== 'onlyOne' && verdict.kind !== 'noneForSale';
  return (
    <div className={cn(PANEL, 'grid gap-x-16 gap-y-6 lg:grid-cols-2')}>
      {canRank ? (
        <fieldset>
          <legend className="mb-3 text-h3 font-semibold">{t('compare.question')}</legend>
          <div className="flex flex-wrap gap-2">
            {PRIORITIES.map((priority) => (
              <label key={priority} className={PILL}>
                <input
                  type="checkbox"
                  className="sr-only"
                  disabled={off.includes(priority)}
                  aria-describedby={off.includes(priority) ? `${id}-off` : undefined}
                  checked={priorities.includes(priority) && !off.includes(priority)}
                  onChange={({ target }) =>
                    onChange(
                      target.checked
                        ? [...priorities, priority]
                        : priorities.filter((other) => other !== priority),
                    )
                  }
                />
                {t(`compare.by.${priority}`)}
              </label>
            ))}
          </div>
          {off.length > 0 ? (
            <p id={`${id}-off`} className="mt-3 max-w-[55ch] text-small">
              {t('compare.notListed', {
                choices: off.map((priority) => t(`compare.by.${priority}`)),
                formatParams: { choices: { type: 'conjunction' } },
              })}
            </p>
          ) : null}
          <p className="mt-3 max-w-[55ch] text-small text-text-muted">{t('compare.how')}</p>
        </fieldset>
      ) : null}
      <div role="status">
        <Answer verdict={verdict} />
      </div>
    </div>
  );
}

function Answer({ verdict }: { verdict: Verdict<ListingDetail> }) {
  const { t } = useTranslation();
  switch (verdict.kind) {
    case 'ask':
      return <p className="max-w-[40ch] text-text-muted">{t('compare.ask')}</p>;
    case 'noneForSale':
      return <Title>{t('compare.noneTitle')}</Title>;
    case 'onlyOne':
      return <Title>{t('compare.onlyOneTitle', { address: verdict.home.addressLine })}</Title>;
    case 'tie':
      return (
        <>
          <Title>
            {t('compare.tieTitle', {
              homes: verdict.homes.map(({ addressLine }) => addressLine),
              formatParams: { homes: { type: 'conjunction' } },
            })}
          </Title>
          <p className="mt-3 text-text-muted">{t('compare.tieHint')}</p>
        </>
      );
    case 'match':
      return (
        <>
          <Title>{t('compare.matchTitle', { address: verdict.home.addressLine })}</Title>
          <ul className="mt-4 flex flex-col gap-2">
            {verdict.facts.map((fact) => (
              <Fact key={fact.priority} fact={fact} home={verdict.home} />
            ))}
          </ul>
        </>
      );
  }
}

function Title({ children }: { children: string }) {
  return (
    <h2 className="font-display text-h1 font-light tracking-tight text-balance break-words">
      {children}
    </h2>
  );
}

function Fact({ fact, home }: { fact: MatchFact<ListingDetail>; home: ListingDetail }) {
  const { t } = useTranslation();
  const { Icon, className } = FACT_ICONS[fact.kind];
  const show = (of: ListingDetail) => {
    switch (fact.priority) {
      case 'cost':
        return t('facts.monthly', { price: formatUsd(monthlyPayment(of)) });
      case 'space':
        return t('listing.sqft', { value: formatNumber(of.sqft ?? 0) });
      case 'rooms':
        return String(of.beds);
      case 'newer':
        return String(of.yearBuilt);
    }
  };
  return (
    <li className="flex items-start gap-2.5">
      <Icon aria-hidden className={`mt-0.5 size-5 shrink-0 ${className}`} />
      {fact.kind === 'unknown' ? t(`compare.unknownFact.${fact.priority}`) : null}
      {fact.kind === 'best' ? t(`compare.bestFact.${fact.priority}`, { mine: show(home) }) : null}
      {fact.kind === 'behind'
        ? t(`compare.behindFact.${fact.priority}`, {
            other: fact.other.addressLine,
            theirs: show(fact.other),
            mine: show(home),
          })
        : null}
    </li>
  );
}
