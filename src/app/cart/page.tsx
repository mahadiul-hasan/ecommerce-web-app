"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Info, Loader2, Minus, Plus, ShoppingCart, Store as StoreIcon, Trash2 } from "lucide-react";

import { ConfirmDialog } from "@/components/confirm-dialog";
import { ServiceUnavailable } from "@/components/service-unavailable";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  fetchMyCart,
  fetchProductById,
  mergeGuestCart,
  removeCartItem,
  updateCartItem,
  type Cart,
} from "@/lib/api";
import {
  clearGuestCart,
  readGuestCart,
  removeGuestCartItem,
  setGuestCartItemQuantity,
} from "@/lib/guest-cart";
import { errorMessage, getAccessToken, isAuthError } from "@/lib/graphql";
import { useAuth } from "@/lib/use-auth";
import { formatPriceMinor } from "@/lib/utils";

// Cart page, wired to the gateway.
// - Signed in: myCart / updateCartItem / removeCartItem (IDs + quantities
//   only; unit/line/subtotal amounts are server-computed display values).
// - Guest: items live in localStorage (guest token + IDs/quantities) and
//   live prices are re-read via product(id) on every load - prices are
//   never stored client-side. On sign-in they merge via mergeGuestCart.
// - Gateway unreachable: clear unavailable/retry state, no fake data.

interface CartRow {
  key: string;
  /** Server cart item id (signed-in only). */
  itemId: string | null;
  productId: string;
  variantId: string | null;
  title: string;
  slug: string | null;
  storeId: string;
  storeName: string;
  unitPriceMinor: number | null;
  compareAtPriceMinor: number | null;
  lineTotalMinor: number | null;
  currency: string;
  quantity: number;
  unavailable: boolean;
}

