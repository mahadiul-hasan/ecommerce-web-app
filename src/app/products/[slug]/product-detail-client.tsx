"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Minus, Plus, ShoppingCart, Star, Store as StoreIcon, Zap } from "lucide-react";

import { Button } from "@/components/ui/button";
import { addToCart, variantLabel, type Product } from "@/lib/api";
import { addGuestCartItem } from "@/lib/guest-cart";
import { errorMessage, getAccessToken } from "@/lib/graphql";
import { cn, formatPriceMinor } from "@/lib/utils";

// Product detail actions (Design 1). Price shown is the server value for
// the selected variant (variant.priceMinor when set, else the product
// price). Add-to-cart sends productId + variantId + quantity only.
export function ProductDetailClient({ product }: { product: Product }) {
  const router = useRouter();
  const activeVariants = useMemo(
    () => product.variants.filter((variant) => variant.isActive),
    [product.variants],
  );
  const [variantId, setVariantId] = useState<string | null>(
    activeVariants[0]?.id ?? null,
  );
  const [quantity, setQuantity] = useState(1);
  const [pendingAction, setPendingAction] = useState<"add" | "buy" | null>(null);
  const [added, setAdded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedVariant = activeVariants.find((variant) => variant.id === variantId) ?? null;
  const displayPriceMinor = selectedVariant?.priceMinor ?? product.priceMinor;
  const discount =
    product.compareAtPriceMinor && product.compareAtPriceMinor > displayPriceMinor
      ? Math.round((1 - displayPriceMinor / product.compareAtPriceMinor) * 100)
      : null;

  async function addCurrentToCart(): Promise<void> {
    if (getAccessToken()) {
      await addToCart(product.id, variantId, quantity);
    } else {
      addGuestCartItem(
        {
          productId: product.id,
          variantId,
          titleSnapshot: product.title,
          slugSnapshot: product.slug,
          storeNameSnapshot: product.store.name,
        },
        quantity,
      );
    }
  }

  async function handleAdd() {
    if (pendingAction) return;
    setPendingAction("add");
    setError(null);
    try {
      await addCurrentToCart();
      setAdded(true);
      setTimeout(() => setAdded(false), 2500);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setPendingAction(null);
    }
  }

  async function handleBuyNow() {
    if (pendingAction) return;
    setPendingAction("buy");
    setError(null);
    try {
      await addCurrentToCart();
      router.push("/checkout");
    } catch (err) {
      setError(errorMessage(err));
      setPendingAction(null);
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-6">
      <nav aria-label="Breadcrumb" className="text-sm text-muted-foreground">
        <Link href="/" className="hover:text-primary">Home</Link>
        {" / "}
        <Link href="/products" className="hover:text-primary">Products</Link>
        {product.category ? (
          <>
            {" / "}
            <Link
              href={`/products?categoryId=${encodeURIComponent(product.category.id)}`}
              className="hover:text-primary"
            >
              {product.category.name}
            </Link>
          </>
        ) : null}
      </nav>

      <div className="mt-4 grid items-start gap-6 md:grid-cols-2">
        <div className="relative flex aspect-square items-center justify-center rounded-lg border bg-muted text-sm text-muted-foreground">
          Product image
          {discount ? (
            <span className="absolute left-3 top-3 rounded bg-primary px-2 py-1 text-xs font-semibold text-primary-foreground">
              -{discount}%
            </span>
          ) : null}
        </div>

        <section className="space-y-4 rounded-lg border bg-card p-4 shadow-sm sm:p-6">
          <div>
            <h1 className="text-2xl font-bold">{product.title}</h1>
            <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <StoreIcon className="size-4" aria-hidden />
                <Link
                  href={`/products?storeId=${encodeURIComponent(product.store.id)}`}
                  className="hover:text-primary"
                >
                  {product.store.name}
                </Link>
              </span>
              {product.store.rating !== null ? (
                <span className="inline-flex items-center gap-1">
                  <Star className="size-4 fill-amber-400 text-amber-400" aria-hidden />
                  {product.store.rating}
                </span>
              ) : null}
              {product.brand ? <span>Brand: {product.brand.name}</span> : null}
              <span className="capitalize">{product.status}</span>
            </p>
          </div>

          <p className="flex flex-wrap items-baseline gap-2">
            <span className="text-3xl font-bold text-primary">
              {formatPriceMinor(displayPriceMinor, product.currency)}
            </span>
            {discount && product.compareAtPriceMinor ? (
              <span className="text-sm text-muted-foreground line-through">
                {formatPriceMinor(product.compareAtPriceMinor, product.currency)}
              </span>
            ) : null}
          </p>

          {activeVariants.length > 0 ? (
            <fieldset>
              <legend className="text-sm font-medium">Variant</legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {activeVariants.map((variant) => (
                  <Button
                    key={variant.id}
                    type="button"
                    variant={variant.id === variantId ? "default" : "outline"}
                    aria-pressed={variant.id === variantId}
                    disabled={pendingAction !== null}
                    onClick={() => setVariantId(variant.id)}
                    className={cn(variant.id === variantId && "pointer-events-none")}
                  >
                    {variantLabel(variant)}
                  </Button>
                ))}
              </div>
            </fieldset>
          ) : null}

          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm font-medium" id="quantity-label">
              Quantity
            </span>
            <div className="inline-flex items-center rounded-md border" aria-labelledby="quantity-label">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Decrease quantity"
                disabled={quantity <= 1 || pendingAction !== null}
                onClick={() => setQuantity((current) => Math.max(1, current - 1))}
              >
                <Minus aria-hidden />
              </Button>
              <span className="min-w-10 text-center text-sm font-medium" aria-live="polite">
                {quantity}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Increase quantity"
                disabled={quantity >= 99 || pendingAction !== null}
                onClick={() => setQuantity((current) => Math.min(99, current + 1))}
              >
                <Plus aria-hidden />
              </Button>
            </div>
          </div>

          {error ? (
            <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-destructive">
              {error}
            </p>
          ) : null}
          {added ? (
            <p role="status" className="flex items-center gap-2 rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
              <Check className="size-4" aria-hidden /> Added to cart.{" "}
              <Link href="/cart" className="font-semibold underline">
                View cart
              </Link>
            </p>
          ) : null}

          <div className="flex flex-col gap-2 sm:flex-row">
            <Button
              size="lg"
              variant="outline"
              className="flex-1"
              loading={pendingAction === "add"}
              disabled={pendingAction !== null}
              onClick={() => void handleAdd()}
            >
              <ShoppingCart aria-hidden /> Add to cart
            </Button>
            <Button
              size="lg"
              className="flex-1"
              loading={pendingAction === "buy"}
              disabled={pendingAction !== null}
              onClick={() => void handleBuyNow()}
            >
              <Zap aria-hidden /> Buy now
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Cash on delivery available. Final delivery charge and total are
            calculated by the server at checkout.
          </p>

          {product.description ? (
            <div className="border-t pt-4">
              <h2 className="font-semibold">Description</h2>
              <p className="mt-1 whitespace-pre-line text-sm text-muted-foreground">
                {product.description}
              </p>
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
}
