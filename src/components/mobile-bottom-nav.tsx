"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Grid2x2, Home, Package, ShoppingCart, User } from "lucide-react";

import { cn } from "@/lib/utils";
import { useCartCount } from "@/lib/use-cart-count";

// Mobile bottom navigation: visible only below the md breakpoint.
// Each item is a 56px-tall tap target (above the 44px minimum).
// Cart/Orders point at the Phase 2 pages; the active route is highlighted.
// Cart badge is live: guest cart locally, account cart via myCart.
const ITEMS = [
  { href: "/", label: "Home", icon: Home },
  { href: "/products", label: "Category", icon: Grid2x2 },
  { href: "/cart", label: "Cart", icon: ShoppingCart },
  { href: "/orders", label: "Orders", icon: Package },
  { href: "/account", label: "Account", icon: User },
] as const;

function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  // Checkout belongs to the cart flow; order detail belongs to Orders.
  if (href === "/cart") return pathname.startsWith("/cart") || pathname.startsWith("/checkout");
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function MobileBottomNav() {
  const pathname = usePathname() ?? "/";
  const cartCount = useCartCount();
  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-0 bottom-0 z-50 border-t bg-background/95 backdrop-blur md:hidden"
    >
      <ul className="grid grid-cols-5">
        {ITEMS.map(({ href, label, icon: Icon }) => {
          const active = isActive(pathname, href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-14 flex-col items-center justify-center gap-0.5 px-1 py-2 text-[11px] font-medium transition-colors",
                  active ? "text-primary" : "text-muted-foreground hover:text-primary",
                )}
              >
                <span className="relative">
                  <Icon className="size-5" aria-hidden />
                  {href === "/cart" && cartCount > 0 ? (
                    <span className="absolute -right-3 -top-2 flex min-h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[11px] font-bold text-primary-foreground">
                      {cartCount > 99 ? "99+" : cartCount}
                    </span>
                  ) : null}
                </span>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
