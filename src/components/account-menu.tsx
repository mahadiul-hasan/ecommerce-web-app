"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronDown, LayoutDashboard, LogOut, Package, ShoppingCart, User } from "lucide-react";

import { ConfirmDialog } from "@/components/confirm-dialog";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/use-auth";

// Header account menu: sign-in/register for guests; account links + logout
// (with confirmation) for signed-in users. Logout is local-only because
// logout revokes the refresh token via the gateway.
export function AccountMenu() {
  const { ready, user, isSignedIn, signOut } = useAuth();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [logoutPending, setLogoutPending] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onClick = (event: MouseEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("click", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("click", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function handleLogout() {
    setLogoutPending(true);
    // Local token clear; brief pending state so the click visibly registers.
    setTimeout(() => {
      signOut();
      setLogoutPending(false);
      setConfirmLogout(false);
      setOpen(false);
      router.push("/");
      router.refresh();
    }, 300);
  }

  if (!ready) {
    return (
      <Button variant="ghost" disabled className="text-secondary-foreground">
        <User aria-hidden /> Account
      </Button>
    );
  }

  if (!isSignedIn || !user) {
    return (
      <>
        <Button
          asChild
          variant="ghost"
          className="text-secondary-foreground hover:bg-white/10 hover:text-white"
        >
          <Link href="/login">
            <User aria-hidden /> Sign in
          </Link>
        </Button>
        <Button asChild variant="ghost" className="hidden text-secondary-foreground hover:bg-white/10 hover:text-white lg:inline-flex">
          <Link href="/register">Register</Link>
        </Button>
      </>
    );
  }

  const firstName = user.displayName.split(" ")[0] || "Account";
  return (
    <div ref={menuRef} className="relative">
      <Button
        variant="ghost"
        className="text-secondary-foreground hover:bg-white/10 hover:text-white"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
      >
        <User aria-hidden />
        <span className="max-w-28 truncate">{firstName}</span>
        <ChevronDown aria-hidden />
      </Button>
      {open ? (
        <div
          role="menu"
          className="absolute right-0 top-full z-50 mt-1 w-56 overflow-hidden rounded-lg border bg-card py-1 text-card-foreground shadow-lg"
        >
          <p className="truncate border-b px-4 py-2 text-sm font-semibold">{user.displayName}</p>
          {[
            { href: "/account", label: "My account", icon: User },
            { href: "/orders", label: "My orders", icon: Package },
            { href: "/cart", label: "My cart", icon: ShoppingCart },
            { href: "/dashboard", label: "Seller dashboard", icon: LayoutDashboard },
          ].map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              role="menuitem"
              onClick={() => setOpen(false)}
              className="flex min-h-11 items-center gap-2 px-4 text-sm hover:bg-muted"
            >
              <Icon className="size-4" aria-hidden /> {label}
            </Link>
          ))}
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              setConfirmLogout(true);
            }}
            className="flex min-h-11 w-full cursor-pointer items-center gap-2 border-t px-4 text-left text-sm text-destructive hover:bg-red-50"
          >
            <LogOut className="size-4" aria-hidden /> Log out
          </button>
        </div>
      ) : null}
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
