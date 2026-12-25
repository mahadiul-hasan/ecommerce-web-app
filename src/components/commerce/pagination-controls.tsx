"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// Pagination controls (UI rule: lists paginate at 10 per page - the page
// size is owned by the list). Supports a known totalPages (numbered
// buttons) or cursor-style hasNext (gateway lists return no total count).
// Buttons show a spinner + disabled state while a page change is pending.
export function PaginationControls({
  page,
  totalPages,
  hasNext,
  pending = false,
  onPageChange,
}: {
  page: number; // 1-based
  totalPages?: number;
  hasNext?: boolean;
  pending?: boolean;
  onPageChange: (page: number) => void;
}) {
  const knownTotal = totalPages !== undefined;
  const canNext = knownTotal ? page < (totalPages as number) : Boolean(hasNext);
  if (page <= 1 && !canNext) return null;

  return (
    <nav aria-label="Pagination" className="flex flex-wrap items-center justify-center gap-1">
      <Button
        variant="outline"
        size="sm"
        disabled={page <= 1 || pending}
        loading={pending}
        onClick={() => onPageChange(page - 1)}
        aria-label="Previous page"
      >
        <ChevronLeft aria-hidden /> Prev
      </Button>
      {knownTotal ? (
        Array.from({ length: totalPages as number }, (_, i) => i + 1).map((pageNumber) => (
          <Button
            key={pageNumber}
            variant={pageNumber === page ? "default" : "outline"}
            size="sm"
            className={cn("min-w-11", pageNumber === page && "pointer-events-none")}
            aria-current={pageNumber === page ? "page" : undefined}
            aria-label={`Page ${pageNumber}`}
            disabled={pending}
            onClick={() => onPageChange(pageNumber)}
          >
            {pageNumber}
          </Button>
        ))
      ) : (
        <span className="px-2 text-sm text-muted-foreground" aria-current="page">
          Page {page}
        </span>
      )}
      <Button
        variant="outline"
        size="sm"
        disabled={!canNext || pending}
        loading={pending}
        onClick={() => onPageChange(page + 1)}
        aria-label="Next page"
      >
        Next <ChevronRight aria-hidden />
      </Button>
    </nav>
  );
}
