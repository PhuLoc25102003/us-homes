'use client';

import type { AgentSummary } from '@homes/shared';
import { Search } from 'lucide-react';
import { useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LoadMore } from '@/components/common/load-more';
import { EmptyState } from '@/components/common/state-views';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import type { Locale } from '@/lib/i18n/config';
import { agentAreas, filterAgents } from '../filter-agents';
import { AgentRows } from './agent-rows';

/** Số agent hiện mỗi lượt. Không nhiều hơn mức này thì cũng không cần ô tìm. */
const STEP = 8;

/**
 * Mọi agent của công ty, vài người hay vài trăm. Như trang khu vực, chữ tìm không lên URL và mọi
 * link vẫn nằm trong HTML tĩnh.
 */
export function AgentDirectory({ agents, locale }: { agents: AgentSummary[]; locale: Locale }) {
  const { t } = useTranslation();
  const id = useId();
  const list = useRef<HTMLDivElement>(null);
  const [text, setText] = useState('');
  const [area, setArea] = useState('');
  const [shown, setShown] = useState(STEP);
  const found = filterAgents(agents, text, area);

  const filter = (next: { text?: string; area?: string }) => {
    setText(next.text ?? text);
    setArea(next.area ?? area);
    setShown(STEP);
  };
  const showMore = () => setShown(shown + STEP);
  const pressMore = () => {
    showMore();
    // Đưa bàn phím tới người đầu tiên vừa hiện ra.
    requestAnimationFrame(() => list.current?.querySelectorAll('a')[shown]?.focus());
  };

  return (
    <div className="flex flex-col gap-6">
      {agents.length > STEP ? (
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-full sm:max-w-sm">
            <label htmlFor={`${id}-name`} className="sr-only">
              {t('agents.find')}
            </label>
            <Search
              aria-hidden
              className="pointer-events-none absolute top-1/2 start-4 size-5 -translate-y-1/2 text-text-muted"
            />
            <Input
              id={`${id}-name`}
              type="search"
              value={text}
              maxLength={100}
              placeholder={t('agents.find')}
              onChange={(event) => filter({ text: event.target.value })}
              className="rounded-full ps-12"
            />
          </div>
          <label htmlFor={`${id}-area`} className="sr-only">
            {t('agents.area')}
          </label>
          <Select
            id={`${id}-area`}
            shape="pill"
            searchable
            value={area}
            onValueChange={(value) => filter({ area: value })}
            options={[
              { value: '', label: t('agents.allAreas') },
              ...agentAreas(agents).map((value) => ({ value, label: value })),
            ]}
          />
          <p role="status" className="ms-auto text-text-muted">
            {t('agents.found', { count: found.length })}
          </p>
        </div>
      ) : null}
      {found.length === 0 ? (
        <EmptyState
          title={t('agents.noMatch')}
          description={t('agents.noMatchHint')}
          action={
            <Button variant="secondary" onClick={() => filter({ text: '', area: '' })}>
              {t('agents.showAll')}
            </Button>
          }
        />
      ) : (
        <div ref={list}>
          <AgentRows
            agents={found}
            nameAs="h2"
            shown={shown}
            isFirstOnPage
            locale={locale}
            t={(key, options) => t(key, options ?? {})}
          />
        </div>
      )}
      {found.length > shown ? (
        <LoadMore isLoading={false} onLoad={showMore} onPress={pressMore}>
          {t('agents.showMore')}
        </LoadMore>
      ) : null}
    </div>
  );
}
