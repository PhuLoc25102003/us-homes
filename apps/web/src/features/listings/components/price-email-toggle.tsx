'use client';

import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { usePriceEmail, useSetPriceEmail } from '../hooks';
import { EmailToggle } from './email-toggle';

/** Email báo giảm giá mọi nhà đã lưu. Không hiện khi server chưa gửi được email. */
export function PriceEmailToggle() {
  const { t } = useTranslation();
  const { data: state = 'unavailable' } = usePriceEmail();
  const setEmail = useSetPriceEmail();
  if (state === 'unavailable') return null;

  const isOn = state === 'on';
  return (
    // Lề âm để chữ thẳng hàng với tiêu đề, vì nút nền trong có khoảng đệm.
    <div className="-ms-4">
      <EmailToggle
        isOn={isOn}
        text={t(isOn ? 'saved.priceEmailOn' : 'saved.priceEmailOff')}
        isPending={setEmail.isPending}
        onClick={() =>
          setEmail.mutate(!isOn, {
            onSuccess: () =>
              toast.success(t(isOn ? 'saved.priceEmailStopped' : 'saved.priceEmailStarted')),
            onError: () => toast.error(t('searches.emailFailed')),
          })
        }
      />
    </div>
  );
}
