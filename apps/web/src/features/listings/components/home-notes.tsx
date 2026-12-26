'use client';

import {
  hasVisit,
  MAX_RATING,
  problemsOf,
  SAVED_HOME_NOTE_MAX,
  VISIT_GROUPS,
  VISIT_ITEMS,
  type SavedHome,
  type Visit,
  type VisitItem,
  type VisitMark,
} from '@homes/shared';
import { NotebookPen, ThumbsUp, TriangleAlert, X } from 'lucide-react';
import { parseAsString, useQueryState } from 'nuqs';
import { useId, useRef, useState, type RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { useDebouncedCallback } from 'use-debounce';
import { AppLink } from '@/components/common/app-link';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { routes } from '@/lib/routes';
import { useLocalePath } from '@/lib/use-locale-path';
import { cn } from '@/lib/utils';
import { useSaveNote, useSaveVisit } from '../hooks';
import { ChoicePills } from '@/components/common/choice-pills';

const GROUPS = ['outside', 'inside', 'systems'] as const satisfies (keyof typeof VISIT_GROUPS)[];
const RATINGS = Array.from({ length: MAX_RATING }, (_, index) => index + 1);
const MARKS = [
  {
    mark: 'good',
    Icon: ThumbsUp,
    pressed: 'aria-pressed:border-success aria-pressed:bg-success-soft aria-pressed:text-success',
  },
  {
    mark: 'problem',
    Icon: TriangleAlert,
    pressed: 'aria-pressed:border-danger aria-pressed:bg-danger-soft aria-pressed:text-danger',
  },
] as const satisfies { mark: VisitMark; Icon: typeof ThumbsUp; pressed: string }[];

const SAVE_AFTER_MS = 800;
/** Chỉ đếm chữ khi sắp hết chỗ. */
const COUNT_FROM = 400;

/**
 * Mọi điều khách tự ghi về một nhà đã lưu: ghi chú, điểm, danh sách kiểm tra khi đi xem. Trên thẻ chỉ là
 * một nút tóm tắt; bấm thì mở hộp ngay tại chỗ. Nhà đang mở nằm trên URL (`?notes=`), nên tải lại vẫn
 * còn và nút quay lại của điện thoại đóng hộp.
 */
export function HomeNotes({ home }: { home: SavedHome }) {
  const { t } = useTranslation();
  const [openId, setOpenId] = useQueryState('notes', parseAsString);
  const noteBox = useRef<HTMLTextAreaElement>(null);
  const note = home.note.trim();
  const summary = [
    home.rating === null ? null : t('visit.score', { rating: home.rating, max: MAX_RATING }),
    hasVisit(home) ? t('visit.problems', { count: problemsOf(home.checks).length }) : null,
  ]
    .filter(Boolean)
    .join(', ');
  const isEmpty = !note && !summary;
  return (
    <Dialog
      open={openId === home.id}
      onOpenChange={(isOpen) =>
        void setOpenId(isOpen ? home.id : null, { history: isOpen ? 'push' : 'replace' })
      }
    >
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          className="h-auto w-full items-start justify-start px-2 py-2.5 text-start whitespace-normal"
        >
          <NotebookPen aria-hidden className="size-5 shrink-0" />
          <span className="flex min-w-0 flex-col gap-0.5">
            {isEmpty ? t('note.add') : null}
            {summary ? <span>{summary}</span> : null}
            {note ? (
              <span className="line-clamp-2 font-normal wrap-anywhere text-text-muted">{note}</span>
            ) : null}
            <span className="sr-only">
              {isEmpty ? '' : `${t('note.edit')}, `}
              {home.addressLine}
            </span>
          </span>
        </Button>
      </DialogTrigger>
      <DialogContent
        hasClose={false}
        // Đầu và chân đứng yên, chỉ phần giữa cuộn.
        className="flex max-w-2xl flex-col overflow-hidden scrollbar-gutter-auto p-0 sm:p-0 lg:max-w-6xl"
        onOpenAutoFocus={(event) => {
          // Có bàn phím thật thì gõ được ngay. Điện thoại thì để yên, không bật bàn phím che mất hộp.
          if (!window.matchMedia('(pointer: fine)').matches) return;
          event.preventDefault();
          noteBox.current?.focus();
        }}
      >
        <NotesForm home={home} noteBox={noteBox} />
      </DialogContent>
    </Dialog>
  );
}

function NotesForm({
  home,
  noteBox,
}: {
  home: SavedHome;
  noteBox: RefObject<HTMLTextAreaElement | null>;
}) {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const id = useId();
  const saveNote = useSaveNote(home.id);
  const saveVisit = useSaveVisit(home.id);
  // Giữ ở đây để nút đổi ngay khi bấm, và lưu hỏng thì không mất điều đã ghi.
  const [text, setText] = useState(home.note);
  const [visit, setVisit] = useState<Visit>({ rating: home.rating, checks: home.checks });
  // Đóng hộp giữa lúc đang gõ thì lưu ngay phần còn lại.
  const autosave = useDebouncedCallback((note: string) => saveNote.mutate(note), SAVE_AFTER_MS, {
    flushOnExit: true,
  });
  const change = (next: Partial<Visit>) => {
    const changed = { ...visit, ...next };
    setVisit(changed);
    saveVisit.mutate(changed);
  };
  const { rating, checks } = visit;
  const saves = [saveNote, saveVisit];

  let status = t('note.private');
  if (saves.some(({ isPaused }) => isPaused)) status = t('visit.offline');
  else if (saves.some(({ isPending }) => isPending)) status = t('note.saving');
  else if (saves.some(({ isSuccess }) => isSuccess)) status = t('note.saved');
  const hasFailed = saves.some(({ isError }) => isError);
  const retry = () => {
    if (saveNote.isError) saveNote.mutate(text.trim());
    if (saveVisit.isError) saveVisit.mutate(visit);
  };

  return (
    <>
      <div className="flex shrink-0 items-start justify-between gap-4 px-5 pt-5 sm:px-8 sm:pt-7">
        <div className="min-w-0">
          <DialogTitle className="font-display text-h1 font-light">{t('note.title')}</DialogTitle>
          <DialogDescription asChild>
            <p>
              <AppLink
                href={toPath(routes.listing(home))}
                className="inline-flex min-h-11 items-center break-words text-text-muted underline underline-offset-4"
              >
                {home.addressLine}
              </AppLink>
            </p>
          </DialogDescription>
        </div>
        <DialogClose asChild>
          <Button variant="ghost" size="icon" aria-label={t('note.close')}>
            <X aria-hidden className="size-5" />
          </Button>
        </DialogClose>
      </div>
      <div className="flex min-h-0 flex-col gap-6 overflow-y-auto overscroll-contain scrollbar-gutter-stable px-5 pt-2 pb-6 sm:px-8">
        <div className="grid gap-x-10 gap-y-6 lg:grid-cols-[1fr_auto]">
          <div className="flex min-w-0 flex-col gap-1.5">
            <label htmlFor={`${id}-note`} className="text-h3 font-semibold">
              {t('note.label')}
            </label>
            <Textarea
              ref={noteBox}
              id={`${id}-note`}
              rows={5}
              maxLength={SAVED_HOME_NOTE_MAX}
              className="resize-none overflow-y-auto wrap-anywhere"
              value={text}
              onFocus={({ target }) =>
                target.setSelectionRange(target.value.length, target.value.length)
              }
              onChange={(event) => {
                setText(event.target.value);
                autosave(event.target.value.trim());
              }}
            />
            {text.length >= COUNT_FROM ? (
              <p className="text-small text-text-muted">
                {t('note.left', { count: SAVED_HOME_NOTE_MAX - text.length })}
              </p>
            ) : null}
          </div>
          <ChoicePills
            name="rating"
            legend={t('visit.rating')}
            options={[
              ...RATINGS.map((value) => ({ value, label: value })),
              { value: null, label: t('visit.notRated') },
            ]}
            value={rating}
            onChange={(next) => change({ rating: next })}
          />
        </div>
        <div>
          <h3 className="text-h3 font-semibold">{t('visit.title')}</h3>
          <div className="mt-1 flex flex-wrap justify-between gap-x-6 text-text-muted">
            <p>
              {t('visit.progress', {
                count: VISIT_ITEMS.filter((item) => checks[item]).length,
                total: VISIT_ITEMS.length,
              })}
            </p>
            {/* Chia ba cột thì nút chỉ còn hình, nên nói nghĩa của hình một lần ở đây. */}
            <p aria-hidden className="flex gap-5 max-lg:hidden">
              {MARKS.map(({ mark, Icon }) => (
                <span key={mark} className="inline-flex items-center gap-2">
                  <Icon className="size-4" />
                  {t(`visit.marks.${mark}`)}
                </span>
              ))}
            </p>
          </div>
          <div className="grid gap-x-10 lg:grid-cols-3">
            {GROUPS.map((group) => (
              <section key={group} aria-labelledby={`${id}-${group}`} className="mt-5">
                <h4
                  id={`${id}-${group}`}
                  className="border-b border-border-strong pb-2 font-semibold"
                >
                  {t(`visit.groups.${group}`)}
                </h4>
                <ul>
                  {VISIT_GROUPS[group].map((item) => (
                    <CheckRow
                      key={item}
                      item={item}
                      value={checks[item]}
                      onChange={(mark) => change({ checks: { ...checks, [item]: mark } })}
                    />
                  ))}
                </ul>
              </section>
            ))}
          </div>
          <p className="mt-4 text-small text-text-muted">{t('visit.disclaimer')}</p>
        </div>
      </div>
      <div className="flex min-h-16 shrink-0 items-center justify-between gap-4 border-t border-border bg-surface px-5 py-2.5 sm:px-8">
        <p role="status" className="min-w-0 text-small text-text-muted">
          {hasFailed ? <span className="text-danger">{t('visit.failed')}</span> : status}
        </p>
        <div className="flex shrink-0 gap-2">
          {hasFailed ? (
            <Button variant="secondary" onClick={retry}>
              {t('states.retry')}
            </Button>
          ) : null}
          <DialogClose asChild>
            <Button>{t('note.done')}</Button>
          </DialogClose>
        </div>
      </div>
    </>
  );
}

/** Bấm lại nút đang chọn là bỏ chọn. */
function CheckRow({
  item,
  value,
  onChange,
}: {
  item: VisitItem;
  value: VisitMark | undefined;
  onChange: (mark: VisitMark | undefined) => void;
}) {
  const { t } = useTranslation();
  const name = t(`visit.items.${item}`);
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-border py-3 last:border-b-0 sm:flex-nowrap">
      <div className="min-w-0 max-sm:w-full">
        <p className="font-medium">{name}</p>
        <p className="text-small text-text-muted">{t(`visit.hints.${item}`)}</p>
      </div>
      <div role="group" aria-label={name} className="flex shrink-0 gap-2 max-sm:w-full">
        {MARKS.map(({ mark, Icon, pressed }) => (
          <Button
            key={mark}
            variant="secondary"
            aria-pressed={value === mark}
            title={t(`visit.marks.${mark}`)}
            className={cn('px-3 max-sm:flex-1 lg:size-11 lg:p-0', pressed)}
            onClick={() => onChange(value === mark ? undefined : mark)}
          >
            <Icon aria-hidden className="size-4" />
            <span className="lg:sr-only">{t(`visit.marks.${mark}`)}</span>
          </Button>
        ))}
      </div>
    </li>
  );
}
