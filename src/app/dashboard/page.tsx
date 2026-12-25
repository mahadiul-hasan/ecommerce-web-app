"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  LayoutDashboard,
  Package,
  ShoppingBag,
  Store as StoreIcon,
  TrendingUp,
  User,
} from "lucide-react";

import { OrderStatusBadge } from "@/components/commerce/order-status-badge";
import { PaginationControls } from "@/components/commerce/pagination-controls";
import { ServiceUnavailable, SignInRequired } from "@/components/service-unavailable";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  fetchMyStores,
  fetchStoreOrders,
  formatOrderDate,
  type Order,
  type StoreSummary,
} from "@/lib/api";
import { GraphQLRequestError, isAuthError } from "@/lib/graphql";
import { useAuth } from "@/lib/use-auth";
import { cn, formatPriceMinor } from "@/lib/utils";

// Seller dashboard (Design 2: light, teal accent, left sidebar), wired to
// myStores + storeOrders. Every number shown is derived from the orders
// actually fetched and labelled as such - no placeholder stats. Orders
// paginate at 10 per page (UI rule).
const PAGE_SIZE = 10;

const NAV = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard, active: true },
  { href: "/orders", label: "My Orders", icon: ShoppingBag, active: false },
  { href: "/cart", label: "Cart", icon: Package, active: false },
  { href: "/account", label: "Account", icon: User, active: false },
  { href: "/products", label: "Storefront", icon: StoreIcon, active: false },
];

function DashboardSkeleton() {
  return (
    <div className="dashboard-theme mx-auto max-w-7xl space-y-6 px-4 py-6" aria-busy="true" aria-label="Loading dashboard">
      <Skeleton className="h-8 w-64" />
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-28 w-full" />
        ))}
      </div>
      <Skeleton className="h-64 w-full" />
    </div>
  );
}

