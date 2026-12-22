export function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export interface ListingAddress {
  id: string;
  addressLine: string;
  city: string;
  state: string;
  postalCode: string;
}

/**
 * URL chuẩn của trang chi tiết: `/homes/ca/san-jose/123-main-st-95112/<id>`. Chữ thường, gạch
 * ngang, một URL duy nhất cho mỗi nhà (trang kiểm tra và 301 về URL này nếu khác).
 */
export function listingPath({ id, addressLine, city, state, postalCode }: ListingAddress): string {
  return `/homes/${slugify(state)}/${slugify(city)}/${slugify(`${addressLine} ${postalCode}`)}/${id}`;
}

/** Trang của agent: `/agents/demo-agent-<id>`. `id` không có gạch ngang, nên tách ra lại được. */
export function agentPath({ id, name }: { id: string; name: string }): string {
  return `/agents/${[slugify(name), id].filter(Boolean).join('-')}`;
}

/** Trang khu vực: thành phố, hoặc ZIP của thành phố. */
export function areaPath(state: string, city: string, zip?: string): string {
  const base = `/${slugify(state)}/${slugify(city)}`;
  return zip ? `${base}/${zip}` : base;
}
