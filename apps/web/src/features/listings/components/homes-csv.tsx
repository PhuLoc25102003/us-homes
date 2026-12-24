'use client';

import {
  LISTING_CSV_COLUMNS,
  LISTING_STATUSES,
  MAX_CSV_CHARS,
  MAX_CSV_HOMES,
  PROPERTY_TYPES,
  type ImportResult,
} from '@homes/shared';
import { Download, FileSpreadsheet, Upload } from 'lucide-react';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FilePicker } from '@/components/common/file-picker';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { FieldError } from '@/components/ui/field';
import { useAssignees } from '@/lib/use-assignees';
import { useCheckCsv, useDownloadHomes, useImportCsv } from '../hooks';
import { readHomesFile } from '../read-homes-file';
import type { ManagedFilter } from '../search-params';
import { AgentPicker } from './agent-picker';

interface Props {
  viewer: { id: string; canAssign: boolean };
  filter: ManagedFilter;
  /** Số nhà đang lọc, tức số nhà trong file tải về. */
  total: number;
  /** Lọc ra nhà chưa có ảnh: bảng tính không mang theo ảnh. */
  onShowNoPhotos: () => void;
}

/** Giá trị ghi trong file là tiếng Anh, cùng kiểu với file tải về. */
const inWords = (codes: readonly string[]) =>
  codes.map((code) => code.replaceAll('_', ' ')).join(', ');

/** Trang `Homes` để điền, có ô chọn Type và Status. Trang `Example` chỉ để xem. */
const TEMPLATE = '/files/homes-template.xlsx';

