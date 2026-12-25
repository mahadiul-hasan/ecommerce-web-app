"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Banknote, CheckCircle2, CreditCard, MapPin, Plus, Smartphone, Store as StoreIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  PLACEHOLDER_ADDRESSES,
  PLACEHOLDER_CART_ITEMS,
  PLACEHOLDER_DELIVERY_QUOTES_MINOR,
  PLACEHOLDER_PAYMENT_METHODS,
  groupCartByStore,
  type Address,
} from "@/lib/placeholder-commerce";
import { cn, formatPriceMinor } from "@/lib/utils";

// Checkout page (Phase 2). Placeholder data pending GraphQL wiring.
// COD only for now - card / mobile banking adapters come later, so those
// options render disabled ("coming soon").
//
// PRICE RULE: amounts shown are read-only server display values. Placing
// an order will send only addressId + paymentMethod + the idempotency key;
// the server recomputes every total from its own stored prices.

const PAYMENT_ICONS = {
  cod: Banknote,
  card: CreditCard,
  mobile_banking: Smartphone,
} as const;

// The add-address page hands a freshly saved placeholder address back via
// sessionStorage until the address book is wired to user-service.
const NEW_ADDRESS_STORAGE_KEY = "placeholder-new-address";

function CheckoutSkeleton() {
  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6" aria-busy="true" aria-label="Loading checkout">
      <Skeleton className="h-8 w-44" />
      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <div className="space-y-3 rounded-lg border bg-card p-4">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-20 w-full" />
          </div>
          <div className="space-y-3 rounded-lg border bg-card p-4">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
          </div>
        </div>
        <div className="space-y-3 rounded-lg border bg-card p-4">
          <Skeleton className="h-5 w-36" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-12 w-full" />
        </div>
      </div>
    </div>
  );
}

