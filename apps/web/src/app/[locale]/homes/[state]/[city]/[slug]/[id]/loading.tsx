import { Skeleton } from '@/components/ui/skeleton';

export default function Loading() {
  return (
    <div role="status" aria-busy className="flex flex-col gap-4">
      <Skeleton className="aspect-[3/2] w-full" />
      <Skeleton className="h-10 w-48" />
      <Skeleton className="h-6 w-80" />
    </div>
  );
}