/** Tải danh sách nhà về bảng tính, hoặc thêm nhiều nhà từ bảng tính. */
export function HomesCsv(props: Props) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  return (
    // Đang thêm nhà thì không đóng, để người dùng thấy kết quả.
    <Dialog open={isOpen} onOpenChange={(next) => setIsOpen(next || isBusy)}>
      <DialogTrigger asChild>
        <Button variant="secondary">
          <FileSpreadsheet aria-hidden className="size-5" />
          {t('csv.open')}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-3xl">
        <DialogTitle className="font-display text-h1 font-light">{t('csv.title')}</DialogTitle>
        <DialogDescription className="mt-2 text-text-muted">{t('csv.hint')}</DialogDescription>
        <div className="mt-6 flex flex-col gap-6">
          <Export filter={props.filter} total={props.total} />
          <Import
            viewer={props.viewer}
            onBusy={setIsBusy}
            onShowNoPhotos={() => {
              setIsOpen(false);
              props.onShowNoPhotos();
            }}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Export({ filter, total }: Pick<Props, 'filter' | 'total'>) {
  const { t } = useTranslation();
  const download = useDownloadHomes();
  return (
    <section className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
      <h3 className="text-h3 font-semibold">{t('csv.download')}</h3>
      <Button
        variant="secondary"
        loading={download.isPending}
        disabled={total === 0}
        onClick={() => download.mutate(filter)}
      >
        <Download aria-hidden className="size-5" />
        {t('csv.downloadCount', { count: total })}
      </Button>
      <FieldError>{download.isError ? t('csv.downloadFailed') : null}</FieldError>
    </section>
  );
}

function Import({
  viewer,
  onBusy,
  onShowNoPhotos,
}: Pick<Props, 'viewer' | 'onShowNoPhotos'> & { onBusy: (isBusy: boolean) => void }) {
  const { t } = useTranslation();
  const id = useId();
  const people = useAssignees({ enabled: viewer.canAssign }).data ?? [];
  const [picked, setPicked] = useState<string | null>(null);
  // Quản lý mặc định là chính mình; ADMIN không đứng tên nhà nên phải chọn.
  const owner = picked ?? (people.some((person) => person.id === viewer.id) ? viewer.id : '');
  const [csv, setCsv] = useState<string | null>(null);
  const [progress, setProgress] = useState<ImportResult | null>(null);
  const [error, setError] = useState<'agent' | 'file' | null>(null);
  const check = useCheckCsv();
  const add = useImportCsv(setProgress);
  const agentId = viewer.canAssign ? owner : undefined;
  const checked = check.data;
  const ready = checked ? checked.total - checked.skipped.length : 0;
  const isInvalid = error === 'file' || check.isInvalid;

  const onPick = async ([file]: File[]) => {
    if (!file) return;
    setCsv(null);
    setProgress(null);
    add.reset();
    check.reset();
    if (agentId === '') return setError('agent');
    const text = await readHomesFile(file);
    if (!text || text.length > MAX_CSV_CHARS) return setError('file');
    setError(null);
    setCsv(text);
    check.mutate({ csv: text, agentId });
  };
  const onAdd = () => {
    if (!csv) return;
    onBusy(true);
    add.mutate({ csv, agentId }, { onSettled: () => onBusy(false) });
  };

  return (
    <section className="flex flex-col items-start gap-3 border-t border-border pt-6">
      <h3 className="text-h3 font-semibold">{t('csv.add')}</h3>
      <ol className="flex list-decimal flex-col gap-2 ps-5 text-small text-text-muted">
        <li>{t('csv.stepTemplate')}</li>
        <li>
          {t('csv.stepFill', { max: MAX_CSV_HOMES })}
          <span className="mt-1 block break-words">
            {LISTING_CSV_COLUMNS.type}: <bdi lang="en">{inWords(PROPERTY_TYPES)}</bdi>
          </span>
          <span className="block break-words">
            {LISTING_CSV_COLUMNS.status}: <bdi lang="en">{inWords(LISTING_STATUSES)}</bdi>
          </span>
        </li>
        <li>{t('csv.stepCheck')}</li>
      </ol>
      {viewer.canAssign ? (
        <div className="flex w-full flex-col gap-4">
          <AgentPicker
            id={id}
            people={people}
            value={owner}
            onChange={(next) => {
              setPicked(next);
              setError(null);
            }}
            error={error === 'agent' ? t('assign.required') : null}
          />
        </div>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button asChild variant="secondary">
          <a href={TEMPLATE} download>
            <Download aria-hidden className="size-5" />
            {t('csv.template')}
          </a>
        </Button>
        <FilePicker
          accept=".xlsx,.csv,text/csv"
          variant="secondary"
          loading={check.isPending}
          disabled={add.isPending}
          onPick={(files) => void onPick(files)}
        >
          <Upload aria-hidden className="size-5" />
          {t('csv.choose')}
        </FilePicker>
      </div>
      <FieldError>
        {isInvalid
          ? t('csv.invalid', { max: MAX_CSV_HOMES })
          : check.isError
            ? t('csv.checkFailed')
            : null}
      </FieldError>
      {checked && !progress ? (
        <>
          <p role="status" className="font-medium">
            {t('csv.ready', { count: ready })}
          </p>
          <Skipped skipped={checked.skipped} />
          {ready > 0 ? (
            <Button loading={add.isPending} onClick={onAdd}>
              {t('csv.addCount', { count: ready })}
            </Button>
          ) : null}
        </>
      ) : null}
      {progress ? (
        <>
          <p role="status" className="font-medium">
            {add.isPending
              ? t('csv.adding', { done: progress.next ?? progress.total, total: progress.total })
              : t('csv.added', { count: progress.created })}
          </p>
          {add.isPending ? null : <Skipped skipped={progress.skipped} />}
          {add.isSuccess && progress.created > 0 ? (
            <Button onClick={onShowNoPhotos}>{t('csv.addPhotos')}</Button>
          ) : null}
        </>
      ) : null}
      <FieldError>{add.isError ? t('csv.addFailed') : null}</FieldError>
    </section>
  );
}

/** Dòng nào không thêm được và vì sao. Tên cột giữ tiếng Anh như trong file. */
function Skipped({ skipped }: Pick<ImportResult, 'skipped'>) {
  const { t } = useTranslation();
  if (skipped.length === 0) return null;
  return (
    <div className="w-full rounded-md bg-warning-soft text-small text-warning">
      <p className="p-3 pb-1 font-medium">{t('csv.skipped', { count: skipped.length })}</p>
      <ul
        tabIndex={0}
        aria-label={t('csv.skipped', { count: skipped.length })}
        className="flex max-h-48 flex-col gap-2 overflow-y-auto px-3 pb-3"
      >
        {skipped.map(({ row, address, problems }) => (
          <li key={row} className="break-words">
            {t('csv.row', { row })}
            {address ? (
              <>
                {' · '}
                <bdi>{address}</bdi>
              </>
            ) : null}
            <span className="block">
              {problems
                .filter((problem) => problem === 'duplicate' || problem === 'location')
                .map((problem) => t(`csv.${problem}`))}
              {problems.some((problem) => problem in LISTING_CSV_COLUMNS)
                ? t('csv.columns', {
                    columns: problems
                      .flatMap((problem) =>
                        problem === 'duplicate' || problem === 'location'
                          ? []
                          : [LISTING_CSV_COLUMNS[problem]],
                      )
                      .join(', '),
                  })
                : null}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
