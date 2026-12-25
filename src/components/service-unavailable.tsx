"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CloudOff, LogIn } from "lucide-react";

import { Button } from "@/components/ui/button";
import { errorMessage, isUnavailableError } from "@/lib/graphql";

/**
 * Graceful degradation state: shown whenever the gateway cannot be reached
 * (or a query fails) instead of crashing or showing placeholder data as if
 * it were real. Retry re-runs the page's data load.
 */
export function ServiceUnavailable({
  error,
  message,
  unavailable: unavailableProp,
  onRetry,
  title,
}: {
  /** Client-side callers may pass the thrown error directly. */
  error?: unknown;
  /** Serializable alternative for server components (Error objects cannot
      cross the server/client boundary). */
  message?: string;
  unavailable?: boolean;
  onRetry?: () => void | Promise<void>;
  title?: string;
}) {
  const router = useRouter();
  const [retrying, setRetrying] = useState(false);
  const unavailable =
    unavailableProp ?? (error === undefined || isUnavailableError(error));

  async function retry() {
    setRetrying(true);
    try {
      if (onRetry) {
        await onRetry();
      } else {
        router.refresh();
        // Give the server component a moment to re-render.
        await new Promise((resolve) => setTimeout(resolve, 600));
      }
    } finally {
      setRetrying(false);
    }
  }

  return (
    <div
      role="alert"
      className="flex flex-col items-center gap-3 rounded-lg border bg-card px-4 py-14 text-center shadow-sm"
    >
      <CloudOff className="size-12 text-muted-foreground" aria-hidden />
      <h2 className="text-lg font-semibold">
        {title ?? (unavailable ? "Service unavailable" : "Something went wrong")}
      </h2>
      <p className="max-w-md text-sm text-muted-foreground">
        {unavailable
          ? "We could not reach the store service just now, so live prices and availability cannot be shown. Nothing has been charged or changed - please try again in a moment."
          : (message ?? errorMessage(error))}
      </p>
      <Button loading={retrying} onClick={() => void retry()}>
        {retrying ? "Retrying…" : "Retry"}
      </Button>
    </div>
  );
}

/** Shown on account-only pages (cart checkout, orders, addresses) for guests. */
export function SignInRequired({
  next,
  message = "Please sign in to continue. Your guest cart will be merged into your account cart automatically.",
}: {
  next: string;
  message?: string;
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-lg border bg-card px-4 py-14 text-center shadow-sm">
      <LogIn className="size-12 text-muted-foreground" aria-hidden />
      <h2 className="text-lg font-semibold">Sign in required</h2>
      <p className="max-w-md text-sm text-muted-foreground">{message}</p>
      <div className="flex flex-wrap justify-center gap-2">
        <Button asChild>
          <Link href={`/login?next=${encodeURIComponent(next)}`}>Sign in</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href={`/register?next=${encodeURIComponent(next)}`}>Create account</Link>
        </Button>
      </div>
    </div>
  );
}
