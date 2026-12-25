"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Info, Loader2, Minus, Plus, ShoppingCart, Store as StoreIcon, Trash2 } from "lucide-react";

import { ConfirmDialog } from "@/components/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  PLACEHOLDER_CART_ITEMS,
  groupCartByStore,
  type CartItem,
} from "@/lib/placeholder-commerce";
import { formatPriceMinor } from "@/lib/utils";

// Cart page (Phase 2). Placeholder data pending GraphQL wiring to
// cart-service via the gateway. Mutations will send only productId /
// variantId / quantity - prices shown here are read-only server display
// values and are never sent back for charging; the server recomputes
// every total at checkout.

function CartSkeleton() {
  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6" aria-busy="true" aria-label="Loading cart">
      <Skeleton className="h-8 w-40" />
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

export default function CartPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<CartItem[]>(PLACEHOLDER_CART_ITEMS);
  const [pendingItemId, setPendingItemId] = useState<string | null>(null);
  const [removingItem, setRemovingItem] = useState<CartItem | null>(null);
  const [removePending, setRemovePending] = useState(false);
  const [checkoutPending, setCheckoutPending] = useState(false);

  // Simulated fetch until the GraphQL cart query is wired (skeleton rule).
  useEffect(() => {
    const timer = setTimeout(() => setLoading(false), 600);
    return () => clearTimeout(timer);
  }, []);

  const groups = useMemo(() => groupCartByStore(items), [items]);
  // Display-only grand subtotal; delivery charges are quoted at checkout
  // and the chargeable total is always computed server-side.
  const grandSubtotalMinor = groups.reduce((sum, group) => sum + group.subtotalMinor, 0);
  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);

  function changeQuantity(item: CartItem, nextQuantity: number) {
    if (nextQuantity < 1 || nextQuantity > item.maxQuantity || pendingItemId) return;
    setPendingItemId(item.id);
    // Simulated mutation round-trip (spinner + disabled while pending).
    setTimeout(() => {
      setItems((current) =>
        current.map((entry) =>
          entry.id === item.id ? { ...entry, quantity: nextQuantity } : entry,
        ),
      );
      setPendingItemId(null);
    }, 350);
  }

  function confirmRemove() {
    if (!removingItem) return;
    setRemovePending(true);
    setTimeout(() => {
      setItems((current) => current.filter((entry) => entry.id !== removingItem.id));
      setRemovePending(false);
      setRemovingItem(null);
    }, 450);
  }

  function proceedToCheckout() {
    setCheckoutPending(true);
    setTimeout(() => router.push("/checkout"), 400);
  }

  if (loading) return <CartSkeleton />;

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6">
      <h1 className="text-2xl font-bold">
        Shopping Cart
        {itemCount > 0 ? (
          <span className="ml-2 text-base font-normal text-muted-foreground">
            ({itemCount} {itemCount === 1 ? "item" : "items"})
          </span>
        ) : null}
      </h1>

      {/* Guest cart note: guest carts merge into the account cart on sign-in. */}
      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900">
        <Info className="size-5 shrink-0" aria-hidden />
        <p className="min-w-0 flex-1">
          You are shopping as a guest. Sign in and this cart will be merged
          into your account cart - nothing will be lost.
        </p>
        <Button asChild variant="outline" size="sm">
          <Link href="/account">Sign in</Link>
        </Button>
      </div>

      {items.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-lg border bg-card px-4 py-16 text-center shadow-sm">
          <ShoppingCart className="size-12 text-muted-foreground" aria-hidden />
          <h2 className="text-lg font-semibold">Your cart is empty</h2>
          <p className="max-w-sm text-sm text-muted-foreground">
            Browse products from trusted stores and add them to your cart.
          </p>
          <Button asChild>
            <Link href="/">Continue shopping</Link>
          </Button>
        </div>
      ) : (
        <>
          {groups.map((group) => (
            <section
              key={group.storeId}
              aria-label={`Items from ${group.storeName}`}
              className="overflow-hidden rounded-lg border bg-card shadow-sm"
            >
              <h2 className="flex items-center gap-2 border-b bg-muted/60 px-4 py-3 font-semibold">
                <StoreIcon className="size-5 text-secondary" aria-hidden />
                <Link href={`/stores/${group.storeId}`} className="hover:text-primary">
                  {group.storeName}
                </Link>
              </h2>
              <ul className="divide-y">
                {group.items.map((item) => {
                  const pending = pendingItemId === item.id;
                  return (
                    <li key={item.id} className="flex gap-3 px-4 py-4">
                      <div
                        className="flex size-20 shrink-0 items-center justify-center rounded-md bg-muted px-1 text-center text-[11px] text-muted-foreground"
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
                        {item.variantLabel ? (
                          <p className="mt-0.5 text-xs text-muted-foreground">{item.variantLabel}</p>
                        ) : null}
                        <p className="mt-1 text-base font-bold text-primary">
                          {formatPriceMinor(item.unitPriceMinor)}
                          {item.compareAtPriceMinor ? (
                            <span className="ml-2 text-xs font-normal text-muted-foreground line-through">
                              {formatPriceMinor(item.compareAtPriceMinor)}
                            </span>
                          ) : null}
                        </p>

                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          {/* Quantity stepper */}
                          <div className="inline-flex items-center rounded-md border">
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label={`Decrease quantity of ${item.productTitle}`}
                              disabled={item.quantity <= 1 || pending}
                              onClick={() => changeQuantity(item, item.quantity - 1)}
                            >
                              <Minus aria-hidden />
                            </Button>
                            <span
                              className="flex min-w-10 items-center justify-center text-sm font-medium"
                              aria-live="polite"
                              aria-label={`Quantity ${item.quantity}`}
                            >
                              {pending ? (
                                <Loader2 className="size-4 animate-spin" aria-hidden />
                              ) : (
                                item.quantity
                              )}
                            </span>
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label={`Increase quantity of ${item.productTitle}`}
                              disabled={item.quantity >= item.maxQuantity || pending}
                              onClick={() => changeQuantity(item, item.quantity + 1)}
                            >
                              <Plus aria-hidden />
                            </Button>
                          </div>
                          {item.quantity >= item.maxQuantity ? (
                            <span className="text-xs text-muted-foreground">
                              Max {item.maxQuantity} per order
                            </span>
                          ) : null}
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-destructive hover:bg-red-50 hover:text-destructive"
                            disabled={pending}
                            onClick={() => setRemovingItem(item)}
                          >
                            <Trash2 aria-hidden /> Remove
                          </Button>
                          <span className="ml-auto text-sm font-semibold">
                            {formatPriceMinor(item.unitPriceMinor * item.quantity)}
                          </span>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
              <p className="flex items-center justify-between border-t px-4 py-3 text-sm">
                <span className="text-muted-foreground">Subtotal from {group.storeName}</span>
                <span className="font-semibold">{formatPriceMinor(group.subtotalMinor)}</span>
              </p>
            </section>
          ))}

          {/* Order summary (display only; server recomputes at checkout) */}
          <section
            aria-label="Cart summary"
            className="space-y-3 rounded-lg border bg-card p-4 shadow-sm"
          >
            {groups.map((group) => (
              <p key={group.storeId} className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">{group.storeName} subtotal</span>
                <span>{formatPriceMinor(group.subtotalMinor)}</span>
              </p>
            ))}
            <p className="flex items-center justify-between text-sm text-muted-foreground">
              <span>Delivery charge</span>
              <span>Calculated at checkout</span>
            </p>
            <p className="flex items-center justify-between border-t pt-3 text-base font-bold">
              <span>Grand subtotal</span>
              <span className="text-primary">{formatPriceMinor(grandSubtotalMinor)}</span>
            </p>
            <Button
              size="lg"
              className="w-full"
              loading={checkoutPending}
              onClick={proceedToCheckout}
            >
              Proceed to checkout
            </Button>
            <Button asChild variant="ghost" className="w-full">
              <Link href="/">Continue shopping</Link>
            </Button>
          </section>
        </>
      )}

      <ConfirmDialog
        open={removingItem !== null}
        title="Remove this item?"
        description={
          removingItem
            ? `"${removingItem.productTitle}" will be removed from your cart.`
            : ""
        }
        confirmLabel="Remove item"
        pending={removePending}
        onConfirm={confirmRemove}
        onCancel={() => setRemovingItem(null)}
      />
    </div>
  );
}
