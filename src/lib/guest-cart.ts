// Guest cart, kept client-side until sign-in (the gateway's cart queries
// and mutations are account-only; guest items merge via mergeGuestCart).
//
// Only IDs + quantity are authoritative here. Title/store snapshots are
// kept purely so the cart can still label rows while product details are
// re-fetched; prices are NEVER stored - the cart page always re-reads the
// live server price via product(id) before showing any amount.

import { notifyCartChanged } from "@/lib/graphql";

const GUEST_CART_KEY = "marketplace.guestCart.v1";

export interface GuestCartItem {
  productId: string;
  variantId: string | null;
  quantity: number;
  /** Display snapshot only (not a price, never sent to the server). */
  titleSnapshot: string;
  slugSnapshot: string | null;
  storeNameSnapshot: string | null;
}

export interface GuestCart {
  /** Stable per-browser guest token, created on first use. */
  token: string;
  items: GuestCartItem[];
}

function emptyCart(): GuestCart {
  return { token: crypto.randomUUID(), items: [] };
}

export function readGuestCart(): GuestCart {
  if (typeof window === "undefined") return { token: "", items: [] };
  try {
    const raw = window.localStorage.getItem(GUEST_CART_KEY);
    if (!raw) {
      const cart = emptyCart();
      writeGuestCart(cart, false);
      return cart;
    }
    const parsed = JSON.parse(raw) as Partial<GuestCart>;
    return {
      token: typeof parsed.token === "string" && parsed.token ? parsed.token : crypto.randomUUID(),
      items: Array.isArray(parsed.items)
        ? parsed.items.filter(
            (item): item is GuestCartItem =>
              Boolean(item) &&
              typeof item.productId === "string" &&
              typeof item.quantity === "number" &&
              item.quantity > 0,
          )
        : [],
    };
  } catch {
    return emptyCart();
  }
}

export function writeGuestCart(cart: GuestCart, notify = true): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(GUEST_CART_KEY, JSON.stringify(cart));
  } catch {
    // Storage full/blocked: cart simply won't persist across reloads.
  }
  if (notify) notifyCartChanged();
}

export function guestCartCount(): number {
  return readGuestCart().items.reduce((sum, item) => sum + item.quantity, 0);
}

export function addGuestCartItem(item: Omit<GuestCartItem, "quantity">, quantity: number): GuestCart {
  const cart = readGuestCart();
  const existing = cart.items.find(
    (entry) => entry.productId === item.productId && entry.variantId === item.variantId,
  );
  if (existing) {
    existing.quantity = Math.min(existing.quantity + quantity, 99);
  } else {
    cart.items.push({ ...item, quantity: Math.min(quantity, 99) });
  }
  writeGuestCart(cart);
  return cart;
}

export function setGuestCartItemQuantity(
  productId: string,
  variantId: string | null,
  quantity: number,
): GuestCart {
  const cart = readGuestCart();
  cart.items = cart.items
    .map((item) =>
      item.productId === productId && item.variantId === variantId
        ? { ...item, quantity: Math.min(Math.max(quantity, 0), 99) }
        : item,
    )
    .filter((item) => item.quantity > 0);
  writeGuestCart(cart);
  return cart;
}

export function removeGuestCartItem(productId: string, variantId: string | null): GuestCart {
  return setGuestCartItemQuantity(productId, variantId, 0);
}

/** Clear items after a successful merge; keep the guest token. */
export function clearGuestCartItems(): void {
  const cart = readGuestCart();
  writeGuestCart({ token: cart.token, items: [] });
}

export function clearGuestCart(): void {
  const cart = readGuestCart();
  writeGuestCart({ token: cart.token, items: [] });
}
