'use client';

import { cn } from '@/lib/utils';
import { SHEET } from '@/components/common/frame';
import { createLeadSchema, MAX_TOUR_DAYS, TOUR_PARTS, type CreateLeadInput } from '@homes/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useId } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { AppLink } from '@/components/common/app-link';
import { useAuthPrompt } from '@/components/common/auth-prompt';
import { useBotCheck } from '@/components/common/bot-check';
import { FormProblems, LONG_FORM } from '@/components/common/form-problems';
import { RequiredNote } from '@/components/common/required-note';
import { Button } from '@/components/ui/button';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { routes } from '@/lib/routes';
import { useLocale } from '@/lib/use-locale';
import { useLocalePath } from '@/lib/use-locale-path';
import { useMe } from '@/lib/use-me';
import { localDay } from '@/lib/utils';
import { useCreateLead } from '../hooks';
import { OPEN_HOUSE_ANCHOR, useIsOpenHouseGuest } from '../open-house-guest';
import { ChoicePills } from '@/components/common/choice-pills';

/** Câu người mua hay quên hỏi. Hỏi về căn nhà, không hỏi về khu dân cư (luật Fair Housing). */
const QUESTIONS = ['available', 'offers', 'repairs', 'reason'] as const;

/** Ô không bắt buộc mà để trống là không có, không phải số điện thoại sai. */
const orUndefined = (value?: string) => value || undefined;

type FieldName = 'name' | 'email' | 'phone' | 'message' | 'tourDate';

type Props =
  | { listingId: string; homes?: undefined }
  /** Mở ngoài trang của một căn nhà: khách chọn căn muốn hỏi. */
  | { listingId?: undefined; homes: { value: string; label: string }[] };

/**
 * TCPA: lưu nguyên văn câu người dùng đã tick làm bằng chứng đồng ý. Câu này lấy từ i18n,
 * nên bản gửi đi luôn khớp với bản đang hiển thị.
 */
