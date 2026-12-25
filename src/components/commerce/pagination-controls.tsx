"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// Pagination controls (UI rule: lists paginate at 10 per page - the page
// size is owned by the list; this component only renders the controls).
// Buttons show a spinner + disabled state while a page change is pending.
export function PaginationControls({
  page,
  totalPages,
  pending = false,
  onPageChange,
}: {
  page: number; // 1-based
  totalPages: number;
  pending?: boolean;
  onPageChange: (page: number) => void;
}) {
  if (totalPages <= 1) return null;

  return (
    <nav aria-label="Pagination" className="flex flex-wrap items-center justify-center gap-1">
      <Button
        variant="outline"
        size="sm"
        disabled={page <= 1}
        loading={pending}
        onClick={() => onPageChange(page - 1)}
        aria-label="Previous page"
      >
        <ChevronLeft aria-hidden /> Prev
      </Button>
      {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNumber) => (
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
      ))}
      <Button
        variant="outline"
        size="sm"
        disabled={page >= totalPages}
        loading={pending}
        onClick={() => onPageChange(page + 1)}
        aria-label="Next page"
      >
        Next <ChevronRight aria-hidden />
      </Button>
    </nav>
  );
}
