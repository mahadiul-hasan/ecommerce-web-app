import Link from "next/link";
import { PackageSearch } from "lucide-react";

import { ServiceUnavailable } from "@/components/service-unavailable";
import { errorMessage, isUnavailableError } from "@/lib/graphql";
import { Button } from "@/components/ui/button";
import { resolveProduct } from "@/lib/api";

import { ProductDetailClient } from "./product-detail-client";

// Product detail at /products/[slug]. The gateway schema has no
// productBySlug query (product(id) only), so resolveProduct tries the
// segment as an id, then exact-slug search/scan fallbacks. Gateway down
// renders the degraded state; a genuinely missing product renders a
// not-found state (not a crash, not fake data).
export const dynamic = "force-dynamic";

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  let product;
  try {
    product = await resolveProduct(decodeURIComponent(slug));
  } catch (error) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-6">
        <ServiceUnavailable unavailable={isUnavailableError(error)} message={errorMessage(error)} />
      </div>
    );
  }

  if (!product) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-6">
        <div className="flex flex-col items-center gap-3 rounded-lg border bg-card px-4 py-14 text-center shadow-sm">
          <PackageSearch className="size-12 text-muted-foreground" aria-hidden />
          <h1 className="text-lg font-semibold">Product not found</h1>
          <p className="max-w-sm text-sm text-muted-foreground">
            This product may have been removed or the link is incorrect.
          </p>
          <Button asChild>
            <Link href="/products">Browse products</Link>
          </Button>
        </div>
      </div>
    );
  }

  return <ProductDetailClient product={product} />;
}
