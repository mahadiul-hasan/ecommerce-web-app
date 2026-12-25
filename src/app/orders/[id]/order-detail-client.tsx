"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Banknote, Check, MapPin, Store as StoreIcon, X } from "lucide-react";

import { ConfirmDialog } from "@/components/confirm-dialog";
import { OrderStatusBadge } from "@/components/commerce/order-status-badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  PAYMENT_STATUS_LABELS,
  formatOrderDate,
  formatOrderDateTime,
  type Order,
  type OrderStatus,
} from "@/lib/placeholder-commerce";
import { cn, formatPriceMinor } from "@/lib/utils";

// Order detail (Phase 2). Placeholder data pending GraphQL wiring to
// order-service / payment-service. Amounts are server-computed display
// values; cancelling will send only the order id.

function OrderDetailSkeleton() {
  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6" aria-busy="true" aria-label="Loading order">
      <Skeleton className="h-5 w-32" />
      <Skeleton className="h-8 w-64" />
      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <div className="space-y-3 rounded-lg border bg-card p-4">
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
          </div>
          <div className="space-y-3 rounded-lg border bg-card p-4">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-24 w-full" />
          </div>
        </div>
        <div className="space-y-3 rounded-lg border bg-card p-4">
          <Skeleton className="h-5 w-36" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-2/3" />
        </div>
      </div>
    </div>
  );
}

