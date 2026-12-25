"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LayoutDashboard, LogOut, MapPin, Package, Pencil, Plus, ShoppingCart, User } from "lucide-react";

import { ConfirmDialog } from "@/components/confirm-dialog";
import { PaginationControls } from "@/components/commerce/pagination-controls";
import { ServiceUnavailable, SignInRequired } from "@/components/service-unavailable";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { fetchMe, fetchMyAddresses, type Address, type Me } from "@/lib/api";
import { isAuthError } from "@/lib/graphql";
import { useAuth } from "@/lib/use-auth";

// Account page: profile (me), saved addresses (myAddresses, 10 per page),
// quick links and logout. Address deletion/editing is not offered because
// the gateway schema has no deleteAddress/updateAddress mutation yet.
const PAGE_SIZE = 10;

function AccountSkeleton() {
  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6" aria-busy="true" aria-label="Loading account">
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-32 w-full" />
      <Skeleton className="h-48 w-full" />
    </div>
  );
}

export default function AccountPage() {
  const router = useRouter();
  const { ready, isSignedIn, signOut } = useAuth();
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [me, setMe] = useState<Me | null>(null);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [page, setPage] = useState(1);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [logoutPending, setLogoutPending] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [meData, addressData] = await Promise.all([fetchMe(), fetchMyAddresses()]);
      setMe(meData);
      setAddresses(addressData);
    } catch (error) {
      setLoadError(error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!ready) return;
    if (!isSignedIn) {
      setLoading(false);
      return;
    }
    void load();
  }, [ready, isSignedIn, load]);

  function handleLogout() {
    setLogoutPending(true);
    setTimeout(() => {
      signOut();
      setLogoutPending(false);
      setConfirmLogout(false);
      router.push("/");
      router.refresh();
    }, 300);
  }

  if (!ready || loading) return <AccountSkeleton />;

  if (!isSignedIn) {
    return (
      <div className="mx-auto max-w-5xl space-y-6 px-4 py-6">
        <h1 className="text-2xl font-bold">My Account</h1>
        <SignInRequired
          next="/account"
          message="Sign in to manage your profile, addresses and orders."
        />
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="mx-auto max-w-5xl space-y-6 px-4 py-6">
        <h1 className="text-2xl font-bold">My Account</h1>
        {isAuthError(loadError) ? (
          <SignInRequired next="/account" message="Your session has expired. Please sign in again." />
        ) : (
          <ServiceUnavailable error={loadError} onRetry={load} />
        )}
      </div>
    );
  }

  const totalPages = Math.max(1, Math.ceil(addresses.length / PAGE_SIZE));
  const pageAddresses = addresses.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6">
      <h1 className="text-2xl font-bold">My Account</h1>

      <section aria-labelledby="profile-heading" className="rounded-lg border bg-card p-4 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-secondary text-secondary-foreground">
              <User className="size-7" aria-hidden />
            </span>
            <div>
              <h2 id="profile-heading" className="text-lg font-semibold">
                {me?.displayName ?? "Account"}
              </h2>
              <p className="text-sm capitalize text-muted-foreground">
                {me?.role?.replace(/_/g, " ") ?? "customer"}
                {me?.phone ? ` · ${me.phone}` : ""}
              </p>
            </div>
          </div>
          <Button asChild variant="outline">
            <Link href="/account/edit">
              <Pencil aria-hidden /> Edit profile
            </Link>
          </Button>
        </div>
        <div className="mt-5 flex flex-wrap gap-2">
          <Button asChild variant="outline">
            <Link href="/orders">
              <Package aria-hidden /> My orders
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/cart">
              <ShoppingCart aria-hidden /> My cart
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/dashboard">
              <LayoutDashboard aria-hidden /> Seller dashboard
            </Link>
          </Button>
          <Button
            variant="ghost"
            className="text-destructive hover:bg-red-50 hover:text-destructive"
            onClick={() => setConfirmLogout(true)}
          >
            <LogOut aria-hidden /> Log out
          </Button>
        </div>
      </section>

      <section aria-labelledby="addresses-heading" className="rounded-lg border bg-card p-4 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="addresses-heading" className="flex items-center gap-2 font-semibold">
            <MapPin className="size-5 text-secondary" aria-hidden /> Saved Addresses
          </h2>
          <Button asChild variant="outline" size="sm">
            <Link href="/checkout/address/new?returnTo=%2Faccount">
              <Plus aria-hidden /> Add new address
            </Link>
          </Button>
        </div>
        {addresses.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">
            No saved addresses yet. Add one for faster checkout.
          </p>
        ) : (
          <>
            <ul className="mt-4 space-y-3">
              {pageAddresses.map((address) => (
                <li key={address.id} className="rounded-md border p-3">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                    {address.recipientName}
                    <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] font-medium text-secondary-foreground">
                      {address.label}
                    </span>
                    {address.isDefault ? (
                      <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-medium text-emerald-800">
                        Default
                      </span>
                    ) : null}
                    <span className="font-normal text-muted-foreground">{address.phone}</span>
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {address.line1}
                    {address.line2 ? `, ${address.line2}` : ""}, {address.city},{" "}
                    {address.district}
                    {address.postalCode ? ` - ${address.postalCode}` : ""}
                  </p>
                </li>
              ))}
            </ul>
            <div className="mt-4">
              <PaginationControls page={page} totalPages={totalPages} onPageChange={setPage} />
            </div>
          </>
        )}
      </section>

      <ConfirmDialog
        open={confirmLogout}
        title="Log out?"
        description="You will be signed out on this device. Your cart and orders stay saved on your account."
        confirmLabel="Log out"
        pending={logoutPending}
        onConfirm={handleLogout}
        onCancel={() => setConfirmLogout(false)}
      />
    </div>
  );
}
