import { ListingGridSkeleton } from '@/features/listings/components/listing-grid';

export default function Loading() {
  return <ListingGridSkeleton count={3} />;
}
