import type { ListingDetail } from '../schemas/listing';

const SCHEMA_TYPES = {
  single_family: 'SingleFamilyResidence',
  condo: 'Apartment',
  townhouse: 'House',
  multi_family: 'Apartment',
  land: 'Place',
  manufactured: 'House',
} as const;

const AVAILABILITY = {
  active: 'https://schema.org/InStock',
  pending: 'https://schema.org/LimitedAvailability',
  sold: 'https://schema.org/SoldOut',
  off_market: 'https://schema.org/Discontinued',
} as const;

/** Trang chi tiết: `RealEstateListing` + loại nhà + địa chỉ + toạ độ + giá. */
export function buildListingJsonLd(listing: ListingDetail, url: string): Record<string, unknown> {
  const address = {
    '@type': 'PostalAddress',
    streetAddress: listing.addressLine,
    addressLocality: listing.city,
    addressRegion: listing.state,
    postalCode: listing.postalCode,
    addressCountry: 'US',
  };
  return {
    '@context': 'https://schema.org',
    '@type': 'RealEstateListing',
    url,
    name: `${listing.addressLine}, ${listing.city}, ${listing.state} ${listing.postalCode}`,
    description: listing.description || undefined,
    datePosted: listing.listedAt,
    image: listing.photos.map((photo) => new URL(photo.url, url).toString()),
    offers: {
      '@type': 'Offer',
      price: listing.priceUsd,
      priceCurrency: 'USD',
      availability: AVAILABILITY[listing.status],
    },
    about: {
      '@type': SCHEMA_TYPES[listing.type],
      address,
      geo: {
        '@type': 'GeoCoordinates',
        latitude: listing.latitude,
        longitude: listing.longitude,
      },
      numberOfBedrooms: listing.beds,
      numberOfBathroomsTotal: listing.baths,
      ...(listing.sqft
        ? { floorSize: { '@type': 'QuantitativeValue', value: listing.sqft, unitCode: 'FTK' } }
        : {}),
      ...(listing.yearBuilt ? { yearBuilt: listing.yearBuilt } : {}),
    },
  };
}

export interface Crumb {
  name: string;
  url: string;
}

/** `BreadcrumbList` cho mọi trang có breadcrumb. */
export function buildBreadcrumbJsonLd(crumbs: Crumb[]): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((crumb, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: crumb.name,
      item: crumb.url,
    })),
  };
}
