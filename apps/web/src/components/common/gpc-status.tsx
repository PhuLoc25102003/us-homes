'use client';

import { useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';

const subscribe = () => () => {};
const readSignal = () =>
  (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl === true;

/** Trình duyệt này có gửi tín hiệu Global Privacy Control không. Server không biết nên để trống. */
export function GpcStatus() {
  const { t } = useTranslation();
  const isOn = useSyncExternalStore(subscribe, readSignal, () => null);
  return (
    <p role="status" className="min-h-12">
      {isOn === null ? null : t(isOn ? 'legal.gpcOn' : 'legal.gpcOff')}
    </p>
  );
}
