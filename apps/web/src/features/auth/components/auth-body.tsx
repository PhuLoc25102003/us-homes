import type { ReactNode } from 'react';

/** Câu giải thích dưới tiêu đề, rồi tới form. */
export function AuthBody({ intro, children }: { intro: string; children: ReactNode }) {
  return (
    <>
      <p className="mt-3 mb-8 text-center text-text-muted text-pretty">{intro}</p>
      {children}
    </>
  );
}
