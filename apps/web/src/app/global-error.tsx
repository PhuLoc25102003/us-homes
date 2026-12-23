'use client';

import { useEffect } from 'react';
import { reportRenderError } from '@/lib/monitoring';

/** Lỗi ở chính layout: không có provider hay token nào chạy được, nên dùng HTML tối giản. */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => reportRenderError(error), [error]);
  return (
    <html lang="en">
      <body style={{ fontFamily: 'system-ui, sans-serif', padding: '2rem' }}>
        <h1>Something went wrong</h1>
        <p>Please try again. If this keeps happening, contact support.</p>
        <button type="button" onClick={reset} style={{ minHeight: 44, padding: '0 1rem' }}>
          Try again
        </button>
      </body>
    </html>
  );
}
