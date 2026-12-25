import Link from "next/link";
import { Grid2x2, Home, Package, ShoppingCart, User } from "lucide-react";

// Mobile bottom navigation: visible only below the md breakpoint.
// Each item is a 56px-tall tap target (above the 44px minimum).
// TODO(phase-2): active-route highlighting + live cart badge count.
const ITEMS = [
  { href: "/", label: "Home", icon: Home },
  { href: "/categories", label: "Category", icon: Grid2x2 },
  { href: "/cart", label: "Cart", icon: ShoppingCart },
  { href: "/orders", label: "Orders", icon: Package },
  { href: "/account", label: "Account", icon: User },
] as const;

export function MobileBottomNav() {
  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-0 bottom-0 z-50 border-t bg-background/95 backdrop-blur md:hidden"
    >
      <ul className="grid grid-cols-5">
        {ITEMS.map(({ href, label, icon: Icon }) => (
          <li key={href}>
            <Link
              href={href}
              className="flex min-h-14 flex-col items-center justify-center gap-0.5 px-1 py-2 text-[11px] font-medium text-muted-foreground transition-colors hover:text-primary"
            >
              <Icon className="size-5" aria-hidden />
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
