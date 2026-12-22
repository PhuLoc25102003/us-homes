'use client';

import { browserSupportsWebAuthn } from '@simplewebauthn/browser';
import { useSyncExternalStore } from 'react';

const subscribe = () => () => {};

/** Server coi như có, vì gần như mọi trình duyệt đều hỗ trợ và nút không bị nhảy ra sau. */
export const usePasskeySupport = () =>
  useSyncExternalStore(subscribe, browserSupportsWebAuthn, () => true);
