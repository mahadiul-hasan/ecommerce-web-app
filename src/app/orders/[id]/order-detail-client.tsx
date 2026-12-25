"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Banknote, Check, MapPin, PackageSearch, Store as StoreIcon, X } from "lucide-react";

import { ConfirmDialog } from "@/components/confirm-dialog";
import { OrderStatusBadge } from "@/components/commerce/order-status-badge";
import { ServiceUnavailable, SignInRequired } from "@/components/service-unavailable";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  PAYMENT_STATUS_LABELS,
  cancelOrder,
  fetchMyAddresses,
  fetchOrder,
  formatOrderDate,
  formatOrderDateTime,
  type Address,
  type Order,
} from "@/lib/api";
import { errorMessage, isAuthError } from "@/lib/graphql";
import { useAuth } from "@/lib/use-auth";
import { cn, formatPriceMinor } from "@/lib/utils";

// Order detail, wired to order(id) + cancelOrder(id). Amounts are
// server-computed display values; cancelling sends only the order id.
// The schema exposes no per-step timestamps, so the timeline shows step
// completion from the current status and only the real createdAt time -
// no invented times. Delivery address is resolved from myAddresses by
// addressId when available (order itself carries only the id).

const TIMELINE_STEPS = [
  { status: "pending", label: "Order placed" },
  { status: "confirmed", label: "Order confirmed" },
  { status: "packed", label: "Packed" },
  { status: "shipped", label: "Shipped" },
  { status: "delivered", label: "Delivered" },
] as const;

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

