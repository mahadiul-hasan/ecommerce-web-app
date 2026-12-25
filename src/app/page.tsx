import Link from "next/link";
import { Flame, PackageSearch, Star, Store as StoreIcon } from "lucide-react";

import { ProductCard } from "@/components/product-card";
import { ServiceUnavailable } from "@/components/service-unavailable";
import { errorMessage, isUnavailableError } from "@/lib/graphql";
import { Button } from "@/components/ui/button";
import { fetchHomeData } from "@/lib/api";

// Homepage (Design 1: clean light, orange + dark blue), wired to the
// gateway: categories + products + stores in one public query. Server
// rendered; when the gateway is unreachable the page shows a clear
// "service unavailable, retry" state - placeholder data is never shown
// as if it were real.
export const dynamic = "force-dynamic";

export default async function HomePage() {
  let data;
  try {
    data = await fetchHomeData();
  } catch (error) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-6">
        <ServiceUnavailable unavailable={isUnavailableError(error)} message={errorMessage(error)} />
      </div>
    );
  }

  const { categories, products, stores } = data;
  const discounted = products.filter(
    (product) =>
      product.compareAtPriceMinor !== null &&
      product.compareAtPriceMinor > product.priceMinor,
  );
  const featured = discounted.length > 0 ? discounted : products;

  return (
    <div className="mx-auto max-w-7xl space-y-10 px-4 py-6">
      {/* Category row */}
      {categories.length > 0 ? (
        <section aria-label="Categories">
          <ul className="flex gap-2 overflow-x-auto pb-1">
            {categories.map((category) => (
              <li key={category.id} className="shrink-0">
                <Button asChild variant="outline" className="rounded-full">
                  <Link href={`/products?categoryId=${encodeURIComponent(category.id)}`}>
                    {category.name}
                  </Link>
                </Button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* Products (discounted first when the server reports compare-at prices) */}
      <section aria-labelledby="products-heading">
        <div className="mb-4 flex items-center justify-between">
          <h2 id="products-heading" className="flex items-center gap-2 text-xl font-bold">
            <Flame className="size-5 text-primary" aria-hidden />
            {discounted.length > 0 ? "Deals for you" : "Latest products"}
          </h2>
          <Button asChild variant="link">
            <Link href="/products">View all</Link>
          </Button>
        </div>
        {featured.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-lg border bg-card px-4 py-14 text-center shadow-sm">
            <PackageSearch className="size-12 text-muted-foreground" aria-hidden />
            <h3 className="text-lg font-semibold">No products yet</h3>
            <p className="max-w-sm text-sm text-muted-foreground">
              Stores have not listed any products yet. Please check back soon.
            </p>
          </div>
        ) : (
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {featured.map((product) => (
              <li key={product.id}>
                <ProductCard product={product} />
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Featured stores */}
      {stores.length > 0 ? (
        <section aria-labelledby="stores-heading">
          <h2 id="stores-heading" className="mb-4 text-xl font-bold">
            Featured Stores
          </h2>
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {stores.map((store) => (
              <li key={store.id}>
                <Link
                  href={`/products?storeId=${encodeURIComponent(store.id)}`}
                  className="flex items-center gap-3 rounded-lg border bg-card p-4 shadow-sm transition-shadow hover:shadow-md"
                >
                  <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-secondary text-secondary-foreground">
                    <StoreIcon className="size-6" aria-hidden />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">{store.name}</span>
                    <span className="flex items-center gap-1 text-xs text-muted-foreground">
                      {store.rating !== null ? (
                        <>
                          <Star className="size-3.5 fill-amber-400 text-amber-400" aria-hidden />
                          {store.rating} ·{" "}
                        </>
                      ) : null}
                      {store.status}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
