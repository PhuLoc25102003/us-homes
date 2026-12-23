'use client';

import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { FieldError } from '@/components/ui/field';
import { useUnsubscribe, type EmailList } from '../hooks';

/** Phải bấm nút: phần mềm quét mail tự mở link thì không huỷ hộ được. */
export function UnsubscribeForm({ token, list }: { token: string; list: EmailList }) {
  const { t } = useTranslation();
  const unsubscribe = useUnsubscribe(list);
  if (unsubscribe.isSuccess) return <p role="status">{t('unsubscribe.done')}</p>;
  return (
    <>
      <FieldError>{unsubscribe.isError ? t(`unsubscribe.${list}.error`) : null}</FieldError>
      <Button
        className="mt-2 w-full"
        loading={unsubscribe.isPending}
        onClick={() => unsubscribe.mutate(token)}
      >
        {t('unsubscribe.submit')}
      </Button>
    </>
  );
}
