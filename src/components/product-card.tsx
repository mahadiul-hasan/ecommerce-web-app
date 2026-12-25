"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, ShoppingCart, Star } from "lucide-react";

import { Button } from "@/components/ui/button";
import { addToCart, type ProductCardData } from "@/lib/api";
import { addGuestCartItem } from "@/lib/guest-cart";
import { errorMessage, getAccessToken } from "@/lib/graphql";
import { formatPriceMinor } from "@/lib/utils";

// Product card (Design 1). Prices are server display values only; adding to
// cart sends productId + quantity (account cart) or stores IDs locally
// (guest cart, merged on sign-in). No price is ever sent back.
export function ProductCard({ product }: { product: ProductCardData }) {
  const [pending, setPending] = useState(false);
  const [added, setAdded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const discount =
    product.compareAtPriceMinor && product.compareAtPriceMinor > product.priceMinor
      ? Math.round((1 - product.priceMinor / product.compareAtPriceMinor) * 100)
      : null;

  async function handleAdd() {
    if (pending) return;
    setPending(true);
    setError(null);
    try {
      if (getAccessToken()) {
        await addToCart(product.id, null, 1);
      } else {
        addGuestCartItem(
          {
            productId: product.id,
            variantId: null,
            titleSnapshot: product.title,
            slugSnapshot: product.slug,
            storeNameSnapshot: product.store.name,
          },
          1,
        );
      }
      setAdded(true);
      setTimeout(() => setAdded(false), 2000);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex h-full flex-col rounded-lg border bg-card p-3 shadow-sm transition-shadow hover:shadow-md">
      <Link href={`/products/${product.slug}`} className="group block">
        <div className="relative mb-3 flex aspect-square items-center justify-center rounded-md bg-muted text-xs text-muted-foreground">
          Product image
          {discount ? (
            <span className="absolute left-2 top-2 rounded bg-primary px-1.5 py-0.5 text-[11px] font-semibold text-primary-foreground">
              -{discount}%
            </span>
          ) : null}
        </div>
        <h3 className="line-clamp-2 min-h-10 text-sm font-medium group-hover:text-primary">
          {product.title}
        </h3>
      </Link>
      <p className="mt-1 text-base font-bold text-primary">
        {formatPriceMinor(product.priceMinor, product.currency)}
      </p>
      {product.compareAtPriceMinor && product.compareAtPriceMinor > product.priceMinor ? (
        <p className="text-xs text-muted-foreground line-through">
          {formatPriceMinor(product.compareAtPriceMinor, product.currency)}
        </p>
      ) : null}
      <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
        {product.store.rating !== null ? (
          <>
            <Star className="size-3.5 fill-amber-400 text-amber-400" aria-hidden />
            {product.store.rating} ·{" "}
          </>
        ) : null}
        {product.store.name}
      </p>
      <Button
        variant="outline"
        size="sm"
        className="mt-3 w-full"
        loading={pending}
        onClick={() => void handleAdd()}
        aria-label={`Add ${product.title} to cart`}
      >
        {added ? <Check aria-hidden /> : <ShoppingCart aria-hidden />}
        {added ? "Added" : "Add to cart"}
      </Button>
      {error ? (
        <p role="alert" className="mt-2 text-xs text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
