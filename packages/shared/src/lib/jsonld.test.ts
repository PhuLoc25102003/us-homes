import { describe, expect, it } from 'vitest';
import type { ListingDetail } from '../schemas/listing';
import { buildBreadcrumbJsonLd, buildListingJsonLd } from './jsonld';

const listing: ListingDetail = {
  id: 'abc',
  status: 'active',
  type: 'single_family',
  priceUsd: 899_000,
  beds: 3,
  baths: 2,
  sqft: 1500,
  addressLine: '123 Main St',
  city: 'San Jose',
  state: 'CA',
  postalCode: '95112',
  latitude: 37.33,
  longitude: -121.89,
  coverPhotoUrl: 'https://cdn.example.com/1.jpg',
  listedAt: '2026-01-02T00:00:00.000Z',
  priceCutUsd: null,
  priceHistory: [],
  description: 'Bright corner house.',
  lotSqft: null,
  yearBuilt: 1998,
  hoaMonthlyUsd: null,
  propertyTaxYearlyUsd: null,
  photos: [{ url: 'https://cdn.example.com/1.jpg', alt: 'Front', width: 1600, height: 1067 }],
  attribution: { source: 'Demo MLS', listingBrokerage: 'Demo Realty', updatedAt: '2026-01-03' },
  agent: null,
};

/** Các trường JSON-LD mà test đọc. */
interface ListingLd {
  '@type': string;
  offers: { availability: string };
  about: { '@type': string; address: object; geo: object; floorSize?: { value: number } };
}

describe('buildListingJsonLd', () => {
  it('có loại, giá USD, địa chỉ, toạ độ và còn hàng', () => {
    const ld = buildListingJsonLd(listing, 'https://example.com/homes/x') as unknown as ListingLd;
    expect(ld['@type']).toBe('RealEstateListing');
    expect(ld.offers).toMatchObject({ price: 899_000, priceCurrency: 'USD' });
    expect(ld.offers.availability).toBe('https://schema.org/InStock');
    expect(ld.about['@type']).toBe('SingleFamilyResidence');
    expect(ld.about.address).toMatchObject({ addressRegion: 'CA', postalCode: '95112' });
    expect(ld.about.geo).toMatchObject({ latitude: 37.33, longitude: -121.89 });
    expect(ld.about.floorSize?.value).toBe(1500);
  });

  it('nhà đã bán báo hết hàng, thiếu sqft thì bỏ floorSize', () => {
    const ld = buildListingJsonLd(
      { ...listing, status: 'sold', sqft: null },
      'https://example.com/x',
    ) as unknown as ListingLd;
    expect(ld.offers.availability).toBe('https://schema.org/SoldOut');
    expect(ld.about.floorSize).toBeUndefined();
  });
});

describe('buildBreadcrumbJsonLd', () => {
  it('đánh số từ 1', () => {
    const ld = buildBreadcrumbJsonLd([
      { name: 'Home', url: 'https://example.com' },
      { name: 'CA', url: 'https://example.com/ca' },
    ]) as unknown as { itemListElement: { position: number }[] };
    expect(ld.itemListElement.map((i) => i.position)).toEqual([1, 2]);
  });
});
