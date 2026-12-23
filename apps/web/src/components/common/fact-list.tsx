import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { FRAME } from './message-list';

/** Thông tin một người hay một vật: nhãn và giá trị, xếp hai hay ba cột khi đủ rộng. */
export function FactList({ facts }: { facts: { label: string; value: ReactNode }[] }) {
  return (
    <dl
      className={cn(
        FRAME,
        'grid gap-x-8 gap-y-5 px-4 py-5 sm:grid-cols-2 sm:px-6 sm:py-6 xl:grid-cols-3',
      )}
    >
      {facts.map(({ label, value }) => (
        <div key={label} className="min-w-0">
          <dt className="text-small text-text-muted">{label}</dt>
          <dd className="mt-1 font-medium break-words">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
