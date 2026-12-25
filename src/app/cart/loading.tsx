import { Skeleton } from "@/components/ui/skeleton";

// Route-level skeleton for the cart (UI rule: skeleton loading, never blank).
export default function CartLoading() {
  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6" aria-busy="true">
      <Skeleton className="h-8 w-40" />
      <Skeleton className="h-14 w-full" />
      {Array.from({ length: 2 }).map((_, groupIndex) => (
        <div key={groupIndex} className="space-y-3 rounded-lg border bg-card p-4">
          <Skeleton className="h-5 w-48" />
          {Array.from({ length: 2 }).map((_, itemIndex) => (
            <div key={itemIndex} className="flex gap-3">
              <Skeleton className="size-20 shrink-0" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-4 w-1/3" />
                <Skeleton className="h-9 w-32" />
              </div>
            </div>
          ))}
        </div>
      ))}
      <Skeleton className="h-24 w-full" />
    </div>
  );
}
