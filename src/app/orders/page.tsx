"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Banknote, ChevronRight, Package } from "lucide-react";

import { OrderStatusBadge } from "@/components/commerce/order-status-badge";
import { PaginationControls } from "@/components/commerce/pagination-controls";
import { ServiceUnavailable, SignInRequired } from "@/components/service-unavailable";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { fetchMyOrders, formatOrderDate, type Order } from "@/lib/api";
import { isAuthError } from "@/lib/graphql";
import { useAuth } from "@/lib/use-auth";
import { formatPriceMinor } from "@/lib/utils";

// Orders list, wired to myOrders(first, offset). UI rules: skeleton
// loading, lists paginate at 10 per page. The gateway returns no total
// count, so one extra row detects whether a next page exists.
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
  const { ready, isSignedIn } = useAuth();
  const [loading, setLoading] = useState(true);
  const [pagePending, setPagePending] = useState(false);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [hasNext, setHasNext] = useState(false);
  const [page, setPage] = useState(1);

  const load = useCallback(async (nextPage: number, initial: boolean) => {
    if (initial) setLoading(true);
    else setPagePending(true);
    setLoadError(null);
    try {
      const data = await fetchMyOrders(PAGE_SIZE + 1, (nextPage - 1) * PAGE_SIZE);
      setHasNext(data.length > PAGE_SIZE);
      setOrders(data.slice(0, PAGE_SIZE));
      setPage(nextPage);
    } catch (error) {
      setLoadError(error);
    } finally {
      setLoading(false);
      setPagePending(false);
    }
  }, []);

  useEffect(() => {
    if (!ready) return;
    if (!isSignedIn) {
      setLoading(false);
      return;
    }
    void load(1, true);
  }, [ready, isSignedIn, load]);

  function changePage(nextPage: number) {
    if (nextPage === page || pagePending || nextPage < 1) return;
    void load(nextPage, false);
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6">
      <h1 className="text-2xl font-bold">My Orders</h1>

      {!ready || loading ? (
        <OrdersSkeleton />
      ) : !isSignedIn ? (
        <SignInRequired
          next="/orders"
          message="Sign in to see your orders and track their delivery status."
        />
      ) : loadError ? (
        isAuthError(loadError) ? (
          <SignInRequired next="/orders" message="Your session has expired. Please sign in again to see your orders." />
        ) : (
          <ServiceUnavailable error={loadError} onRetry={() => load(page, true)} />
        )
      ) : pagePending ? (
        <OrdersSkeleton />
      ) : orders.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-lg border bg-card px-4 py-16 text-center shadow-sm">
          <Package className="size-12 text-muted-foreground" aria-hidden />
          <h2 className="text-lg font-semibold">
            {page > 1 ? "No more orders" : "No orders yet"}
          </h2>
          <p className="max-w-sm text-sm text-muted-foreground">
            When you place an order, it will appear here with its delivery status.
          </p>
          <Button asChild>
            <Link href="/products">Start shopping</Link>
          </Button>
        </div>
      ) : (
        <ul className="space-y-3">
          {orders.map((order) => {
            const itemCount = order.items.reduce((sum, item) => sum + item.quantity, 0);
            const isCod =
              order.paymentMethodCode.toLowerCase().includes("cod") ||
              order.paymentStatus === "pending_collection" ||
              order.paymentStatus === "collected";
            return (
              <li key={order.id}>
                <Link
                  href={`/orders/${encodeURIComponent(order.id)}`}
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
                      {order.store?.name ?? "Store"} · {itemCount}{" "}
                      {itemCount === 1 ? "item" : "items"} · Placed{" "}
                      {formatOrderDate(order.createdAt)}
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block font-bold text-primary">
                      {formatPriceMinor(order.totalMinor, order.currency)}
                    </span>
                    <span className="flex items-center justify-end gap-1 text-xs text-muted-foreground">
                      {isCod ? (
                        <>
                          <Banknote className="size-3.5" aria-hidden /> Cash on delivery
                        </>
                      ) : (
                        order.paymentMethodCode
                      )}
                    </span>
                  </span>
                  <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      {ready && isSignedIn && !loading && !loadError ? (
        <div className="space-y-2">
          <PaginationControls
            page={page}
            hasNext={hasNext}
            pending={pagePending}
            onPageChange={changePage}
          />
          {orders.length > 0 ? (
            <p className="text-center text-xs text-muted-foreground">
              Page {page} · {orders.length} orders · 10 per page
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
