import { ViewTransition, type ReactNode } from 'react';

/** Cột chứa form, bắt đầu bằng một câu giải thích. */
export function AuthBody({ intro, children }: { intro: string; children: ReactNode }) {
  return (
    <div className="px-4 pt-8 pb-12 sm:mx-auto sm:w-full sm:max-w-md lg:pt-20">
      <ViewTransition name="auth-intro" share="auth-part" default="none">
        <p className="mb-6 min-h-12 text-text-muted text-pretty">{intro}</p>
      </ViewTransition>
      {children}
    </div>
  );
}
