import { Skeleton } from "@/components/ui/skeleton";

// Route-level skeleton loading (UI rule): shown while the homepage streams.
export default function Loading() {
  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-6" aria-busy="true">
      <Skeleton className="h-10 w-full" />
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {Array.from({ length: 10 }).map((_, i) => (
          <div key={i} className="space-y-2">
            <Skeleton className="aspect-square w-full" />
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
          </div>
        ))}
      </div>
    </div>
  );
}
