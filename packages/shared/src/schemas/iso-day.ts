const DAY_MS = 86_400_000;

/** Ngày dạng `2026-12-25`, cách ngày của `from` một số ngày, tính theo UTC. */
export const isoDay = (offset: number, from = new Date()) =>
  new Date(from.getTime() + offset * DAY_MS).toISOString().slice(0, 10);