function rowsFromServerCart(cart: Cart): CartRow[] {
  return cart.items.map((item) => ({
    key: item.id,
    itemId: item.id,
    productId: item.product?.id ?? "",
    variantId: item.variantId,
    title: item.product?.title ?? "Product unavailable",
    slug: item.product?.slug ?? null,
    storeId: item.product?.store.id ?? "unknown",
    storeName: item.product?.store.name ?? "Unknown store",
    unitPriceMinor: item.unitPriceMinor,
    compareAtPriceMinor: item.product?.compareAtPriceMinor ?? null,
    lineTotalMinor: item.lineTotalMinor,
    currency: item.currency,
    quantity: item.quantity,
    unavailable: item.product === null,
  }));
}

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
  const { ready, isSignedIn } = useAuth();
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [rows, setRows] = useState<CartRow[]>([]);
  const [serverSubtotalMinor, setServerSubtotalMinor] = useState<number | null>(null);
  const [currency, setCurrency] = useState("BDT");
  const [guestItemCount, setGuestItemCount] = useState(0);
  const [mergeFailed, setMergeFailed] = useState(false);
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const [removingRow, setRemovingRow] = useState<CartRow | null>(null);
  const [removePending, setRemovePending] = useState(false);
  const [clearAllOpen, setClearAllOpen] = useState(false);
  const [clearAllPending, setClearAllPending] = useState(false);
  const [mergePending, setMergePending] = useState(false);
  const [checkoutPending, setCheckoutPending] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      if (getAccessToken()) {
        const cart = await fetchMyCart();
        setRows(rowsFromServerCart(cart));
        setServerSubtotalMinor(cart.subtotalMinor);
        setCurrency(cart.currency);
        setGuestItemCount(readGuestCart().items.length);
      } else {
        const guest = readGuestCart();
        setGuestItemCount(guest.items.length);
        // Live server prices for guest items; a network failure surfaces as
        // the unavailable state rather than stale stored prices.
        const products = await Promise.all(
          guest.items.map((item) => fetchProductById(item.productId)),
        );
        const guestRows: CartRow[] = guest.items.map((item, index) => {
          const product = products[index];
          const variant = product?.variants.find((entry) => entry.id === item.variantId);
          const unitPriceMinor = product
            ? (variant?.priceMinor ?? product.priceMinor)
            : null;
          return {
            key: `${item.productId}:${item.variantId ?? ""}`,
            itemId: null,
            productId: item.productId,
            variantId: item.variantId,
            title: product?.title ?? item.titleSnapshot,
            slug: product?.slug ?? item.slugSnapshot,
            storeId: product?.store.id ?? "unknown",
            storeName: product?.store.name ?? item.storeNameSnapshot ?? "Unknown store",
            unitPriceMinor,
            compareAtPriceMinor: product?.compareAtPriceMinor ?? null,
            lineTotalMinor: unitPriceMinor !== null ? unitPriceMinor * item.quantity : null,
            currency: product?.currency ?? "BDT",
            quantity: item.quantity,
            unavailable: product === null,
          };
        });
        setRows(guestRows);
        setServerSubtotalMinor(null);
        setCurrency(guestRows[0]?.currency ?? "BDT");
      }
    } catch (error) {
      setLoadError(error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!ready) return;
    setMergeFailed(new URLSearchParams(window.location.search).get("merge") === "failed");
    void load();
  }, [ready, isSignedIn, load]);

  const groups = useMemo(() => {
    const map = new Map<string, { storeId: string; storeName: string; rows: CartRow[]; subtotalMinor: number }>();
    for (const row of rows) {
      let group = map.get(row.storeId);
      if (!group) {
        group = { storeId: row.storeId, storeName: row.storeName, rows: [], subtotalMinor: 0 };
        map.set(row.storeId, group);
      }
      group.rows.push(row);
      group.subtotalMinor += row.lineTotalMinor ?? 0;
    }
    return [...map.values()];
  }, [rows]);

  const itemCount = rows.reduce((sum, row) => sum + row.quantity, 0);
  const grandSubtotalMinor =
    serverSubtotalMinor ?? rows.reduce((sum, row) => sum + (row.lineTotalMinor ?? 0), 0);

  async function changeQuantity(row: CartRow, nextQuantity: number) {
    if (nextQuantity < 1 || nextQuantity > 99 || pendingKey) return;
    setPendingKey(row.key);
    setActionError(null);
    try {
      if (row.itemId) {
        const cart = await updateCartItem(row.itemId, nextQuantity);
        setRows(rowsFromServerCart(cart));
        setServerSubtotalMinor(cart.subtotalMinor);
      } else {
        setGuestCartItemQuantity(row.productId, row.variantId, nextQuantity);
        await load();
      }
    } catch (error) {
      setActionError(errorMessage(error));
    } finally {
      setPendingKey(null);
    }
  }

  async function confirmRemove() {
    if (!removingRow) return;
    setRemovePending(true);
    setActionError(null);
    try {
      if (removingRow.itemId) {
        const cart = await removeCartItem(removingRow.itemId);
        setRows(rowsFromServerCart(cart));
        setServerSubtotalMinor(cart.subtotalMinor);
      } else {
        removeGuestCartItem(removingRow.productId, removingRow.variantId);
        await load();
      }
      setRemovingRow(null);
    } catch (error) {
      setActionError(errorMessage(error));
    } finally {
      setRemovePending(false);
    }
  }

  async function confirmClearAll() {
    setClearAllPending(true);
    setActionError(null);
    try {
      if (isSignedIn) {
        // Bulk delete: the schema has no clear-cart mutation, so remove
        // each server item; stop and report on the first failure.
        let cart: Cart | null = null;
        for (const row of rows) {
          if (row.itemId) cart = await removeCartItem(row.itemId);
        }
        if (cart) {
          setRows(rowsFromServerCart(cart));
          setServerSubtotalMinor(cart.subtotalMinor);
        } else {
          setRows([]);
          setServerSubtotalMinor(0);
        }
      } else {
        clearGuestCart();
        await load();
      }
      setClearAllOpen(false);
    } catch (error) {
      setActionError(errorMessage(error));
      void load();
    } finally {
      setClearAllPending(false);
    }
  }

  async function handleMerge() {
    setMergePending(true);
    setActionError(null);
    try {
      await mergeGuestCart();
      setMergeFailed(false);
      await load();
    } catch (error) {
      setActionError(errorMessage(error));
    } finally {
      setMergePending(false);
    }
  }

  function proceedToCheckout() {
    setCheckoutPending(true);
    router.push(isSignedIn ? "/checkout" : "/login?next=%2Fcheckout");
  }

  if (!ready || loading) return <CartSkeleton />;

  if (loadError) {
    return (
      <div className="mx-auto max-w-5xl space-y-6 px-4 py-6">
        <h1 className="text-2xl font-bold">Shopping Cart</h1>
        {isAuthError(loadError) ? (
          <div className="flex flex-col items-center gap-3 rounded-lg border bg-card px-4 py-14 text-center shadow-sm">
            <Info className="size-12 text-muted-foreground" aria-hidden />
            <h2 className="text-lg font-semibold">Your session has expired</h2>
            <p className="max-w-sm text-sm text-muted-foreground">
              Please sign in again to see your account cart.
            </p>
            <Button asChild>
              <Link href="/login?next=%2Fcart">Sign in</Link>
            </Button>
          </div>
        ) : (
          <ServiceUnavailable error={loadError} onRetry={load} />
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">
          Shopping Cart
          {itemCount > 0 ? (
            <span className="ml-2 text-base font-normal text-muted-foreground">
              ({itemCount} {itemCount === 1 ? "item" : "items"})
            </span>
          ) : null}
        </h1>
        {rows.length > 0 ? (
          <Button
            variant="ghost"
            size="sm"
            className="text-destructive hover:bg-red-50 hover:text-destructive"
            onClick={() => setClearAllOpen(true)}
          >
            <Trash2 aria-hidden /> Remove all
          </Button>
        ) : null}
      </div>

      {!isSignedIn && rows.length > 0 ? (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900">
          <Info className="size-5 shrink-0" aria-hidden />
          <p className="min-w-0 flex-1">
            You are shopping as a guest. Sign in and this cart will be merged
            into your account cart - nothing will be lost.
          </p>
          <Button asChild variant="outline" size="sm">
            <Link href="/login?next=%2Fcart">Sign in</Link>
          </Button>
        </div>
      ) : null}

      {isSignedIn && guestItemCount > 0 ? (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <Info className="size-5 shrink-0" aria-hidden />
          <p className="min-w-0 flex-1">
            {mergeFailed
              ? "Your guest cart could not be merged automatically. "
              : ""}
            {guestItemCount} guest {guestItemCount === 1 ? "item is" : "items are"} still
            saved on this device.
          </p>
          <Button variant="outline" size="sm" loading={mergePending} onClick={() => void handleMerge()}>
            Merge into my cart
          </Button>
        </div>
      ) : null}

      {actionError ? (
        <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-destructive">
          {actionError}
        </p>
      ) : null}

      {rows.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-lg border bg-card px-4 py-16 text-center shadow-sm">
          <ShoppingCart className="size-12 text-muted-foreground" aria-hidden />
          <h2 className="text-lg font-semibold">Your cart is empty</h2>
          <p className="max-w-sm text-sm text-muted-foreground">
            Browse products from trusted stores and add them to your cart.
          </p>
          <Button asChild>
            <Link href="/products">Continue shopping</Link>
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
                {group.storeId !== "unknown" ? (
                  <Link
                    href={`/products?storeId=${encodeURIComponent(group.storeId)}`}
                    className="hover:text-primary"
                  >
                    {group.storeName}
                  </Link>
                ) : (
                  group.storeName
                )}
              </h2>
              <ul className="divide-y">
                {group.rows.map((row) => {
                  const pending = pendingKey === row.key;
                  return (
                    <li key={row.key} className="flex gap-3 px-4 py-4">
                      <div
                        className="flex size-20 shrink-0 items-center justify-center rounded-md bg-muted px-1 text-center text-[11px] text-muted-foreground"
                        aria-hidden
                      >
                        Product image
                      </div>
                      <div className="min-w-0 flex-1">
                        {row.slug && !row.unavailable ? (
                          <Link
                            href={`/products/${row.slug}`}
                            className="line-clamp-2 text-sm font-medium hover:text-primary"
                          >
                            {row.title}
                          </Link>
                        ) : (
                          <p className="line-clamp-2 text-sm font-medium">{row.title}</p>
                        )}
                        {row.unavailable ? (
                          <p className="mt-0.5 text-xs text-destructive">
                            This product is no longer available. Please remove it.
                          </p>
                        ) : null}
                        {row.unitPriceMinor !== null ? (
                          <p className="mt-1 text-base font-bold text-primary">
                            {formatPriceMinor(row.unitPriceMinor, row.currency)}
                            {row.compareAtPriceMinor &&
                            row.compareAtPriceMinor > row.unitPriceMinor ? (
                              <span className="ml-2 text-xs font-normal text-muted-foreground line-through">
                                {formatPriceMinor(row.compareAtPriceMinor, row.currency)}
                              </span>
                            ) : null}
                          </p>
                        ) : null}

                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <div className="inline-flex items-center rounded-md border">
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label={`Decrease quantity of ${row.title}`}
                              disabled={row.quantity <= 1 || pending}
                              onClick={() => void changeQuantity(row, row.quantity - 1)}
                            >
                              <Minus aria-hidden />
                            </Button>
                            <span
                              className="flex min-w-10 items-center justify-center text-sm font-medium"
                              aria-live="polite"
                              aria-label={`Quantity ${row.quantity}`}
                            >
                              {pending ? (
                                <Loader2 className="size-4 animate-spin" aria-hidden />
                              ) : (
                                row.quantity
                              )}
                            </span>
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label={`Increase quantity of ${row.title}`}
                              disabled={row.quantity >= 99 || pending}
                              onClick={() => void changeQuantity(row, row.quantity + 1)}
                            >
                              <Plus aria-hidden />
                            </Button>
                          </div>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-destructive hover:bg-red-50 hover:text-destructive"
                            disabled={pending}
                            onClick={() => setRemovingRow(row)}
                          >
                            <Trash2 aria-hidden /> Remove
                          </Button>
                          {row.lineTotalMinor !== null ? (
                            <span className="ml-auto text-sm font-semibold">
                              {formatPriceMinor(row.lineTotalMinor, row.currency)}
                            </span>
                          ) : null}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
              <p className="flex items-center justify-between border-t px-4 py-3 text-sm">
                <span className="text-muted-foreground">Subtotal from {group.storeName}</span>
                <span className="font-semibold">
                  {formatPriceMinor(group.subtotalMinor, currency)}
                </span>
              </p>
            </section>
          ))}

          <section
            aria-label="Cart summary"
            className="space-y-3 rounded-lg border bg-card p-4 shadow-sm"
          >
            {groups.map((group) => (
              <p key={group.storeId} className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">{group.storeName} subtotal</span>
                <span>{formatPriceMinor(group.subtotalMinor, currency)}</span>
              </p>
            ))}
            <p className="flex items-center justify-between text-sm text-muted-foreground">
              <span>Delivery charge</span>
              <span>Calculated by the server at checkout</span>
            </p>
            <p className="flex items-center justify-between border-t pt-3 text-base font-bold">
              <span>Grand subtotal</span>
              <span className="text-primary">{formatPriceMinor(grandSubtotalMinor, currency)}</span>
            </p>
            <Button
              size="lg"
              className="w-full"
              loading={checkoutPending}
              onClick={proceedToCheckout}
            >
              {isSignedIn ? "Proceed to checkout" : "Sign in to checkout"}
            </Button>
            <Button asChild variant="ghost" className="w-full">
              <Link href="/products">Continue shopping</Link>
            </Button>
          </section>
        </>
      )}

      <ConfirmDialog
        open={removingRow !== null}
        title="Remove this item?"
        description={
          removingRow ? `"${removingRow.title}" will be removed from your cart.` : ""
        }
        confirmLabel="Remove item"
        pending={removePending}
        onConfirm={() => void confirmRemove()}
        onCancel={() => setRemovingRow(null)}
      />
      <ConfirmDialog
        open={clearAllOpen}
        title="Remove all items?"
        description={`All ${itemCount} ${itemCount === 1 ? "item" : "items"} will be removed from your cart. This cannot be undone.`}
        confirmLabel="Remove all"
        pending={clearAllPending}
        onConfirm={() => void confirmClearAll()}
        onCancel={() => setClearAllOpen(false)}
      />
    </div>
  );
}
