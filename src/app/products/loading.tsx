import { Skeleton } from "@/components/ui/skeleton";

// Route skeleton while the product listing streams (UI rule).
export default function Loading() {
  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6" aria-busy="true" aria-label="Loading products">
      <Skeleton className="h-8 w-56" />
      <Skeleton className="h-11 w-full" />
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {Array.from({ length: 10 }).map((_, i) => (
          <div key={i} className="space-y-2 rounded-lg border bg-card p-3">
            <Skeleton className="aspect-square w-full" />
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-11 w-full" />
          </div>
        ))}
      </div>
    </div>
  );
}