export default function DashboardPage() {
  const { ready, isSignedIn } = useAuth();
  const [loading, setLoading] = useState(true);
  const [ordersPending, setOrdersPending] = useState(false);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [stores, setStores] = useState<StoreSummary[]>([]);
  const [selectedStoreId, setSelectedStoreId] = useState("");
  const [orders, setOrders] = useState<Order[]>([]);
  const [hasNext, setHasNext] = useState(false);
  const [page, setPage] = useState(1);

  const loadOrders = useCallback(async (storeId: string, nextPage: number) => {
    setOrdersPending(true);
    try {
      const data = await fetchStoreOrders(storeId, PAGE_SIZE + 1, (nextPage - 1) * PAGE_SIZE);
      setHasNext(data.length > PAGE_SIZE);
      setOrders(data.slice(0, PAGE_SIZE));
      setPage(nextPage);
    } catch (error) {
      setLoadError(error);
    } finally {
      setOrdersPending(false);
    }
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const myStores = await fetchMyStores();
      setStores(myStores);
      const firstStore = myStores[0];
      if (firstStore) {
        setSelectedStoreId(firstStore.id);
        await loadOrders(firstStore.id, 1);
      } else {
        setOrders([]);
      }
    } catch (error) {
      setLoadError(error);
    } finally {
      setLoading(false);
    }
  }, [loadOrders]);

  useEffect(() => {
    if (!ready) return;
    if (!isSignedIn) {
      setLoading(false);
      return;
    }
    void load();
  }, [ready, isSignedIn, load]);

  async function selectStore(storeId: string) {
    if (storeId === selectedStoreId || ordersPending) return;
    setSelectedStoreId(storeId);
    setLoadError(null);
    await loadOrders(storeId, 1);
  }

  if (!ready || loading) return <DashboardSkeleton />;

  const selectedStore = stores.find((store) => store.id === selectedStoreId);
  const recentTotalMinor = orders.reduce((sum, order) => sum + order.totalMinor, 0);
  const pendingCount = orders.filter(
    (order) => order.status === "pending" || order.status === "confirmed",
  ).length;
  const currency = orders[0]?.currency ?? "BDT";

  const stats = [
    {
      label: "Recent orders value",
      value: formatPriceMinor(recentTotalMinor, currency),
      hint: `Sum of the ${orders.length} orders shown below`,
    },
    {
      label: "Orders shown",
      value: String(orders.length),
      hint: `${pendingCount} pending / confirmed on this page`,
    },
    {
      label: "Your stores",
      value: String(stores.length),
      hint: selectedStore ? `Viewing ${selectedStore.name}` : "No store yet",
    },
    {
      label: "Store rating",
      value: selectedStore?.rating !== null && selectedStore?.rating !== undefined
        ? String(selectedStore.rating)
        : "-",
      hint: selectedStore ? `Status: ${selectedStore.status}` : "No store selected",
    },
  ];

  return (
    <div className="dashboard-theme mx-auto flex max-w-7xl flex-col gap-6 px-4 py-6 lg:flex-row">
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
          {selectedStore ? (
            <Button asChild variant="outline">
              <Link href={`/products?storeId=${encodeURIComponent(selectedStore.id)}`}>
                <StoreIcon aria-hidden /> View storefront
              </Link>
            </Button>
          ) : null}
        </div>

        {!isSignedIn ? (
          <SignInRequired
            next="/dashboard"
            message="Sign in with your seller account to see your store orders."
          />
        ) : loadError ? (
          loadError instanceof GraphQLRequestError && loadError.kind === "forbidden" ? (
            // Signed in but no seller permission (myStores needs store:read,
            // which the customer role does not carry): honest empty state,
            // not a sign-in prompt.
            <div className="flex flex-col items-center gap-3 rounded-lg border bg-card px-4 py-16 text-center shadow-sm">
              <StoreIcon className="size-12 text-muted-foreground" aria-hidden />
              <h2 className="text-lg font-semibold">No seller access</h2>
              <p className="max-w-sm text-sm text-muted-foreground">
                This account does not have a store or seller permission yet, so
                there are no seller orders to show.
              </p>
              <Button asChild>
                <Link href="/products">Browse the marketplace</Link>
              </Button>
            </div>
          ) : isAuthError(loadError) ? (
            <SignInRequired
              next="/dashboard"
              message="Your session has expired, or this account has no seller access."
            />
          ) : (
            <ServiceUnavailable error={loadError} onRetry={load} />
          )
        ) : stores.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-lg border bg-card px-4 py-16 text-center shadow-sm">
            <StoreIcon className="size-12 text-muted-foreground" aria-hidden />
            <h2 className="text-lg font-semibold">No store yet</h2>
            <p className="max-w-sm text-sm text-muted-foreground">
              This account does not own a store yet, so there are no seller
              orders to show.
            </p>
            <Button asChild>
              <Link href="/products">Browse the marketplace</Link>
            </Button>
          </div>
        ) : (
          <>
            {stores.length > 1 ? (
              <div className="flex flex-wrap gap-2" role="group" aria-label="Select store">
                {stores.map((store) => (
                  <Button
                    key={store.id}
                    variant={store.id === selectedStoreId ? "default" : "outline"}
                    aria-pressed={store.id === selectedStoreId}
                    loading={ordersPending && store.id === selectedStoreId}
                    disabled={ordersPending}
                    onClick={() => void selectStore(store.id)}
                  >
                    {store.name}
                  </Button>
                ))}
              </div>
            ) : null}

            <ul className="grid grid-cols-2 gap-4 xl:grid-cols-4">
              {stats.map((stat) => (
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

            <div className="overflow-x-auto rounded-lg border bg-card shadow-sm">
              <h2 className="border-b px-4 py-3 font-semibold">
                Store Orders{selectedStore ? ` - ${selectedStore.name}` : ""}
              </h2>
              {ordersPending ? (
                <div className="space-y-3 p-4" aria-busy="true" aria-label="Loading store orders">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <Skeleton key={i} className="h-10 w-full" />
                  ))}
                </div>
              ) : orders.length === 0 ? (
                <p className="px-4 py-10 text-center text-sm text-muted-foreground">
                  No orders for this store yet.
                </p>
              ) : (
                <table className="w-full min-w-[560px] text-left text-sm">
                  <thead className="bg-muted/60 text-muted-foreground">
                    <tr>
                      <th scope="col" className="px-4 py-2 font-medium">Order</th>
                      <th scope="col" className="px-4 py-2 font-medium">Placed</th>
                      <th scope="col" className="px-4 py-2 font-medium">Items</th>
                      <th scope="col" className="px-4 py-2 font-medium">Total</th>
                      <th scope="col" className="px-4 py-2 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {orders.map((order) => (
                      <tr key={order.id} className="border-t">
                        <td className="px-4 py-3 font-medium">
                          <Link
                            href={`/orders/${encodeURIComponent(order.id)}`}
                            className="hover:text-primary"
                          >
                            {order.id}
                          </Link>
                        </td>
                        <td className="px-4 py-3">{formatOrderDate(order.createdAt)}</td>
                        <td className="px-4 py-3">
                          {order.items.reduce((sum, item) => sum + item.quantity, 0)}
                        </td>
                        <td className="px-4 py-3">
                          {formatPriceMinor(order.totalMinor, order.currency)}
                        </td>
                        <td className="px-4 py-3">
                          <OrderStatusBadge status={order.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
            <PaginationControls
              page={page}
              hasNext={hasNext}
              pending={ordersPending}
              onPageChange={(nextPage) => {
                if (selectedStoreId) void loadOrders(selectedStoreId, nextPage);
              }}
            />
          </>
        )}
      </section>
    </div>
  );
}
