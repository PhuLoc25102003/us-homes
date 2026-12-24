'use client';

import { Turnstile, type TurnstileInstance } from '@marsidev/react-turnstile';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { env } from '@/env';
import { currentTheme } from '@/lib/theme';

/** Quá thời gian này thì gửi không kèm token, API từ chối và form báo lỗi như thường. */
const TOKEN_TIMEOUT_MS = 15_000;
const SITE_KEY = env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

/**
 * Chống bot cho form công khai. Không có khoá thì `botCheck` là `null` và form gửi như thường.
 * Truyền `isDirty` của form: khách bắt đầu điền mới tải script của Cloudflare, người chỉ xem trang
 * thì không. Phần lớn khách không thấy gì, Cloudflare chỉ hiện ô xác nhận khi nghi ngờ.
 */
export function useBotCheck(isDirty: boolean) {
  const { i18n } = useTranslation();
  const widget = useRef<TurnstileInstance>(null);
  const [isVisible, setIsVisible] = useState(false);

  /** Gọi `send` kèm token. Mỗi token dùng một lần, nên gửi xong thì xin token mới. */
  const withBotToken = async <T,>(send: (turnstileToken?: string) => Promise<T>): Promise<T> => {
    const token = await widget.current?.getResponsePromise(TOKEN_TIMEOUT_MS).catch(() => undefined);
    try {
      return await send(token);
    } finally {
      widget.current?.reset();
    }
  };

  const botCheck =
    SITE_KEY && isDirty ? (
      <Turnstile
        ref={widget}
        siteKey={SITE_KEY}
        className={isVisible ? 'mb-3' : undefined}
        // Thư viện đặt sẵn 300 px, rộng hơn form trên màn hình nhỏ dù ô đang ẩn.
        style={{ minWidth: 0 }}
        onBeforeInteractive={() => setIsVisible(true)}
        onAfterInteractive={() => setIsVisible(false)}
        options={{
          appearance: 'interaction-only',
          size: 'flexible',
          // Cloudflare chưa có tiếng này thì tự dùng ngôn ngữ của trình duyệt.
          language: i18n.language,
          theme: currentTheme(),
          responseField: false,
        }}
      />
    ) : null;

  return { botCheck, withBotToken };
}
