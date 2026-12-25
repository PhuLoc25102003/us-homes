import type { ListingDetail } from '../schemas/listing';
import type { OpenHouse } from '../schemas/open-house';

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

const postalAddress = (listing: ListingDetail) => ({
  '@type': 'PostalAddress',
  streetAddress: listing.addressLine,
  addressLocality: listing.city,
  addressRegion: listing.state,
  postalCode: listing.postalCode,
  addressCountry: 'US',
});
const fullAddress = (listing: ListingDetail) =>
  `${listing.addressLine}, ${listing.city}, ${listing.state} ${listing.postalCode}`;
const photoUrls = (listing: ListingDetail, url: string) =>
  listing.photos.map((photo) => new URL(photo.url, url).toString());

/** Một buổi mở cửa: `Event` diễn ra tại căn nhà. */
export function buildOpenHouseJsonLd(
  { startsAt, endsAt }: OpenHouse,
  listing: ListingDetail,
  { url, name }: { url: string; name: string },
): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'Event',
    name,
    url,
    startDate: startsAt,
    endDate: endsAt,
    eventStatus: 'https://schema.org/EventScheduled',
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    isAccessibleForFree: true,
    image: photoUrls(listing, url),
    location: { '@type': 'Place', name: fullAddress(listing), address: postalAddress(listing) },
  };
}

/** Trang chi tiết: `RealEstateListing` + loại nhà + địa chỉ + toạ độ + giá. */
export function buildListingJsonLd(listing: ListingDetail, url: string): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'RealEstateListing',
    url,
    name: fullAddress(listing),
    description: listing.description || undefined,
    datePosted: listing.listedAt,
    image: photoUrls(listing, url),
    offers: {
      '@type': 'Offer',
      price: listing.priceUsd,
      priceCurrency: 'USD',
      availability: AVAILABILITY[listing.status],
    },
    about: {
      '@type': SCHEMA_TYPES[listing.type],
      amenityFeature: listing.features.map((feature) => ({
        '@type': 'LocationFeatureSpecification',
        name: feature.replace(/^hoa_/, 'HOA covers ').replaceAll('_', ' '),
        value: true,
      })),
      address: postalAddress(listing),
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
