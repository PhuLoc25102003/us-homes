'use client';

import {
  createListingSchema,
  findFairHousingPhrases,
  LISTING_STATUSES,
  PROPERTY_TYPES,
  type CreateListingFields,
  type CreateListingInput,
  type ListingDetail,
  type ManagedListingDetail,
} from '@homes/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { useQueryStates } from 'nuqs';
import { useId, type ComponentProps, type ReactNode } from 'react';
import { Controller, useForm, useWatch, type Control } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { AppLink } from '@/components/common/app-link';
import { FRAME } from '@/components/common/frame';
import { FormProblems, LONG_FORM } from '@/components/common/form-problems';
import { LeaveGuard } from '@/components/common/leave-guard';
import { RequiredNote } from '@/components/common/required-note';
import { Button } from '@/components/ui/button';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { routes } from '@/lib/routes';
import { useAssignees } from '@/lib/use-assignees';
import { useLocalePath } from '@/lib/use-locale-path';
import { cn } from '@/lib/utils';
import { useSaveListing } from '../hooks';
import { managedParsers, serializeManaged } from '../search-params';
import { AgentPicker } from './agent-picker';
import { FeatureFields } from './feature-fields';
import { HomeDraft } from './home-draft';
import { RoomFields } from './room-fields';
import { parseNumber, toCopyValues, toFormValues, toUpdate } from '../listing-form-values';

const NEW_HOME = {
  status: 'active',
  type: 'single_family',
  addressLine: '',
  city: '',
  state: '',
  postalCode: '',
  description: '',
} as const;

const SECTION = cn(FRAME, 'grid min-w-0 gap-4 p-4 sm:p-6 @sm:grid-cols-2 @xl:grid-cols-3');
/** `float` đưa tiêu đề vào trong khung; mặc định trình duyệt vẽ nó đè lên viền trên. */
const LEGEND = 'float-start text-h3 font-semibold col-span-full';

type TextName = 'addressLine' | 'city' | 'state' | 'postalCode';
type NumberName =
  | 'priceUsd'
  | 'beds'
  | 'baths'
  | 'sqft'
  | 'lotSqft'
  | 'yearBuilt'
  | 'stories'
  | 'garageSpaces'
  | 'renovatedYear'
  | 'roofYear'
  | 'hoaMonthlyUsd'
  | 'propertyTaxYearlyUsd'
  | 'latitude'
  | 'longitude';

/** Mọi ô có thể sai, theo thứ tự trên màn hình. */
const ORDER = [
  'priceUsd',
  'addressLine',
  'city',
  'state',
  'postalCode',
  'latitude',
  'longitude',
  'beds',
  'baths',
  'sqft',
  'lotSqft',
  'yearBuilt',
  'renovatedYear',
  'roofYear',
  'stories',
  'garageSpaces',
  'hoaMonthlyUsd',
  'propertyTaxYearlyUsd',
  'description',
] as const satisfies (TextName | NumberName | 'description')[];
/** Ô còn lại để trống được. Toạ độ chỉ hiện khi không tự tìm ra địa chỉ, lúc đó thì phải có. */
const REQUIRED = new Set<string>([
  'priceUsd',
  'addressLine',
  'city',
  'state',
  'postalCode',
  'latitude',
  'longitude',
  'beds',
  'baths',
]);

type FormControl = Control<CreateListingFields, unknown, CreateListingInput>;

/** Nhắc, không chặn: cụm từ có thể hợp lệ tuỳ ngữ cảnh. Tách riêng để gõ phím chỉ render phần này. */
function FairHousingNotice({ control }: { control: FormControl }) {
  const { t } = useTranslation();
  const phrases = findFairHousingPhrases(useWatch({ control, name: 'description' }) ?? '');
  return (
    <div role="status">
      {phrases.length > 0 ? (
        <p className="mt-2 rounded-md bg-warning-soft p-4 text-small text-warning">
          {t('manage.fairHousing', { phrases: phrases.map((phrase) => `“${phrase}”`).join(', ') })}
        </p>
      ) : null}
    </div>
  );
}

/** Người đang thêm nhà chọn được ai đứng tên. ADMIN không tự đứng tên nên không có `defaultId`. */
export interface AgentChoice {
  defaultId: string;
}

