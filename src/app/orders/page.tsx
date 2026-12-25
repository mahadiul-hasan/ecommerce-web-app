"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight, Package } from "lucide-react";

import { OrderStatusBadge } from "@/components/commerce/order-status-badge";
import { PaginationControls } from "@/components/commerce/pagination-controls";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  PLACEHOLDER_ORDERS,
  formatOrderDate,
} from "@/lib/placeholder-commerce";
import { cn, formatPriceMinor } from "@/lib/utils";

// Orders list (Phase 2). Placeholder data pending GraphQL wiring to
// order-service. UI rules: skeleton loading, lists paginate at 10 per page.

const PAGE_SIZE = 10;

function OrdersSkeleton() {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading orders">
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className="flex items-center gap-3 rounded-lg border bg-card p-4">
          <Skeleton className="size-11 shrink-0 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-1/3" />
            <Skeleton className="h-4 w-1/2" />
          </div>
          <Skeleton className="h-6 w-20 rounded-full" />
        </div>
      ))}
    </div>
  );
}

export default function OrdersPage() {
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [pagePending, setPagePending] = useState(false);

  // Simulated fetch until the GraphQL orders query is wired (skeleton rule).
  useEffect(() => {
    const timer = setTimeout(() => setLoading(false), 600);
    return () => clearTimeout(timer);
  }, []);

  const totalPages = Math.max(1, Math.ceil(PLACEHOLDER_ORDERS.length / PAGE_SIZE));
  const pageOrders = PLACEHOLDER_ORDERS.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  function changePage(nextPage: number) {
    if (nextPage === page || pagePending) return;
    setPagePending(true);
    // Simulated page fetch (spinner on controls + skeleton rows).
    setTimeout(() => {
      setPage(nextPage);
      setPagePending(false);
    }, 350);
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6">
      <h1 className="text-2xl font-bold">My Orders</h1>

      {loading || pagePending ? (
        <OrdersSkeleton />
      ) : PLACEHOLDER_ORDERS.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-lg border bg-card px-4 py-16 text-center shadow-sm">
          <Package className="size-12 text-muted-foreground" aria-hidden />
          <h2 className="text-lg font-semibold">No orders yet</h2>
          <p className="max-w-sm text-sm text-muted-foreground">
            When you place an order, it will appear here with its delivery status.
          </p>
          <Button asChild>
            <Link href="/">Start shopping</Link>
          </Button>
        </div>
      ) : (
        <ul className="space-y-3">
          {pageOrders.map((order) => {
            const itemCount = order.items.reduce((sum, item) => sum + item.quantity, 0);
            return (
              <li key={order.id}>
                <Link
                  href={`/orders/${order.id}`}
                  className="flex min-h-11 items-center gap-3 rounded-lg border bg-card p-4 shadow-sm transition-shadow hover:shadow-md"
                >
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-secondary text-secondary-foreground">
                    <Package className="size-5" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold">{order.id}</span>
                      <OrderStatusBadge status={order.status} />
                    </span>
                    <span className="mt-0.5 block truncate text-sm text-muted-foreground">
                      {order.storeName} · {itemCount} {itemCount === 1 ? "item" : "items"} ·
                      Placed {formatOrderDate(order.placedAt)}
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block font-bold text-primary">
                      {formatPriceMinor(order.totalMinor)}
                    </span>
                    <span className="block text-xs text-muted-foreground">Cash on delivery</span>
                  </span>
                  <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      {!loading ? (
        <div className={cn("space-y-2", pagePending && "pointer-events-none")}>
          <PaginationControls
            page={page}
            totalPages={totalPages}
            pending={pagePending}
            onPageChange={changePage}
          />
          <p className="text-center text-xs text-muted-foreground">
            Page {page} of {totalPages} · {PLACEHOLDER_ORDERS.length} orders
          </p>
        </div>
      ) : null}
    </div>
  );
}