export function OrderDetailClient({ order: initialOrder }: { order: Order }) {
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState<OrderStatus>(initialOrder.status);
  const [timeline, setTimeline] = useState(initialOrder.timeline);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [cancelPending, setCancelPending] = useState(false);

  // Simulated fetch until the GraphQL order query is wired (skeleton rule).
  useEffect(() => {
    const timer = setTimeout(() => setLoading(false), 500);
    return () => clearTimeout(timer);
  }, []);

  const order = initialOrder;
  const cancellable = status === "pending" || status === "confirmed";
  const paymentStatus =
    status === "cancelled" ? "not_applicable" : order.paymentStatus;

  function confirmCancel() {
    setCancelPending(true);
    // Simulated cancel mutation (spinner + disabled while pending).
    setTimeout(() => {
      setStatus("cancelled");
      setTimeline((current) => [
        ...current.filter((event) => event.at !== null),
        {
          status: "cancelled",
          label: "Order cancelled",
          at: new Date().toISOString(),
        },
      ]);
      setCancelPending(false);
      setConfirmOpen(false);
    }, 600);
  }

  if (loading) return <OrderDetailSkeleton />;

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6">
      <div>
        <Button asChild variant="ghost" size="sm" className="-ml-3">
          <Link href="/orders">
            <ArrowLeft aria-hidden /> Back to my orders
          </Link>
        </Button>
        <div className="mt-1 flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold">Order {order.id}</h1>
          <OrderStatusBadge status={status} />
        </div>
        <p className="mt-1 flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <StoreIcon className="size-4" aria-hidden />
            <Link href={`/stores/${order.storeId}`} className="hover:text-primary">
              {order.storeName}
            </Link>
          </span>
          <span aria-hidden>·</span>
          <span>Placed {formatOrderDate(order.placedAt)}</span>
        </p>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          {/* Items */}
          <section aria-labelledby="items-heading" className="overflow-hidden rounded-lg border bg-card shadow-sm">
            <h2 id="items-heading" className="border-b bg-muted/60 px-4 py-3 font-semibold">
              Items
            </h2>
            <ul className="divide-y">
              {order.items.map((item) => (
                <li key={item.id} className="flex gap-3 px-4 py-4">
                  <div
                    className="flex size-16 shrink-0 items-center justify-center rounded-md bg-muted px-1 text-center text-[11px] text-muted-foreground"
                    aria-hidden
                  >
                    Product image
                  </div>
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/products/${item.productId}`}
                      className="line-clamp-2 text-sm font-medium hover:text-primary"
                    >
                      {item.productTitle}
                    </Link>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {item.variantLabel ? `${item.variantLabel} · ` : ""}
                      {formatPriceMinor(item.unitPriceMinor)} × {item.quantity}
                    </p>
                  </div>
                  <span className="shrink-0 text-sm font-semibold">
                    {formatPriceMinor(item.unitPriceMinor * item.quantity)}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          {/* Status timeline */}
          <section aria-labelledby="timeline-heading" className="rounded-lg border bg-card p-4 shadow-sm">
            <h2 id="timeline-heading" className="font-semibold">
              Order Status
            </h2>
            <ol className="mt-4 space-y-0">
              {timeline.map((event, index) => {
                const done = event.at !== null;
                const isLast = index === timeline.length - 1;
                const isCancelled = event.status === "cancelled";
                return (
                  <li key={`${event.status}-${index}`} className="relative flex gap-3 pb-5 last:pb-0">
                    {!isLast ? (
                      <span
                        aria-hidden
                        className={cn(
                          "absolute left-[13px] top-7 h-[calc(100%-24px)] w-0.5",
                          done ? "bg-primary/50" : "bg-border",
                        )}
                      />
                    ) : null}
                    <span
                      aria-hidden
                      className={cn(
                        "z-10 flex size-7 shrink-0 items-center justify-center rounded-full border",
                        done
                          ? isCancelled
                            ? "border-red-200 bg-red-100 text-red-700"
                            : "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-muted text-muted-foreground",
                      )}
                    >
                      {isCancelled ? <X className="size-4" /> : <Check className="size-4" />}
                    </span>
                    <span className="min-w-0 pt-0.5">
                      <span
                        className={cn(
                          "block text-sm font-medium",
                          !done && "text-muted-foreground",
                        )}
                      >
                        {event.label}
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        {event.at ? formatOrderDateTime(event.at) : "Pending"}
                      </span>
                    </span>
                  </li>
                );
              })}
            </ol>
          </section>
        </div>

        <div className="space-y-6">
          {/* Totals + payment */}
          <section aria-labelledby="totals-heading" className="rounded-lg border bg-card p-4 shadow-sm">
            <h2 id="totals-heading" className="font-semibold">
              Payment Summary
            </h2>
            <dl className="mt-3 space-y-1.5 text-sm">
              <div className="flex items-center justify-between">
                <dt className="text-muted-foreground">Items subtotal</dt>
                <dd>{formatPriceMinor(order.subtotalMinor)}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-muted-foreground">Delivery charge</dt>
                <dd>{formatPriceMinor(order.deliveryChargeMinor)}</dd>
              </div>
              {order.discountMinor > 0 ? (
                <div className="flex items-center justify-between text-emerald-700">
                  <dt>Discount</dt>
                  <dd>-{formatPriceMinor(order.discountMinor)}</dd>
                </div>
              ) : null}
              <div className="flex items-center justify-between border-t pt-2 text-base font-bold">
                <dt>Total</dt>
                <dd className="text-primary">{formatPriceMinor(order.totalMinor)}</dd>
              </div>
            </dl>
            <p className="mt-3 flex items-start gap-2 rounded-md bg-muted/60 px-3 py-2 text-sm">
              <Banknote className="mt-0.5 size-5 shrink-0 text-secondary" aria-hidden />
              <span>{PAYMENT_STATUS_LABELS[paymentStatus]}</span>
            </p>
            {cancellable ? (
              <Button
                variant="destructive"
                className="mt-4 w-full"
                onClick={() => setConfirmOpen(true)}
              >
                Cancel order
              </Button>
            ) : null}
          </section>

          {/* Delivery address */}
          <section aria-labelledby="delivery-heading" className="rounded-lg border bg-card p-4 shadow-sm">
            <h2 id="delivery-heading" className="flex items-center gap-2 font-semibold">
              <MapPin className="size-5 text-secondary" aria-hidden /> Delivery Address
            </h2>
            <p className="mt-2 text-sm font-medium">
              {order.deliveryAddress.fullName}{" "}
              <span className="font-normal text-muted-foreground">
                ({order.deliveryAddress.label})
              </span>
            </p>
            <p className="text-sm text-muted-foreground">{order.deliveryAddress.phone}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {order.deliveryAddress.addressLine}, {order.deliveryAddress.area},{" "}
              {order.deliveryAddress.district}
              {order.deliveryAddress.postalCode
                ? ` - ${order.deliveryAddress.postalCode}`
                : ""}
            </p>
          </section>
        </div>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        title="Cancel this order?"
        description={`Order ${order.id} from ${order.storeName} will be cancelled. This cannot be undone.`}
        confirmLabel="Cancel order"
        pending={cancelPending}
        onConfirm={confirmCancel}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}
