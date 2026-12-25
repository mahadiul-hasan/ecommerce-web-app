import Link from "next/link";
import { Flame, Star, Store as StoreIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { formatPriceMinor } from "@/lib/utils";

// Homepage skeleton (Design 1: clean light, orange + dark blue).
// Placeholder data only - real data arrives via GraphQL from the gateway
// (products / categories / stores queries) once services are wired.
// Prices below are display values in minor units, mirroring the API shape.

const CATEGORIES = [
  "Electronics", "Fashion", "Home & Living", "Beauty", "Sports",
  "Groceries", "Toys", "Automotive", "Books", "Health",
];

const FLASH_SALE = [
  { id: "p1", title: "Wireless Earbuds with Charging Case", priceMinor: 129900, compareAtPriceMinor: 199900, rating: 4.7, store: "TechHub BD" },
  { id: "p2", title: "Men's Cotton Panjabi - Eid Collection", priceMinor: 149000, compareAtPriceMinor: 220000, rating: 4.8, store: "Fashion House" },
  { id: "p3", title: "Stainless Steel Electric Kettle 1.8L", priceMinor: 115000, compareAtPriceMinor: 165000, rating: 4.6, store: "Home Essentials" },
  { id: "p4", title: "Smart Watch with Heart-Rate Tracking", priceMinor: 249900, compareAtPriceMinor: 399900, rating: 4.5, store: "TechHub BD" },
  { id: "p5", title: "Organic Honey 500g - Sundarbans", priceMinor: 65000, compareAtPriceMinor: 85000, rating: 4.9, store: "Nature's Basket" },
];

const STORES = [
  { id: "s1", name: "TechHub BD", rating: 4.8, products: 1240 },
  { id: "s2", name: "Fashion House", rating: 4.7, products: 860 },
  { id: "s3", name: "Home Essentials", rating: 4.6, products: 540 },
  { id: "s4", name: "Nature's Basket", rating: 4.9, products: 210 },
];

function discountPercent(priceMinor: number, compareAtPriceMinor: number) {
  return Math.round((1 - priceMinor / compareAtPriceMinor) * 100);
}

export default function HomePage() {
  return (
    <div className="mx-auto max-w-7xl space-y-10 px-4 py-6">
      {/* Category row */}
      <section aria-label="Categories">
        <ul className="flex gap-2 overflow-x-auto pb-1">
          {CATEGORIES.map((category) => (
            <li key={category} className="shrink-0">
              <Button asChild variant="outline" className="rounded-full">
                <Link href={`/categories/${category.toLowerCase().replace(/[^a-z]+/g, "-")}`}>
                  {category}
                </Link>
              </Button>
            </li>
          ))}
        </ul>
      </section>

      {/* Flash sale */}
      <section aria-labelledby="flash-sale-heading">
        <div className="mb-4 flex items-center justify-between">
          <h2 id="flash-sale-heading" className="flex items-center gap-2 text-xl font-bold">
            <Flame className="size-5 text-primary" aria-hidden />
            Flash Sale
          </h2>
          <Button asChild variant="link">
            <Link href="/flash-sale">View all</Link>
          </Button>
        </div>
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {FLASH_SALE.map((product) => (
            <li key={product.id}>
              <Link
                href={`/products/${product.id}`}
                className="group block rounded-lg border bg-card p-3 shadow-sm transition-shadow hover:shadow-md"
              >
                <div className="relative mb-3 flex aspect-square items-center justify-center rounded-md bg-muted text-xs text-muted-foreground">
                  Product image
                  <span className="absolute left-2 top-2 rounded bg-primary px-1.5 py-0.5 text-[11px] font-semibold text-primary-foreground">
                    -{discountPercent(product.priceMinor, product.compareAtPriceMinor)}%
                  </span>
                </div>
                <h3 className="line-clamp-2 min-h-10 text-sm font-medium group-hover:text-primary">
                  {product.title}
                </h3>
                <p className="mt-1 text-base font-bold text-primary">
                  {formatPriceMinor(product.priceMinor)}
                </p>
                <p className="text-xs text-muted-foreground line-through">
                  {formatPriceMinor(product.compareAtPriceMinor)}
                </p>
                <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                  <Star className="size-3.5 fill-amber-400 text-amber-400" aria-hidden />
                  {product.rating} · {product.store}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* Featured stores */}
      <section aria-labelledby="stores-heading">
        <h2 id="stores-heading" className="mb-4 text-xl font-bold">
          Featured Stores
        </h2>
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STORES.map((store) => (
            <li key={store.id}>
              <Link
                href={`/stores/${store.id}`}
                className="flex items-center gap-3 rounded-lg border bg-card p-4 shadow-sm transition-shadow hover:shadow-md"
              >
                <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-secondary text-secondary-foreground">
                  <StoreIcon className="size-6" aria-hidden />
                </span>
                <span>
                  <span className="block font-semibold">{store.name}</span>
                  <span className="flex items-center gap-1 text-xs text-muted-foreground">
                    <Star className="size-3.5 fill-amber-400 text-amber-400" aria-hidden />
                    {store.rating} · {store.products} products
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
