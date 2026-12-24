'use client';

import type { CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { Toaster as Sonner } from 'sonner';

const TOKENS = {
  fontFamily: 'inherit',
  '--normal-bg': 'var(--surface)',
  '--normal-text': 'var(--text)',
  '--normal-border': 'var(--border-strong)',
  '--border-radius': 'var(--radius-md)',
} as CSSProperties;

/** Vùng hiện thông báo, đặt một lần trong `Providers`. Gọi bằng `toast()` của sonner. */
export function Toaster() {
  const { t } = useTranslation();
  return (
    <Sonner
      theme="light"
      style={TOKENS}
      mobileOffset={{ bottom: 'var(--above-bottom-nav, 16px)' }}
      containerAriaLabel={t('states.notifications')}
    />
  );
}
