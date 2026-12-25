"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";

import { PasswordInput } from "@/components/password-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { login, mergeGuestCart, register } from "@/lib/api";
import { readGuestCart } from "@/lib/guest-cart";
import { errorMessage } from "@/lib/graphql";
import { safeNextPath } from "@/lib/use-auth";

// Shared sign-in / register form (own pages /login and /register, UI rule).
// On success tokens are stored, any guest cart is merged into the account
// cart (mergeGuestCart), then the user continues to ?next= (internal only).
// If the merge fails the guest items are kept and the cart page offers a
// retry - sign-in itself still succeeds.
export function AuthForm({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = safeNextPath(searchParams.get("next"), "/account");

  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const isRegister = mode === "register";

  function validate(): boolean {
    const nextErrors: Record<string, string> = {};
    if (isRegister && !displayName.trim()) nextErrors.displayName = "Full name is required.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      nextErrors.email = "Enter a valid email address.";
    }
    if (password.length < 8) {
      nextErrors.password = "Password must be at least 8 characters.";
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (pending || !validate()) return;
    setPending(true);
    setFormError(null);
    try {
      if (isRegister) {
        await register(email.trim(), password, displayName.trim());
      } else {
        await login(email.trim(), password);
      }
      let destination = next;
      if (readGuestCart().items.length > 0) {
        try {
          await mergeGuestCart();
        } catch {
          // Keep guest items; cart page shows a merge-retry banner.
          destination = "/cart?merge=failed";
        }
      }
      router.push(destination);
      router.refresh();
    } catch (error) {
      setFormError(errorMessage(error));
      setPending(false);
    }
  }

  const fieldError = (field: string) =>
    errors[field] ? (
      <p role="alert" className="text-xs text-destructive">
        {errors[field]}
      </p>
    ) : null;

  return (
    <div className="mx-auto max-w-md px-4 py-10">
      <div className="rounded-lg border bg-card p-4 shadow-sm sm:p-6">
        <h1 className="text-2xl font-bold">{isRegister ? "Create account" : "Sign in"}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {isRegister
            ? "Create an account to check out, track orders and save addresses."
            : "Welcome back. Sign in to check out and track your orders."}
        </p>

        <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-5">
          {isRegister ? (
            <div className="space-y-2">
              <Label htmlFor="displayName">Full name</Label>
              <Input
                id="displayName"
                autoComplete="name"
                placeholder="Your full name"
                value={displayName}
                disabled={pending}
                aria-invalid={Boolean(errors.displayName)}
                onChange={(event) => setDisplayName(event.target.value)}
              />
              {fieldError("displayName")}
            </div>
          ) : null}

          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              inputMode="email"
              placeholder="you@example.com"
              value={email}
              disabled={pending}
              aria-invalid={Boolean(errors.email)}
              onChange={(event) => setEmail(event.target.value)}
            />
            {fieldError("email")}
          </div>

          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <PasswordInput
              id="password"
              value={password}
              onChange={setPassword}
              autoComplete={isRegister ? "new-password" : "current-password"}
              disabled={pending}
              invalid={Boolean(errors.password)}
              placeholder={isRegister ? "At least 8 characters" : "Your password"}
            />
            {fieldError("password")}
          </div>

          {formError ? (
            <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-destructive">
              {formError}
            </p>
          ) : null}

          <Button type="submit" size="lg" className="w-full" loading={pending}>
            {pending
              ? isRegister
                ? "Creating account…"
                : "Signing in…"
              : isRegister
                ? "Create account"
                : "Sign in"}
          </Button>
        </form>

        <p className="mt-5 text-center text-sm text-muted-foreground">
          {isRegister ? (
            <>
              Already have an account?{" "}
              <Link
                href={`/login?next=${encodeURIComponent(next)}`}
                className="font-semibold text-primary hover:underline"
              >
                Sign in
              </Link>
            </>
          ) : (
            <>
              New here?{" "}
              <Link
                href={`/register?next=${encodeURIComponent(next)}`}
                className="font-semibold text-primary hover:underline"
              >
                Create an account
              </Link>
            </>
          )}
        </p>
      </div>
    </div>
  );
}