export default function CheckoutPage() {
  const [loading, setLoading] = useState(true);
  const [addresses, setAddresses] = useState<Address[]>(PLACEHOLDER_ADDRESSES);
  const [selectedAddressId, setSelectedAddressId] = useState<string>(
    PLACEHOLDER_ADDRESSES.find((address) => address.isDefault)?.id ??
      PLACEHOLDER_ADDRESSES[0]?.id ??
      "",
  );
  const [selectedPaymentId, setSelectedPaymentId] = useState<string>("cod");
  const [placingOrder, setPlacingOrder] = useState(false);
  const [placed, setPlaced] = useState(false);

  // Idempotency key: generated once per checkout attempt and kept in state,
  // so a double-click or a retry after a network failure reuses the same
  // key and the server can deduplicate instead of creating two orders.
  // (Generated lazily on the client to avoid SSR/hydration mismatch; it is
  // only displayed after the order is placed.)
  const [idempotencyKey, setIdempotencyKey] = useState<string | null>(null);
  const submitGuard = useRef(false);

  // Simulated fetch until the GraphQL checkout query is wired (skeleton rule).
  useEffect(() => {
    const timer = setTimeout(() => setLoading(false), 600);
    return () => clearTimeout(timer);
  }, []);

  // Pick up an address just added on /checkout/address/new (placeholder).
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(NEW_ADDRESS_STORAGE_KEY);
      if (!raw) return;
      sessionStorage.removeItem(NEW_ADDRESS_STORAGE_KEY);
      const address = JSON.parse(raw) as Address;
      setAddresses((current) =>
        address.isDefault
          ? [address, ...current.map((entry) => ({ ...entry, isDefault: false }))]
          : [address, ...current],
      );
      setSelectedAddressId(address.id);
    } catch {
      // Malformed placeholder payload - ignore and keep the default list.
    }
  }, []);

  const groups = useMemo(() => groupCartByStore(PLACEHOLDER_CART_ITEMS), []);
  const storeSummaries = groups.map((group) => {
    const deliveryChargeMinor = PLACEHOLDER_DELIVERY_QUOTES_MINOR[group.storeId] ?? 0;
    return {
      ...group,
      deliveryChargeMinor,
      // Display total only - the server computes the chargeable total.
      totalMinor: group.subtotalMinor + deliveryChargeMinor,
    };
  });
  const grandTotalMinor = storeSummaries.reduce((sum, store) => sum + store.totalMinor, 0);
  const selectedAddress = addresses.find((address) => address.id === selectedAddressId);

  function placeOrder() {
    if (submitGuard.current || !selectedAddress) return;
    submitGuard.current = true;
    // Reuse the existing key on retry; only mint one for a fresh attempt.
    const key = idempotencyKey ?? crypto.randomUUID();
    setIdempotencyKey(key);
    setPlacingOrder(true);
    // Simulated place-order mutation. Real payload: { addressId,
    // paymentMethod: "cod", idempotencyKey } - no client-supplied amounts.
    setTimeout(() => {
      setPlacingOrder(false);
      setPlaced(true);
    }, 900);
  }

  if (loading) return <CheckoutSkeleton />;

  if (placed) {
    return (
      <div className="mx-auto max-w-2xl space-y-4 px-4 py-10 text-center">
        <CheckCircle2 className="mx-auto size-14 text-emerald-600" aria-hidden />
        <h1 className="text-2xl font-bold">Order placed successfully</h1>
        <p className="text-sm text-muted-foreground">
          Thank you! Please keep{" "}
          <span className="font-semibold text-foreground">
            {formatPriceMinor(grandTotalMinor)}
          </span>{" "}
          ready in cash - you will pay when your order is delivered
          {selectedAddress ? ` to ${selectedAddress.area}, ${selectedAddress.district}` : ""}.
        </p>
        {idempotencyKey ? (
          <p className="text-xs text-muted-foreground">
            Checkout reference:{" "}
            <span className="font-mono">{idempotencyKey.slice(0, 8)}…</span>
          </p>
        ) : null}
        <div className="flex flex-col justify-center gap-2 pt-2 sm:flex-row">
          <Button asChild>
            <Link href="/orders">View my orders</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/">Continue shopping</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6">
      <h1 className="text-2xl font-bold">Checkout</h1>

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          {/* Delivery address selection */}
          <section aria-labelledby="address-heading" className="rounded-lg border bg-card p-4 shadow-sm">
            <h2 id="address-heading" className="flex items-center gap-2 font-semibold">
              <MapPin className="size-5 text-secondary" aria-hidden /> Delivery Address
            </h2>
            <div role="radiogroup" aria-label="Delivery address" className="mt-3 space-y-3">
              {addresses.map((address) => {
                const selected = address.id === selectedAddressId;
                return (
                  <button
                    key={address.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setSelectedAddressId(address.id)}
                    className={cn(
                      "block min-h-11 w-full cursor-pointer rounded-md border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                      selected
                        ? "border-primary bg-accent/60"
                        : "hover:border-primary/50 hover:bg-muted/60",
                    )}
                  >
                    <span className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                      {address.fullName}
                      <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] font-medium text-secondary-foreground">
                        {address.label}
                      </span>
                      {address.isDefault ? (
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-medium text-emerald-800">
                          Default
                        </span>
                      ) : null}
                      <span className="font-normal text-muted-foreground">{address.phone}</span>
                    </span>
                    <span className="mt-1 block text-sm text-muted-foreground">
                      {address.addressLine}, {address.area}, {address.district}
                      {address.postalCode ? ` - ${address.postalCode}` : ""}
                    </span>
                  </button>
                );
              })}
            </div>
            {/* Create forms live on their own page (UI rule), never a modal. */}
            <Button asChild variant="outline" className="mt-3">
              <Link href="/checkout/address/new">
                <Plus aria-hidden /> Add new address
              </Link>
            </Button>
          </section>

          {/* Payment method: COD only for now */}
          <section aria-labelledby="payment-heading" className="rounded-lg border bg-card p-4 shadow-sm">
            <h2 id="payment-heading" className="font-semibold">
              Payment Method
            </h2>
            <div role="radiogroup" aria-label="Payment method" className="mt-3 space-y-3">
              {PLACEHOLDER_PAYMENT_METHODS.map((method) => {
                const Icon = PAYMENT_ICONS[method.id];
                const selected = method.id === selectedPaymentId;
                return (
                  <button
                    key={method.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    disabled={!method.available}
                    onClick={() => setSelectedPaymentId(method.id)}
                    className={cn(
                      "flex min-h-11 w-full items-center gap-3 rounded-md border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                      selected && method.available
                        ? "cursor-pointer border-primary bg-accent/60"
                        : "cursor-pointer hover:border-primary/50 hover:bg-muted/60",
                      !method.available && "cursor-not-allowed opacity-50 hover:border-border hover:bg-transparent",
                    )}
                  >
                    <Icon className="size-6 shrink-0 text-secondary" aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold">{method.label}</span>
                      <span className="block text-xs text-muted-foreground">{method.description}</span>
                    </span>
                    {!method.available ? (
                      <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                        Coming soon
                      </span>
                    ) : selected ? (
                      <CheckCircle2 className="size-5 shrink-0 text-primary" aria-hidden />
                    ) : null}
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        {/* Per-store order summary */}
        <section aria-labelledby="summary-heading" className="rounded-lg border bg-card p-4 shadow-sm">
          <h2 id="summary-heading" className="font-semibold">
            Order Summary
          </h2>
          <div className="mt-3 space-y-4">
            {storeSummaries.map((store) => (
              <div key={store.storeId} className="space-y-1.5">
                <h3 className="flex items-center gap-1.5 text-sm font-semibold">
                  <StoreIcon className="size-4 text-secondary" aria-hidden />
                  {store.storeName}
                </h3>
                {store.items.map((item) => (
                  <p key={item.id} className="flex items-start justify-between gap-3 text-sm">
                    <span className="min-w-0 text-muted-foreground">
                      <span className="line-clamp-1">{item.productTitle}</span>
                      <span className="text-xs">
                        {item.variantLabel ? `${item.variantLabel} · ` : ""}Qty {item.quantity}
                      </span>
                    </span>
                    <span className="shrink-0">
                      {formatPriceMinor(item.unitPriceMinor * item.quantity)}
                    </span>
                  </p>
                ))}
                <p className="flex items-center justify-between text-sm text-muted-foreground">
                  <span>Items subtotal</span>
                  <span>{formatPriceMinor(store.subtotalMinor)}</span>
                </p>
                <p className="flex items-center justify-between text-sm text-muted-foreground">
                  <span>Delivery charge</span>
                  <span>{formatPriceMinor(store.deliveryChargeMinor)}</span>
                </p>
                <p className="flex items-center justify-between border-t pt-1.5 text-sm font-semibold">
                  <span>{store.storeName} total</span>
                  <span>{formatPriceMinor(store.totalMinor)}</span>
                </p>
              </div>
            ))}
          </div>
          <p className="mt-4 flex items-center justify-between border-t pt-3 text-base font-bold">
            <span>Total to pay on delivery</span>
            <span className="text-primary">{formatPriceMinor(grandTotalMinor)}</span>
          </p>
          <Button
            size="lg"
            className="mt-4 w-full"
            loading={placingOrder}
            disabled={!selectedAddress}
            onClick={placeOrder}
          >
            {placingOrder ? "Placing order…" : "Place order"}
          </Button>
          {!selectedAddress ? (
            <p className="mt-2 text-center text-xs text-destructive">
              Please select a delivery address first.
            </p>
          ) : null}
          <Button asChild variant="ghost" className="mt-1 w-full">
            <Link href="/cart">Back to cart</Link>
          </Button>
        </section>
      </div>
    </div>
  );
}