interface Props {
  home?: ListingDetail;
  agentChoice?: AgentChoice | null;
  /** Điền sẵn thông tin của nhà này, trừ địa chỉ. */
  copyOf?: ManagedListingDetail | null;
  /** Giữ nháp cho người này. Bỏ trống thì không giữ. */
  draft?: { userId: string; onStartOver: () => void };
  /** Nhà mới vừa được lưu, trước khi sang trang sửa. */
  onCreated?: (id: string) => void;
}

/** Thêm nhà, hoặc sửa nhà khi có `home`. */
export function ListingForm({ home, agentChoice, copyOf, draft, onCreated }: Props) {
  const { t } = useTranslation();
  const id = useId();
  const router = useRouter();
  const toPath = useLocalePath();
  const save = useSaveListing();
  // Link sửa nhà mang theo bộ lọc của danh sách, nên lưu hay huỷ đều về đúng chỗ đang xem.
  const [listState] = useQueryStates(managedParsers);
  const listHref = serializeManaged(toPath(routes.manageHomes), listState);
  const form = useForm<CreateListingFields, unknown, CreateListingInput>({
    ...LONG_FORM,
    resolver: zodResolver(createListingSchema),
    defaultValues: {
      ...NEW_HOME,
      features: [],
      rooms: [],
      ...(copyOf ? toCopyValues(copyOf) : {}),
      ...(agentChoice ? { agentId: copyOf?.assignedAgent?.id ?? agentChoice.defaultId } : {}),
    },
    // Có bản mới từ server thì cập nhật ô chưa sửa, giữ nguyên ô đang gõ dở.
    values: home ? toFormValues(home) : undefined,
    resetOptions: { keepDirtyValues: true },
  });
  const { errors, isDirty, submitCount } = form.formState;
  const { isNotLocated } = save;

  const people = useAssignees({ enabled: Boolean(agentChoice) }).data ?? [];

  const onSubmit = form.handleSubmit((values) =>
    save.mutate(home ? { id: home.id, values: toUpdate(values) } : { id: null, values }, {
      onSuccess: (homeId) => {
        toast.success(t('manage.saved', { address: values.addressLine }));
        if (!home) onCreated?.(homeId);
        // Nhà mới mở tiếp phần ảnh: thấy ảnh đang tải lên, hoặc thêm ảnh nếu chưa chọn.
        router.push(home ? listHref : `${toPath(routes.editHome(homeId))}#photos`);
      },
    }),
  );

  const problems = [
    ...(errors.agentId ? [{ id: `${id}-agent`, label: t('assign.homeAgent') }] : []),
    ...ORDER.filter((name) => errors[name]).map((name) => ({
      id: `${id}-${name}`,
      label: t(`manage.fields.${name}`),
    })),
    ...(errors.rooms ? [{ id: `${id}-rooms`, label: t('manage.sections.rooms') }] : []),
  ];

  const control = (name: TextName | NumberName | 'description') => ({
    id: `${id}-${name}`,
    required: REQUIRED.has(name),
    invalid: Boolean(errors[name]),
    'aria-describedby': errors[name] ? `${id}-${name}-error` : undefined,
  });
  const wrap = (name: TextName | NumberName | 'description', input: ReactNode) => (
    <Field>
      <FieldLabel htmlFor={`${id}-${name}`}>{t(`manage.fields.${name}`)}</FieldLabel>
      {input}
      <FieldError id={`${id}-${name}-error`}>
        {errors[name] ? t(`manage.errors.${name}`) : null}
      </FieldError>
    </Field>
  );
  const text = (name: TextName, props: ComponentProps<'input'> = {}) =>
    wrap(name, <Input {...props} {...control(name)} {...form.register(name)} />);
  const number = (name: NumberName, inputMode: 'numeric' | 'decimal' | 'text' = 'numeric') =>
    wrap(
      name,
      <Input
        inputMode={inputMode}
        autoComplete="off"
        {...control(name)}
        {...form.register(name, { setValueAs: parseNumber })}
      />,
    );

  return (
    <form onSubmit={onSubmit} noValidate className="@container flex min-w-0 flex-col gap-6">
      {/* Nhà mới đã có bản nháp giữ chữ. */}
      {home ? <LeaveGuard isDirty={isDirty && !save.isSuccess} /> : null}
      {draft ? <HomeDraft form={form} isSaved={save.isSuccess} {...draft} /> : null}
      {copyOf ? (
        <p className="rounded-md bg-primary-soft px-4 py-3">
          {t('draft.copied', { address: copyOf.addressLine })}
        </p>
      ) : null}
      <RequiredNote />
      {agentChoice ? (
        <fieldset className={SECTION}>
          <legend className={LEGEND}>{t('assign.homeTitle')}</legend>
          <Controller
            control={form.control}
            name="agentId"
            render={({ field }) => (
              <AgentPicker
                id={id}
                ref={field.ref}
                people={people}
                value={field.value ?? ''}
                onChange={field.onChange}
                error={errors.agentId ? t('assign.required') : null}
              />
            )}
          />
        </fieldset>
      ) : null}

      <fieldset className={SECTION}>
        <legend className={LEGEND}>{t('manage.sections.price')}</legend>
        {number('priceUsd')}
        <Field>
          <FieldLabel htmlFor={`${id}-status`}>{t('manage.status')}</FieldLabel>
          <Controller
            control={form.control}
            name="status"
            render={({ field }) => (
              <Select
                id={`${id}-status`}
                ref={field.ref}
                value={field.value}
                onValueChange={field.onChange}
                onBlur={field.onBlur}
                options={LISTING_STATUSES.map((status) => ({
                  value: status,
                  label: t(`listing.status.${status}`),
                }))}
              />
            )}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor={`${id}-type`}>{t('filters.type')}</FieldLabel>
          <Controller
            control={form.control}
            name="type"
            render={({ field }) => (
              <Select
                id={`${id}-type`}
                ref={field.ref}
                value={field.value}
                onValueChange={field.onChange}
                onBlur={field.onBlur}
                options={PROPERTY_TYPES.map((type) => ({
                  value: type,
                  label: t(`filters.types.${type}`),
                }))}
              />
            )}
          />
        </Field>
      </fieldset>

      <fieldset className={SECTION}>
        <legend className={LEGEND}>{t('manage.sections.address')}</legend>
        <div className="col-span-full">{text('addressLine', { autoComplete: 'off' })}</div>
        {text('city', { autoComplete: 'off' })}
        {text('state', { autoComplete: 'off', maxLength: 2 })}
        {text('postalCode', { autoComplete: 'off', inputMode: 'numeric', maxLength: 5 })}
        {isNotLocated ? (
          <>
            <p role="alert" className="rounded-md bg-warning-soft p-4 text-warning col-span-full">
              {t('manage.notLocated')}
            </p>
            {number('latitude', 'text')}
            {number('longitude', 'text')}
          </>
        ) : null}
      </fieldset>

      <fieldset className={SECTION}>
        <legend className={LEGEND}>{t('manage.sections.details')}</legend>
        {number('beds')}
        {number('baths', 'decimal')}
        {number('sqft')}
        {number('lotSqft')}
        {number('yearBuilt')}
        {number('renovatedYear')}
        {number('roofYear')}
        {number('stories')}
        {number('garageSpaces')}
        {number('hoaMonthlyUsd')}
        {number('propertyTaxYearlyUsd')}
        <div className="col-span-full">
          {wrap(
            'description',
            <Textarea rows={6} {...control('description')} {...form.register('description')} />,
          )}
          <FairHousingNotice control={form.control} />
        </div>
      </fieldset>

      <fieldset className={SECTION}>
        <legend className={LEGEND}>{t('manage.sections.features')}</legend>
        <FeatureFields form={form} />
      </fieldset>

      <fieldset id={`${id}-rooms`} className={SECTION}>
        <legend className={LEGEND}>{t('manage.sections.rooms')}</legend>
        <RoomFields form={form} />
      </fieldset>

      <FieldError>{save.isError && !isNotLocated ? t('manage.saveError') : null}</FieldError>
      {/* Form dài hơn màn hình, nên nút lưu dính ở đáy. */}
      <div className="sticky bottom-(--above-bottom-nav,1rem) z-5 rounded-lg border border-border-strong bg-surface p-2 shadow-md">
        <FormProblems problems={problems} attempts={submitCount} isOneRow />
        <div className="flex gap-2 max-sm:*:min-w-0 max-sm:*:flex-auto max-sm:*:whitespace-normal">
          <Button type="submit" loading={save.isPending || save.isSuccess}>
            {t(home ? 'manage.save' : 'manage.publish')}
          </Button>
          <Button asChild variant="ghost">
            <AppLink href={listHref}>{t('manage.cancel')}</AppLink>
          </Button>
        </div>
      </div>
    </form>
  );
}