export function OrderDetailClient({ orderId }: { orderId: string }) {
  const { ready, isSignedIn } = useAuth();
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [order, setOrder] = useState<Order | null>(null);
  const [address, setAddress] = useState<Address | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [cancelPending, setCancelPending] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await fetchOrder(orderId);
      setOrder(data);
      if (data) {
        // Best-effort address lookup; failure just hides the address card
        // details rather than failing the whole order page.
        try {
          const addresses = await fetchMyAddresses();
          setAddress(addresses.find((entry) => entry.id === data.addressId) ?? null);
        } catch {
          setAddress(null);
        }
      }
    } catch (error) {
      setLoadError(error);
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    if (!ready) return;
    if (!isSignedIn) {
      setLoading(false);
      return;
    }
    void load();
  }, [ready, isSignedIn, load]);

  async function confirmCancel() {
    if (!order) return;
    setCancelPending(true);
    setCancelError(null);
    try {
      const updated = await cancelOrder(order.id);
      setOrder(updated);
      setConfirmOpen(false);
    } catch (error) {
      setCancelError(errorMessage(error));
      setConfirmOpen(false);
    } finally {
      setCancelPending(false);
    }
  }

  if (!ready || loading) return <OrderDetailSkeleton />;

  if (!isSignedIn) {
    return (
      <div className="mx-auto max-w-5xl space-y-6 px-4 py-6">
        <h1 className="text-2xl font-bold">Order details</h1>
        <SignInRequired
          next={`/orders/${encodeURIComponent(orderId)}`}
          message="Sign in to view this order."
        />
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="mx-auto max-w-5xl space-y-6 px-4 py-6">
        <Button asChild variant="ghost" size="sm" className="-ml-3">
          <Link href="/orders">
            <ArrowLeft aria-hidden /> Back to my orders
          </Link>
        </Button>
        {isAuthError(loadError) ? (
          <SignInRequired
            next={`/orders/${encodeURIComponent(orderId)}`}
            message="Your session has expired, or this order belongs to another account."
          />
        ) : (
          <ServiceUnavailable error={loadError} onRetry={load} />
        )}
      </div>
    );
  }

  if (!order) {
    return (
      <div className="mx-auto max-w-5xl space-y-6 px-4 py-6">
        <div className="flex flex-col items-center gap-3 rounded-lg border bg-card px-4 py-14 text-center shadow-sm">
          <PackageSearch className="size-12 text-muted-foreground" aria-hidden />
          <h1 className="text-lg font-semibold">Order not found</h1>
          <p className="max-w-sm text-sm text-muted-foreground">
            This order does not exist or belongs to another account.
          </p>
          <Button asChild>
            <Link href="/orders">Back to my orders</Link>
          </Button>
        </div>
      </div>
    );
  }

  const cancellable = order.status === "pending" || order.status === "confirmed";
  const reachedIndex = TIMELINE_STEPS.findIndex((step) => step.status === order.status);
  const timeline =
    order.status === "cancelled"
      ? [
          { status: "pending", label: "Order placed", state: "done" as const },
          { status: "cancelled", label: "Order cancelled", state: "cancelled" as const },
        ]
      : order.status === "returned"
        ? [
            ...TIMELINE_STEPS.map((step) => ({ ...step, state: "done" as const })),
            { status: "returned", label: "Returned", state: "cancelled" as const },
          ]
        : TIMELINE_STEPS.map((step, index) => ({
            ...step,
            state:
              reachedIndex >= 0 && index <= reachedIndex
                ? ("done" as const)
                : ("pending" as const),
          }));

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
          <OrderStatusBadge status={order.status} />
        </div>
        <p className="mt-1 flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <StoreIcon className="size-4" aria-hidden />
            {order.store ? (
              <Link
                href={`/products?storeId=${encodeURIComponent(order.store.id)}`}
                className="hover:text-primary"
              >
                {order.store.name}
              </Link>
            ) : (
              "Store"
            )}
          </span>
          <span aria-hidden>·</span>
          <span>Placed {formatOrderDate(order.createdAt)}</span>
        </p>
      </div>

      {cancelError ? (
        <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-destructive">
          {cancelError}
        </p>
      ) : null}

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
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
                    {item.product ? (
                      <Link
                        href={`/products/${item.product.slug}`}
                        className="line-clamp-2 text-sm font-medium hover:text-primary"
                      >
                        {item.title}
                      </Link>
                    ) : (
                      <p className="line-clamp-2 text-sm font-medium">{item.title}</p>
                    )}
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {formatPriceMinor(item.unitPriceMinor, order.currency)} × {item.quantity}
                    </p>
                  </div>
                  <span className="shrink-0 text-sm font-semibold">
                    {formatPriceMinor(item.lineTotalMinor, order.currency)}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="timeline-heading" className="rounded-lg border bg-card p-4 shadow-sm">
            <h2 id="timeline-heading" className="font-semibold">
              Order Status
            </h2>
            <ol className="mt-4">
              {timeline.map((event, index) => {
                const done = event.state !== "pending";
                const isLast = index === timeline.length - 1;
                const isCancelled = event.state === "cancelled";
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
                        isCancelled
                          ? "border-red-200 bg-red-100 text-red-700"
                          : done
                            ? "border-primary bg-primary text-primary-foreground"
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
                        {event.status === "pending"
                          ? formatOrderDateTime(order.createdAt)
                          : done
                            ? "Completed"
                            : "Pending"}
                      </span>
                    </span>
                  </li>
                );
              })}
            </ol>
          </section>
        </div>

        <div className="space-y-6">
          <section aria-labelledby="totals-heading" className="rounded-lg border bg-card p-4 shadow-sm">
            <h2 id="totals-heading" className="font-semibold">
              Payment Summary
            </h2>
            <dl className="mt-3 space-y-1.5 text-sm">
              <div className="flex items-center justify-between">
                <dt className="text-muted-foreground">Items subtotal</dt>
                <dd>{formatPriceMinor(order.subtotalMinor, order.currency)}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-muted-foreground">Delivery charge</dt>
                <dd>{formatPriceMinor(order.shippingChargeMinor, order.currency)}</dd>
              </div>
              <div className="flex items-center justify-between border-t pt-2 text-base font-bold">
                <dt>Total</dt>
                <dd className="text-primary">
                  {formatPriceMinor(order.totalMinor, order.currency)}
                </dd>
              </div>
            </dl>
            <p className="mt-3 flex items-start gap-2 rounded-md bg-muted/60 px-3 py-2 text-sm">
              <Banknote className="mt-0.5 size-5 shrink-0 text-secondary" aria-hidden />
              <span>
                {PAYMENT_STATUS_LABELS[order.paymentStatus] ??
                  `${order.paymentMethodCode} - ${order.paymentStatus}`}
              </span>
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

          <section aria-labelledby="delivery-heading" className="rounded-lg border bg-card p-4 shadow-sm">
            <h2 id="delivery-heading" className="flex items-center gap-2 font-semibold">
              <MapPin className="size-5 text-secondary" aria-hidden /> Delivery Address
            </h2>
            {address ? (
              <>
                <p className="mt-2 text-sm font-medium">
                  {address.recipientName}{" "}
                  <span className="font-normal text-muted-foreground">({address.label})</span>
                </p>
                <p className="text-sm text-muted-foreground">{address.phone}</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {address.line1}
                  {address.line2 ? `, ${address.line2}` : ""}, {address.city},{" "}
                  {address.district}
                  {address.postalCode ? ` - ${address.postalCode}` : ""}
                </p>
              </>
            ) : (
              <p className="mt-2 text-sm text-muted-foreground">
                Address details are not available for this order.
              </p>
            )}
          </section>
        </div>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        title="Cancel this order?"
        description={`Order ${order.id}${order.store ? ` from ${order.store.name}` : ""} will be cancelled. This cannot be undone.`}
        confirmLabel="Cancel order"
        pending={cancelPending}
        onConfirm={() => void confirmCancel()}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}
