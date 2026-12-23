import type { ReactNode } from 'react';

/** Một số liệu trên nền tối ở đầu trang, đặt trong `dl`. */
export function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-small text-brand-muted">{label}</dt>
      <dd className="mt-1 text-h3 font-medium">{children}</dd>
    </div>
  );
}
