"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Banknote, CheckCircle2, CreditCard, MapPin, Plus, Smartphone, Store as StoreIcon } from "lucide-react";

import { ServiceUnavailable, SignInRequired } from "@/components/service-unavailable";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  checkout,
  fetchMyAddresses,
  fetchMyCart,
  fetchPaymentMethods,
  type Address,
  type Cart,
  type Order,
  type PaymentMethod,
} from "@/lib/api";
import { readGuestCart } from "@/lib/guest-cart";
import { errorMessage, isAuthError } from "@/lib/graphql";
import { useAuth } from "@/lib/use-auth";
import { cn, formatPriceMinor } from "@/lib/utils";

// Checkout, wired to the gateway: myCart + myAddresses + paymentMethods,
// then checkout(input) with addressId + paymentMethodCode + idempotencyKey
// ONLY - no price/total/amount is ever sent; the server re-reads prices,
// quotes delivery and computes the total (shown from its response).
// There is no delivery-quote query in the schema, so the delivery charge
// is honestly shown as calculated at order placement, never estimated.

function paymentIcon(method: PaymentMethod) {
  if (method.kind === "cod" || method.code.toLowerCase().includes("cod")) return Banknote;
  if (/bkash|nagad|mobile|wallet/i.test(method.code)) return Smartphone;
  return CreditCard;
}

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
  const { ready, isSignedIn } = useAuth();
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [cart, setCart] = useState<Cart | null>(null);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState("");
  const [selectedPaymentCode, setSelectedPaymentCode] = useState("");
  const [placingOrder, setPlacingOrder] = useState(false);
  const [placedOrder, setPlacedOrder] = useState<Order | null>(null);
  const [orderError, setOrderError] = useState<string | null>(null);
  const [guestItemCount, setGuestItemCount] = useState(0);

  // Idempotency key: one per checkout attempt. A double-click or a retry
  // after a network failure reuses the same key so the server deduplicates
  // instead of creating two orders. Changing address/payment after a
  // failed attempt starts a new attempt with a fresh key.
  const [idempotencyKey, setIdempotencyKey] = useState<string | null>(null);
  const attemptFailed = useRef(false);
  const submitGuard = useRef(false);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [cartData, addressData, methodData] = await Promise.all([
        fetchMyCart(),
        fetchMyAddresses(),
        fetchPaymentMethods(),
      ]);
      setCart(cartData);
      setAddresses(addressData);
      setPaymentMethods(methodData);
      setGuestItemCount(readGuestCart().items.length);
      setSelectedAddressId(
        (current) =>
          current ||
          addressData.find((address) => address.isDefault)?.id ||
          addressData[0]?.id ||
          "",
      );
      setSelectedPaymentCode(
        (current) =>
          current ||
          methodData.find((method) => method.kind === "cod")?.code ||
          methodData[0]?.code ||
          "",
      );
    } catch (error) {
      setLoadError(error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!ready) return;
    if (!isSignedIn) {
      setGuestItemCount(readGuestCart().items.length);
      setLoading(false);
      return;
    }
    void load();
  }, [ready, isSignedIn, load]);

  const groups = useMemo(() => {
    const map = new Map<
      string,
      { storeId: string; storeName: string; items: Cart["items"]; subtotalMinor: number }
    >();
    for (const item of cart?.items ?? []) {
      const storeId = item.product?.store.id ?? "unknown";
      let group = map.get(storeId);
      if (!group) {
        group = {
          storeId,
          storeName: item.product?.store.name ?? "Unknown store",
          items: [],
          subtotalMinor: 0,
        };
        map.set(storeId, group);
      }
      group.items.push(item);
      group.subtotalMinor += item.lineTotalMinor;
    }
    return [...map.values()];
  }, [cart]);

  const selectedAddress = addresses.find((address) => address.id === selectedAddressId);
  const selectedMethod = paymentMethods.find((method) => method.code === selectedPaymentCode);
  const isCod = selectedMethod?.kind === "cod";

  function resetAttemptIfFailed() {
    if (attemptFailed.current) {
      attemptFailed.current = false;
      setIdempotencyKey(null);
      setOrderError(null);
    }
  }

  async function placeOrder() {
    if (submitGuard.current || !selectedAddress || !selectedMethod) return;
    submitGuard.current = true;
    const key = idempotencyKey ?? crypto.randomUUID();
    setIdempotencyKey(key);
    setPlacingOrder(true);
    setOrderError(null);
    try {
      const order = await checkout({
        addressId: selectedAddress.id,
        paymentMethodCode: selectedMethod.code,
        idempotencyKey: key,
      });
      attemptFailed.current = false;
      setPlacedOrder(order);
    } catch (error) {
      attemptFailed.current = true;
      setOrderError(
        `${errorMessage(error)} Your cart is unchanged - retrying will reuse the same checkout reference so no duplicate order is created.`,
      );
    } finally {
      setPlacingOrder(false);
      submitGuard.current = false;
    }
  }

  if (!ready || loading) return <CheckoutSkeleton />;

  if (!isSignedIn) {
    return (
      <div className="mx-auto max-w-5xl space-y-6 px-4 py-6">
        <h1 className="text-2xl font-bold">Checkout</h1>
        <SignInRequired
          next="/checkout"
          message={
            guestItemCount > 0
              ? `Sign in to complete checkout. Your ${guestItemCount} guest ${guestItemCount === 1 ? "item" : "items"} will be merged into your account cart automatically.`
              : "Sign in to complete checkout with your saved addresses and Cash on Delivery."
          }
        />
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="mx-auto max-w-5xl space-y-6 px-4 py-6">
        <h1 className="text-2xl font-bold">Checkout</h1>
        {isAuthError(loadError) ? (
          <SignInRequired next="/checkout" message="Your session has expired. Please sign in again to continue checkout." />
        ) : (
          <ServiceUnavailable error={loadError} onRetry={load} />
        )}
      </div>
    );
  }

  if (placedOrder) {
    return (
      <div className="mx-auto max-w-2xl space-y-4 px-4 py-10 text-center">
        <CheckCircle2 className="mx-auto size-14 text-emerald-600" aria-hidden />
        <h1 className="text-2xl font-bold">Order placed successfully</h1>
        <p className="text-sm text-muted-foreground">
          Order <span className="font-semibold text-foreground">{placedOrder.id}</span>
          {placedOrder.store ? ` from ${placedOrder.store.name}` : ""}.{" "}
          {placedOrder.paymentMethodCode.toLowerCase().includes("cod") ||
          placedOrder.paymentStatus === "pending_collection" ? (
            <>
              Please keep{" "}
              <span className="font-semibold text-foreground">
                {formatPriceMinor(placedOrder.totalMinor, placedOrder.currency)}
              </span>{" "}
              ready in cash - you will pay when your order is delivered
              {selectedAddress
                ? ` to ${selectedAddress.city}, ${selectedAddress.district}`
                : ""}
              .
            </>
          ) : (
            <>
              Total{" "}
              <span className="font-semibold text-foreground">
                {formatPriceMinor(placedOrder.totalMinor, placedOrder.currency)}
              </span>{" "}
              (including delivery{" "}
              {formatPriceMinor(placedOrder.shippingChargeMinor, placedOrder.currency)}),
              calculated by the server.
            </>
          )}
        </p>
        <div className="flex flex-col justify-center gap-2 pt-2 sm:flex-row">
          <Button asChild>
            <Link href={`/orders/${encodeURIComponent(placedOrder.id)}`}>View order</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/orders">View my orders</Link>
          </Button>
          <Button asChild variant="ghost">
            <Link href="/products">Continue shopping</Link>
          </Button>
        </div>
      </div>
    );
  }

  if (!cart || cart.items.length === 0) {
    return (
      <div className="mx-auto max-w-5xl space-y-6 px-4 py-6">
        <h1 className="text-2xl font-bold">Checkout</h1>
        <div className="flex flex-col items-center gap-3 rounded-lg border bg-card px-4 py-16 text-center shadow-sm">
          <StoreIcon className="size-12 text-muted-foreground" aria-hidden />
          <h2 className="text-lg font-semibold">Your cart is empty</h2>
          <p className="max-w-sm text-sm text-muted-foreground">
            Add products to your cart before checking out.
          </p>
          <Button asChild>
            <Link href="/products">Browse products</Link>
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
            {addresses.length === 0 ? (
              <p className="mt-3 text-sm text-muted-foreground">
                You have no saved addresses yet. Add one to place your order.
              </p>
            ) : (
              <div role="radiogroup" aria-label="Delivery address" className="mt-3 space-y-3">
                {addresses.map((address) => {
                  const selected = address.id === selectedAddressId;
                  return (
                    <button
                      key={address.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      disabled={placingOrder}
                      onClick={() => {
                        resetAttemptIfFailed();
                        setSelectedAddressId(address.id);
                      }}
                      className={cn(
                        "block min-h-11 w-full cursor-pointer rounded-md border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
                        selected
                          ? "border-primary bg-accent/60"
                          : "hover:border-primary/50 hover:bg-muted/60",
                      )}
                    >
                      <span className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                        {address.recipientName}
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
                        {address.line1}
                        {address.line2 ? `, ${address.line2}` : ""}, {address.city},{" "}
                        {address.district}
                        {address.postalCode ? ` - ${address.postalCode}` : ""}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
            {/* Create forms live on their own page (UI rule), never a modal. */}
            <Button asChild variant="outline" className="mt-3">
              <Link href="/checkout/address/new">
                <Plus aria-hidden /> Add new address
              </Link>
            </Button>
          </section>

          {/* Payment methods from the server (COD now; others when enabled) */}
          <section aria-labelledby="payment-heading" className="rounded-lg border bg-card p-4 shadow-sm">
            <h2 id="payment-heading" className="font-semibold">
              Payment Method
            </h2>
            {paymentMethods.length === 0 ? (
              <p role="alert" className="mt-3 text-sm text-destructive">
                No payment methods are currently available. Please try again later.
              </p>
            ) : (
              <div role="radiogroup" aria-label="Payment method" className="mt-3 space-y-3">
                {paymentMethods.map((method) => {
                  const Icon = paymentIcon(method);
                  const selected = method.code === selectedPaymentCode;
                  return (
                    <button
                      key={method.code}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      disabled={placingOrder}
                      onClick={() => {
                        resetAttemptIfFailed();
                        setSelectedPaymentCode(method.code);
                      }}
                      className={cn(
                        "flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-md border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
                        selected
                          ? "border-primary bg-accent/60"
                          : "hover:border-primary/50 hover:bg-muted/60",
                      )}
                    >
                      <Icon className="size-6 shrink-0 text-secondary" aria-hidden />
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold">{method.displayName}</span>
                        <span className="block text-xs text-muted-foreground">
                          {method.kind === "cod"
                            ? "Pay in cash when your order arrives."
                            : "Pay online securely."}
                        </span>
                      </span>
                      {selected ? (
                        <CheckCircle2 className="size-5 shrink-0 text-primary" aria-hidden />
                      ) : null}
                    </button>
                  );
                })}
                {/* Honest roadmap placeholders, clearly disabled - not server data. */}
                {!paymentMethods.some((method) => method.kind !== "cod") ? (
                  <>
                    {[
                      { label: "Debit / Credit Card", icon: CreditCard },
                      { label: "Mobile Banking (bKash / Nagad)", icon: Smartphone },
                    ].map(({ label, icon: Icon }) => (
                      <div
                        key={label}
                        aria-disabled="true"
                        className="flex min-h-11 w-full cursor-not-allowed items-center gap-3 rounded-md border p-3 text-left opacity-50"
                      >
                        <Icon className="size-6 shrink-0 text-secondary" aria-hidden />
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-semibold">{label}</span>
                          <span className="block text-xs text-muted-foreground">Coming soon.</span>
                        </span>
                        <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                          Coming soon
                        </span>
                      </div>
                    ))}
                  </>
                ) : null}
              </div>
            )}
          </section>
        </div>

        {/* Per-store order summary (server amounts only) */}
        <section aria-labelledby="summary-heading" className="rounded-lg border bg-card p-4 shadow-sm">
          <h2 id="summary-heading" className="font-semibold">
            Order Summary
          </h2>
          <div className="mt-3 space-y-4">
            {groups.map((group) => (
              <div key={group.storeId} className="space-y-1.5">
                <h3 className="flex items-center gap-1.5 text-sm font-semibold">
                  <StoreIcon className="size-4 text-secondary" aria-hidden />
                  {group.storeName}
                </h3>
                {group.items.map((item) => (
                  <p key={item.id} className="flex items-start justify-between gap-3 text-sm">
                    <span className="min-w-0 text-muted-foreground">
                      <span className="line-clamp-1">
                        {item.product?.title ?? "Product unavailable"}
                      </span>
                      <span className="text-xs">Qty {item.quantity}</span>
                    </span>
                    <span className="shrink-0">
                      {formatPriceMinor(item.lineTotalMinor, item.currency)}
                    </span>
                  </p>
                ))}
                <p className="flex items-center justify-between border-t pt-1.5 text-sm font-semibold">
                  <span>{group.storeName} subtotal</span>
                  <span>{formatPriceMinor(group.subtotalMinor, cart.currency)}</span>
                </p>
              </div>
            ))}
          </div>
          <p className="mt-4 flex items-center justify-between border-t pt-3 text-sm">
            <span className="text-muted-foreground">Items subtotal</span>
            <span className="font-semibold">
              {formatPriceMinor(cart.subtotalMinor, cart.currency)}
            </span>
          </p>
          <p className="mt-1 flex items-center justify-between text-sm text-muted-foreground">
            <span>Delivery charge</span>
            <span>Calculated by the server</span>
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            The final {isCod ? "cash-on-delivery amount" : "total"}, including the
            delivery charge, is calculated by the server when you place the order
            and shown on the confirmation screen. Prices are never taken from
            your browser.
          </p>
          {orderError ? (
            <p role="alert" className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm text-destructive">
              {orderError}
            </p>
          ) : null}
          <Button
            size="lg"
            className="mt-4 w-full"
            loading={placingOrder}
            disabled={!selectedAddress || !selectedMethod}
            onClick={() => void placeOrder()}
          >
            {placingOrder ? "Placing order…" : "Place order"}
          </Button>
          {!selectedAddress ? (
            <p className="mt-2 text-center text-xs text-destructive">
              Please add and select a delivery address first.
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
