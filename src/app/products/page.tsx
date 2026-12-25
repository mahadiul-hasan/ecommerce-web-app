import Link from "next/link";
import { PackageSearch } from "lucide-react";

import { ProductCard } from "@/components/product-card";
import { ServiceUnavailable } from "@/components/service-unavailable";
import { errorMessage, isUnavailableError } from "@/lib/graphql";
import { Button } from "@/components/ui/button";
import { fetchCategories, fetchProducts, fetchStore } from "@/lib/api";
import { cn } from "@/lib/utils";

// Product listing: browse (products), category/store filters, and search
// (searchProducts). Lists paginate at 10 per page (UI rule); the gateway
// returns no total count, so one extra row detects a next page.
export const dynamic = "force-dynamic";

const PAGE_SIZE = 10;

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; categoryId?: string; storeId?: string; page?: string }>;
}) {
  const params = await searchParams;
  const query = params.q?.trim() ?? "";
  const categoryId = params.categoryId || undefined;
  const storeId = params.storeId || undefined;
  const page = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1);

  let categories;
  let products;
  let store = null;
  try {
    [categories, products, store] = await Promise.all([
      fetchCategories(),
      fetchProducts({
        query: query || undefined,
        categoryId,
        storeId,
        first: PAGE_SIZE + 1,
        offset: (page - 1) * PAGE_SIZE,
      }),
      storeId ? fetchStore(storeId) : Promise.resolve(null),
    ]);
  } catch (error) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-6">
        <ServiceUnavailable unavailable={isUnavailableError(error)} message={errorMessage(error)} />
      </div>
    );
  }

  const hasNext = products.length > PAGE_SIZE;
  const pageProducts = products.slice(0, PAGE_SIZE);
  const activeCategory = categories.find((category) => category.id === categoryId);
  const heading = query
    ? `Results for "${query}"`
    : store
      ? store.name
      : activeCategory
        ? activeCategory.name
        : "All products";

  const pageHref = (nextPage: number) => {
    const search = new URLSearchParams();
    if (query) search.set("q", query);
    if (categoryId) search.set("categoryId", categoryId);
    if (storeId) search.set("storeId", storeId);
    if (nextPage > 1) search.set("page", String(nextPage));
    const suffix = search.toString();
    return suffix ? `/products?${suffix}` : "/products";
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6">
      <div>
        <h1 className="text-2xl font-bold">{heading}</h1>
        {store?.description ? (
          <p className="mt-1 text-sm text-muted-foreground">{store.description}</p>
        ) : null}
      </div>

      {/* Category filter chips */}
      {categories.length > 0 ? (
        <nav aria-label="Categories">
          <ul className="flex gap-2 overflow-x-auto pb-1">
            <li className="shrink-0">
              <Button
                asChild
                variant={!categoryId && !query && !storeId ? "default" : "outline"}
                className="rounded-full"
              >
                <Link href="/products">All</Link>
              </Button>
            </li>
            {categories.map((category) => (
              <li key={category.id} className="shrink-0">
                <Button
                  asChild
                  variant={category.id === categoryId ? "default" : "outline"}
                  className="rounded-full"
                >
                  <Link href={`/products?categoryId=${encodeURIComponent(category.id)}`}>
                    {category.name}
                  </Link>
                </Button>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}

      {pageProducts.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-lg border bg-card px-4 py-14 text-center shadow-sm">
          <PackageSearch className="size-12 text-muted-foreground" aria-hidden />
          <h2 className="text-lg font-semibold">No products found</h2>
          <p className="max-w-sm text-sm text-muted-foreground">
            {query
              ? `Nothing matched "${query}". Try a different search.`
              : "There are no products in this selection yet."}
          </p>
          <Button asChild variant="outline">
            <Link href="/products">Browse all products</Link>
          </Button>
        </div>
      ) : (
        <>
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {pageProducts.map((product) => (
              <li key={product.id}>
                <ProductCard product={product} />
              </li>
            ))}
          </ul>
          <div className="space-y-2">
            {/* Link-based pagination (server component); the top nav
                progress bar + route skeleton give loading feedback. */}
            <nav aria-label="Pagination" className="flex items-center justify-center gap-2">
              <Button asChild variant="outline" size="sm" className={cn(page <= 1 && "pointer-events-none opacity-50")}>
                <Link href={pageHref(page - 1)} aria-disabled={page <= 1}>
                  Prev
                </Link>
              </Button>
              <span className="px-2 text-sm text-muted-foreground">Page {page}</span>
              <Button asChild variant="outline" size="sm" className={cn(!hasNext && "pointer-events-none opacity-50")}>
                <Link href={pageHref(page + 1)} aria-disabled={!hasNext}>
                  Next
                </Link>
              </Button>
            </nav>
            <p className="text-center text-xs text-muted-foreground">
              Showing {pageProducts.length} products · 10 per page
            </p>
          </div>
        </>
      )}
    </div>
  );
}
