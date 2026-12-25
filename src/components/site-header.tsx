import Link from "next/link";
import { Heart, Search, ShoppingCart, Store, User } from "lucide-react";

import { Button } from "@/components/ui/button";

// Storefront header (Design 1): dark blue bar, prominent search, orange CTA.
// On mobile the search stays; account/cart move to the bottom navigation.
export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 bg-secondary text-secondary-foreground shadow">
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3 sm:gap-6">
        <Link href="/" className="shrink-0 text-xl font-bold tracking-tight">
          Market<span className="text-primary">place</span>
        </Link>

        <form
          action="/search"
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
            <Link href="/sell">
              <Store aria-hidden /> Sell
            </Link>
          </Button>
          <Button asChild variant="ghost" size="icon" className="text-secondary-foreground hover:bg-white/10 hover:text-white">
            <Link href="/wishlist" aria-label="Wishlist">
              <Heart aria-hidden />
            </Link>
          </Button>
          <Button asChild variant="ghost" size="icon" className="text-secondary-foreground hover:bg-white/10 hover:text-white">
            <Link href="/cart" aria-label="Cart">
              <ShoppingCart aria-hidden />
            </Link>
          </Button>
          <Button asChild variant="ghost" className="text-secondary-foreground hover:bg-white/10 hover:text-white">
            <Link href="/account">
              <User aria-hidden /> Account
            </Link>
          </Button>
        </nav>
      </div>
    </header>
  );
}
