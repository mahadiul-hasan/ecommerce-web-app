"use client";

import Link from "next/link";
import { Search, ShoppingCart, Store } from "lucide-react";

import { AccountMenu } from "@/components/account-menu";
import { Button } from "@/components/ui/button";
import { useCartCount } from "@/lib/use-cart-count";

// Storefront header (Design 1): dark blue bar, prominent search, orange CTA.
// On mobile the search stays; account/cart move to the bottom navigation.
// Search submits to /products?q=... (gateway searchProducts). Cart shows a
// live badge count (guest cart locally, account cart from myCart).
export function SiteHeader() {
  const cartCount = useCartCount();
  return (
    <header className="sticky top-0 z-40 bg-secondary text-secondary-foreground shadow">
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3 sm:gap-6">
        <Link href="/" className="shrink-0 text-xl font-bold tracking-tight">
          Market<span className="text-primary">place</span>
        </Link>

        <form
          action="/products"
          role="search"
          className="flex min-w-0 flex-1 items-center overflow-hidden rounded-md bg-background"
        >
          <input
            type="search"
            name="q"
            placeholder="Search products, brands and stores"
            aria-label="Search products"
            className="min-h-11 min-w-0 flex-1 px-3 text-sm text-foreground outline-none"
          />
          <Button type="submit" className="rounded-none" aria-label="Search">
            <Search aria-hidden />
            <span className="hidden sm:inline">Search</span>
          </Button>
        </form>

        <nav className="hidden shrink-0 items-center gap-1 md:flex" aria-label="Account">
          <Button asChild variant="ghost" className="text-secondary-foreground hover:bg-white/10 hover:text-white">
            <Link href="/dashboard">
              <Store aria-hidden /> Sell
            </Link>
          </Button>
          <Button asChild variant="ghost" size="icon" className="relative text-secondary-foreground hover:bg-white/10 hover:text-white">
            <Link href="/cart" aria-label={cartCount > 0 ? `Cart, ${cartCount} items` : "Cart"}>
              <ShoppingCart aria-hidden />
              {cartCount > 0 ? (
                <span className="absolute right-0 top-0 flex min-h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[11px] font-bold text-primary-foreground">
                  {cartCount > 99 ? "99+" : cartCount}
                </span>
              ) : null}
            </Link>
          </Button>
          <AccountMenu />
        </nav>
      </div>
    </header>
  );
}
