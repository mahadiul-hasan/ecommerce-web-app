"use client";

import { useEffect, useState } from "react";

import { fetchMyCart } from "@/lib/api";
import { guestCartCount } from "@/lib/guest-cart";
import { AUTH_CHANGED_EVENT, CART_CHANGED_EVENT, getAccessToken } from "@/lib/graphql";

/**
 * Cart badge count. Guests: local guest cart. Signed in: server cart
 * (myCart), refetched whenever cart contents may have changed. Failures
 * leave the last known count instead of crashing the header/nav.
 */
export function useCartCount(): number {
  const [count, setCount] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const sync = async () => {
      if (!getAccessToken()) {
        if (!cancelled) setCount(guestCartCount());
        return;
      }
      try {
        const cart = await fetchMyCart();
        if (!cancelled) {
          setCount(cart.items.reduce((sum, item) => sum + item.quantity, 0));
        }
      } catch {
        // Gateway down / session expired: keep the previous badge value.
      }
    };
    void sync();
    const onChange = () => void sync();
    window.addEventListener(CART_CHANGED_EVENT, onChange);
    window.addEventListener(AUTH_CHANGED_EVENT, onChange);
    window.addEventListener("storage", onChange);
    return () => {
      cancelled = true;
      window.removeEventListener(CART_CHANGED_EVENT, onChange);
      window.removeEventListener(AUTH_CHANGED_EVENT, onChange);
      window.removeEventListener("storage", onChange);
    };
  }, []);

  return count;
}
