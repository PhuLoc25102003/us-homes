'use client';

import { mfaCodeSchema, type MfaCodeInput, type MfaSetup as Setup } from '@homes/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { QRCodeSVG } from 'qrcode.react';
import { useId } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { useConfirmMfa } from '../hooks';
import { CodeField } from './code-field';

const QR_SIZE = 184;

/** Quét mã rồi nhập mã đầu tiên. Mã QR giữ nền trắng ở cả giao diện tối để máy ảnh đọc được. */
export function MfaSetup({
  setup,
  onConfirmed,
  onCancel,
}: {
  setup: Setup;
  onConfirmed: () => void;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  const id = useId();
  const confirm = useConfirmMfa();
  const form = useForm<MfaCodeInput>({
    resolver: zodResolver(mfaCodeSchema),
    defaultValues: { code: '' },
  });
  const secret = new URL(setup.uri).searchParams.get('secret') ?? '';
  const error = form.formState.errors.code
    ? t('mfa.codeInvalid')
    : confirm.isCodeWrong
      ? t('mfa.codeWrong')
      : confirm.isError
        ? t('mfa.failed')
        : null;

  return (
    <form
      onSubmit={form.handleSubmit((values) => confirm.mutate(values, { onSuccess: onConfirmed }))}
      noValidate
      className="flex max-w-md flex-col gap-4"
    >
      <p>{t('mfa.scan')}</p>
      <QRCodeSVG
        value={setup.uri}
        size={QR_SIZE}
        marginSize={4}
        title={t('mfa.qrTitle')}
        role="img"
        className="rounded-md"
      />
      <p className="text-small text-text-muted">
        {t('mfa.manual')} <code className="font-mono break-all text-text">{secret}</code>
      </p>
      <CodeField
        id={`${id}-code`}
        label={t('mfa.code')}
        error={error}
        inputMode="numeric"
        {...form.register('code')}
      />
      <div className="flex flex-wrap gap-3">
        <Button type="submit" loading={confirm.isPending}>
          {t('mfa.turnOn')}
        </Button>
        <Button variant="secondary" onClick={onCancel}>
          {t('mfa.cancel')}
        </Button>
      </div>
    </form>
  );
}