export function ContactAgentForm({ listingId, homes }: Props) {
  const { t } = useTranslation();
  const id = useId();
  const locale = useLocale();
  const create = useCreateLead();
  const consentText = t('lead.consentText');

  const form = useForm({
    ...LONG_FORM,
    resolver: zodResolver(createLeadSchema),
    defaultValues: {
      // Chỉ có một căn thì khỏi hỏi.
      listingId: listingId ?? (homes.length === 1 ? homes[0]?.value : '') ?? '',
      name: '',
      email: '',
      message: '',
      contactConsent: false,
      // Phải có sẵn: schema đòi câu này ngay lúc kiểm tra, khi khách để lại số điện thoại.
      consentText,
    },
  });
  // Khách quét mã ở cửa: agent cần biết người này đã ghé, khách không phải tự gõ.
  const isGuest = useIsOpenHouseGuest();
  useEffect(() => {
    if (isGuest && !form.getValues('message')) form.setValue('message', t('flyer.visited'));
  }, [isGuest, form, t]);
  // Đã đăng nhập thì khỏi gõ lại tên và email. Trang nằm trong cache nên chỉ trình duyệt biết là ai.
  // Nhân viên thì không: họ thường mở form này cho khách đứng cạnh.
  const { data: me } = useMe();
  useEffect(() => {
    if (me?.role !== 'BUYER') return;
    if (!form.getValues('name')) form.setValue('name', me.displayName);
    if (!form.getValues('email')) form.setValue('email', me.email);
  }, [me, form]);
  const { errors, isDirty, isSubmitting, submitCount } = form.formState;
  const tourPart = useWatch({ control: form.control, name: 'tourPart' });
  const hasPhone = useWatch({ control: form.control, name: 'phone', compute: Boolean });
  const { botCheck, withBotToken } = useBotCheck(isDirty);

  const onSubmit = form.handleSubmit(async (values) => {
    const input: CreateLeadInput = {
      ...values,
      locale,
      consentText: values.contactConsent ? consentText : undefined,
    };
    try {
      await withBotToken((turnstileToken) => create.mutateAsync({ ...input, turnstileToken }));
    } catch {
      /* hiển thị qua create.error */
    }
  });

  if (create.isSuccess) {
    return <Sent {...create.data} isMember={Boolean(me)} />;
  }

  /** Thêm vào cuối, giữ chữ khách đã gõ. */
  const ask = (question: string) => {
    const message = form.getValues('message') ?? '';
    if (message.includes(question)) return;
    form.setValue('message', [message.trim(), question].filter(Boolean).join('\n'), {
      shouldDirty: true,
    });
  };

  /** Bật thì chọn sẵn sáng mai, để khách chỉ sửa khi cần. */
  const toggleTour = (isOn: boolean) => {
    form.setValue('tourDate', isOn ? localDay(1) : undefined, { shouldDirty: true });
    form.setValue('tourPart', isOn ? 'morning' : undefined);
    form.clearErrors('tourDate');
  };

  const field = (name: FieldName) => ({
    id: `${id}-${name}`,
    invalid: Boolean(errors[name]),
    'aria-describedby': errors[name] ? `${id}-${name}-error` : undefined,
    ...form.register(name, name === 'phone' ? { setValueAs: orUndefined } : undefined),
  });
  const error = (name: FieldName | 'contactConsent') => (
    <FieldError id={`${id}-${name}-error`}>
      {errors[name] ? t(`lead.errors.${name}`) : null}
    </FieldError>
  );

  const labels = {
    listingId: t('lead.home'),
    name: t('lead.name'),
    email: t('lead.email'),
    phone: t('lead.phone'),
    tourDate: t('tour.day'),
    message: t('lead.message'),
    contactConsent: t('form.consent'),
  };
  const problems = (Object.keys(labels) as (keyof typeof labels)[])
    .filter((name) => errors[name])
    .map((name) => ({ id: `${id}-${name}`, label: labels[name] }));

  const serverMessage = create.isRateLimited
    ? t('lead.tooMany')
    : create.isError
      ? t('lead.error')
      : null;

  return (
    <form
      id={OPEN_HOUSE_ANCHOR}
      onSubmit={onSubmit}
      noValidate
      className={cn('flex flex-col gap-3', !homes && [SHEET, 'sm:p-6'])}
    >
      {homes ? (
        <Field>
          <FieldLabel htmlFor={`${id}-listingId`}>{t('lead.home')}</FieldLabel>
          <Controller
            control={form.control}
            name="listingId"
            render={({ field: home }) => (
              <Select
                id={`${id}-listingId`}
                ref={home.ref}
                searchable
                required
                invalid={Boolean(errors.listingId)}
                aria-describedby={errors.listingId ? `${id}-listingId-error` : undefined}
                value={home.value}
                onValueChange={home.onChange}
                onBlur={home.onBlur}
                options={
                  homes.length > 1 ? [{ value: '', label: t('lead.chooseHome') }, ...homes] : homes
                }
              />
            )}
          />
          <FieldError id={`${id}-listingId-error`}>
            {errors.listingId ? t('lead.errors.home') : null}
          </FieldError>
        </Field>
      ) : (
        <h2 className="font-display text-h1 font-light text-balance">
          {t(isGuest ? 'flyer.guestTitle' : 'lead.title')}
        </h2>
      )}
      <RequiredNote />
      <Field>
        <FieldLabel htmlFor={`${id}-name`}>{t('lead.name')}</FieldLabel>
        <Input shape="pill" required autoComplete="name" {...field('name')} />
        {error('name')}
      </Field>
      <Field>
        <FieldLabel htmlFor={`${id}-email`}>{t('lead.email')}</FieldLabel>
        <Input shape="pill" type="email" required autoComplete="email" {...field('email')} />
        {error('email')}
      </Field>
      <Field>
        <FieldLabel htmlFor={`${id}-phone`}>{t('lead.phone')}</FieldLabel>
        <Input shape="pill" type="tel" autoComplete="tel" {...field('phone')} />
        {error('phone')}
      </Field>
      <label className="flex min-h-11 items-center gap-3">
        <input
          type="checkbox"
          className="size-5 shrink-0"
          checked={tourPart !== undefined}
          onChange={(event) => toggleTour(event.target.checked)}
        />
        <span className="font-medium">{t('tour.want')}</span>
      </label>
      {tourPart ? (
        <div className="flex flex-col gap-3 border-s-2 border-border-strong ps-4">
          <Field>
            <FieldLabel htmlFor={`${id}-tourDate`}>{t('tour.day')}</FieldLabel>
            <Input
              shape="pill"
              type="date"
              required
              min={localDay(1)}
              max={localDay(MAX_TOUR_DAYS)}
              {...field('tourDate')}
            />
            {error('tourDate')}
          </Field>
          <ChoicePills
            name={`${id}-tourPart`}
            legend={t('tour.time')}
            options={TOUR_PARTS.map((value) => ({ value, label: t(`tour.parts.${value}`) }))}
            value={tourPart}
            onChange={(value) => form.setValue('tourPart', value ?? undefined)}
          />
          <p className="text-small text-text-muted">{t('tour.hint')}</p>
        </div>
      ) : null}
      <Field>
        <FieldLabel htmlFor={`${id}-message`}>{t('lead.message')}</FieldLabel>
        <Textarea rows={3} className="rounded-xl px-5 py-3" {...field('message')} />
        {error('message')}
      </Field>
      <div role="group" aria-label={t('ask.title')} className="grid grid-cols-2 gap-2">
        {QUESTIONS.map((name) => (
          <Button
            key={name}
            variant="secondary"
            className="h-auto px-3 text-small whitespace-normal"
            onClick={() => ask(t(`ask.${name}.question`))}
          >
            {t(`ask.${name}.label`)}
          </Button>
        ))}
      </div>
      <label className="flex items-start gap-3 text-small">
        <input
          id={`${id}-contactConsent`}
          type="checkbox"
          className="mt-0.5 size-5 shrink-0"
          // Có số điện thoại thì mới cần đồng ý cho gọi.
          required={hasPhone}
          aria-invalid={errors.contactConsent ? true : undefined}
          aria-describedby={errors.contactConsent ? `${id}-contactConsent-error` : undefined}
          {...form.register('contactConsent')}
        />
        <span className={hasPhone ? 'required-mark' : undefined}>{consentText}</span>
      </label>
      {error('contactConsent')}
      <FormProblems problems={problems} attempts={submitCount} />
      <FieldError>{serverMessage}</FieldError>
      <div className="flex flex-col">
        {botCheck}
        <Button type="submit" size="lg" loading={isSubmitting}>
          {t('lead.submit')}
        </Button>
      </div>
    </form>
  );
}

interface SentProps {
  id: string;
  agentName: string | null;
  isMember: boolean;
}

/** Gửi xong: đường tới cuộc trò chuyện. Khách thì cần tài khoản cùng email để đọc trả lời trên web. */
function Sent({ id, agentName: name, isMember }: SentProps) {
  const { t } = useTranslation();
  const toPath = useLocalePath();
  const { setPrompt } = useAuthPrompt();
  return (
    <div className="flex flex-col items-start gap-3 rounded-2xl bg-primary-soft p-6">
      <p role="status" className="text-primary">
        {name ? t('lead.successFrom', { name }) : t('lead.success')}
      </p>
      {isMember ? (
        <Button asChild>
          <AppLink href={toPath(routes.sentMessage(id))}>{t('lead.openChat')}</AppLink>
        </Button>
      ) : (
        <>
          <p className="text-small">{t('lead.joinHint')}</p>
          <Button
            variant="secondary"
            onClick={() => setPrompt({ mode: 'signup', reason: t('lead.joinHint') })}
          >
            {t('lead.join')}
          </Button>
        </>
      )}
    </div>
  );
}
