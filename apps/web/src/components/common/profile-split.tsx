import type { ReactNode } from 'react';

/**
 * Trang chi tiết một người. Màn rộng: hồ sơ và nút đứng yên ở cột đầu, việc của họ ở cột sau, nên mở trang là
 * thấy cả hai. Hẹp hơn thì xếp dọc.
 */
export function ProfileSplit({ profile, children }: { profile: ReactNode; children: ReactNode }) {
  return (
    <div className="grid gap-8 xl:grid-cols-[20rem_minmax(0,1fr)] 2xl:grid-cols-[22rem_minmax(0,1fr)]">
      <div className="min-w-0 xl:sticky xl:top-27 xl:self-start at-work:xl:top-21">{profile}</div>
      <div className="flex min-w-0 flex-col gap-8">{children}</div>
    </div>
  );
}

/** Việc chính ở cột rộng, thông tin đi kèm đứng yên ở cột cuối. Hẹp hơn thì phần đi kèm xuống dưới. */
export function AsideSplit({ aside, children }: { aside: ReactNode; children: ReactNode }) {
  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="flex min-w-0 flex-col gap-6">{children}</div>
      <div className="min-w-0 xl:sticky xl:top-27 at-work:xl:top-21">{aside}</div>
    </div>
  );
}
