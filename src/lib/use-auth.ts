"use client";

import { useEffect, useState } from "react";

import {
  AUTH_CHANGED_EVENT,
  clearSession,
  getAccessToken,
  getStoredUser,
  type StoredUser,
} from "@/lib/graphql";

export interface AuthState {
  /** False until localStorage has been read (avoids SSR/hydration mismatch). */
  ready: boolean;
  user: StoredUser | null;
  isSignedIn: boolean;
  signOut: () => void;
}

export function useAuth(): AuthState {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<StoredUser | null>(null);

  useEffect(() => {
    const sync = () => {
      setUser(getAccessToken() ? getStoredUser() : null);
      setReady(true);
    };
    sync();
    window.addEventListener(AUTH_CHANGED_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(AUTH_CHANGED_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  return {
    ready,
    user,
    isSignedIn: ready && user !== null,
    signOut: () => clearSession(),
  };
}

/** Only allow internal redirect targets (no open redirects). */
export function safeNextPath(next: string | null | undefined, fallback = "/"): string {
  if (!next || !next.startsWith("/") || next.startsWith("//")) return fallback;
  if (next.startsWith("/login") || next.startsWith("/register")) return fallback;
  return next;
}
