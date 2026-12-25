import Link from "next/link";
import {
  Boxes,
  LayoutDashboard,
  Package,
  Settings,
  ShoppingBag,
  Store as StoreIcon,
  TrendingUp,
  Wallet,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn, formatPriceMinor } from "@/lib/utils";

// Seller dashboard skeleton (Design 2: light, teal accent, left sidebar).
// Placeholder data only; real stats/orders arrive via GraphQL (Phase 2
// order-service). The sidebar collapses to a top bar on mobile.

const NAV = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard, active: true },
  { href: "/dashboard/products", label: "Products", icon: Boxes, active: false },
  { href: "/dashboard/orders", label: "Orders", icon: ShoppingBag, active: false },
  { href: "/dashboard/payouts", label: "Payouts", icon: Wallet, active: false },
  { href: "/dashboard/store", label: "Store Settings", icon: StoreIcon, active: false },
  { href: "/dashboard/settings", label: "Settings", icon: Settings, active: false },
];

const STATS = [
  { label: "Today's Sales", value: formatPriceMinor(4520000), hint: "+12% vs yesterday" },
  { label: "Orders Today", value: "38", hint: "6 pending shipment" },
  { label: "Active Products", value: "124", hint: "3 low on stock" },
  { label: "Store Rating", value: "4.8", hint: "Last 30 days" },
];

const ORDERS = [
  { id: "ORD-1042", customer: "A. Rahman", items: 3, totalMinor: 349700, status: "Pending" },
  { id: "ORD-1041", customer: "S. Khatun", items: 1, totalMinor: 129900, status: "Shipped" },
  { id: "ORD-1040", customer: "M. Hasan", items: 2, totalMinor: 215000, status: "Delivered" },
  { id: "ORD-1039", customer: "F. Ahmed", items: 5, totalMinor: 512500, status: "Delivered" },
];

const STATUS_STYLES: Record<string, string> = {
  Pending: "bg-amber-100 text-amber-800",
  Shipped: "bg-sky-100 text-sky-800",
  Delivered: "bg-emerald-100 text-emerald-800",
};

export default function DashboardPage() {
  return (
    <div className="dashboard-theme mx-auto flex max-w-7xl flex-col gap-6 px-4 py-6 lg:flex-row">
      {/* Sidebar (Design 2) */}
      <aside className="shrink-0 lg:w-60">
        <nav
          aria-label="Dashboard"
          className="flex gap-1 overflow-x-auto rounded-lg border bg-sidebar p-2 lg:flex-col lg:overflow-visible"
        >
          {NAV.map(({ href, label, icon: Icon, active }) => (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-h-11 shrink-0 items-center gap-2 rounded-md px-3 text-sm font-medium transition-colors",
                active
                  ? "bg-primary text-primary-foreground"
                  : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
              )}
            >
              <Icon className="size-4" aria-hidden />
              {label}
            </Link>
          ))}
        </nav>
      </aside>

      <section className="min-w-0 flex-1 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold">Seller Dashboard</h1>
          <Button>
            <Package aria-hidden /> Add Product
          </Button>
        </div>

        {/* Stat cards */}
        <ul className="grid grid-cols-2 gap-4 xl:grid-cols-4">
          {STATS.map((stat) => (
            <li key={stat.label} className="rounded-lg border bg-card p-4 shadow-sm">
              <p className="text-sm text-muted-foreground">{stat.label}</p>
              <p className="mt-1 text-2xl font-bold">{stat.value}</p>
              <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                <TrendingUp className="size-3.5 text-primary" aria-hidden />
                {stat.hint}
              </p>
            </li>
          ))}
        </ul>

        {/* Recent orders */}
        <div className="overflow-x-auto rounded-lg border bg-card shadow-sm">
          <h2 className="border-b px-4 py-3 font-semibold">Recent Orders</h2>
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead className="bg-muted/60 text-muted-foreground">
              <tr>
                <th scope="col" className="px-4 py-2 font-medium">Order</th>
                <th scope="col" className="px-4 py-2 font-medium">Customer</th>
                <th scope="col" className="px-4 py-2 font-medium">Items</th>
                <th scope="col" className="px-4 py-2 font-medium">Total</th>
                <th scope="col" className="px-4 py-2 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {ORDERS.map((order) => (
                <tr key={order.id} className="border-t">
                  <td className="px-4 py-3 font-medium">{order.id}</td>
                  <td className="px-4 py-3">{order.customer}</td>
                  <td className="px-4 py-3">{order.items}</td>
                  <td className="px-4 py-3">{formatPriceMinor(order.totalMinor)}</td>
                  <td className="px-4 py-3">
                    <span
                      className={cn(
                        "inline-flex min-h-6 items-center rounded-full px-2 text-xs font-medium",
                        STATUS_STYLES[order.status],
                      )}
                    >
                      {order.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
