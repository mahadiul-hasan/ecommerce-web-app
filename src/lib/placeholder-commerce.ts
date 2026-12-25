// Placeholder commerce data for Phase 2 (cart / checkout / orders).
//
// PLACEHOLDER ONLY: this module stands in for GraphQL gateway responses
// (cart-service, order-service, payment-service, shipping-service) until
// those are wired into the web app. The shapes below deliberately mirror
// what the gateway will return so components do not change when real data
// replaces this file.
//
// PRICE RULE (platform-wide): every `*Minor` amount here is a read-only,
// server-provided DISPLAY value. The client never sends a price back for
// charging - cart/checkout mutations will send only productId / variantId /
// quantity / addressId / paymentMethod, and the server recomputes every
// total from its own stored prices. Subtotals computed in the UI from these
// display values are for display only.

export type OrderStatus =
  | "pending"
  | "confirmed"
  | "packed"
  | "shipped"
  | "delivered"
  | "cancelled"
  | "returned";

/** COD collection state (payment-service). */
export type PaymentStatus =
  | "pending_collection" // COD: cash not collected yet
  | "collected" // COD: cash collected on delivery
  | "not_applicable"; // cancelled / returned before collection

export interface CartItem {
  id: string;
  productId: string;
  variantId: string | null;
  productTitle: string;
  variantLabel: string | null;
  storeId: string;
  storeName: string;
  /** Read-only server display price (minor units). Never sent back. */
  readonly unitPriceMinor: number;
  readonly compareAtPriceMinor: number | null;
  quantity: number;
  /** Server-reported stock cap for the quantity stepper. */
  maxQuantity: number;
}

export interface CartStoreGroup {
  storeId: string;
  storeName: string;
  items: CartItem[];
  /** Display-only subtotal from server display prices. */
  subtotalMinor: number;
}

export interface Address {
  id: string;
  label: string; // e.g. "Home", "Office"
  fullName: string;
  phone: string;
  addressLine: string;
  area: string;
  district: string;
  postalCode: string | null;
  isDefault: boolean;
}

export interface PaymentMethodOption {
  id: "cod" | "card" | "mobile_banking";
  label: string;
  description: string;
  available: boolean;
}

export interface OrderItem {
  id: string;
  productId: string;
  variantId: string | null;
  productTitle: string;
  variantLabel: string | null;
  /** Read-only snapshot of the server price at order time (minor units). */
  readonly unitPriceMinor: number;
  quantity: number;
}

export interface OrderTimelineEvent {
  status: OrderStatus;
  label: string;
  /** ISO timestamp, or null for steps that have not happened yet. */
  at: string | null;
}

export interface Order {
  id: string;
  storeId: string;
  storeName: string;
  status: OrderStatus;
  placedAt: string; // ISO timestamp
  items: OrderItem[];
  /** Server-computed totals (minor units), display only. */
  readonly subtotalMinor: number;
  readonly deliveryChargeMinor: number;
  readonly discountMinor: number;
  readonly totalMinor: number;
  paymentMethod: "cod";
  paymentStatus: PaymentStatus;
  deliveryAddress: Address;
  timeline: OrderTimelineEvent[];
}

// ---------------------------------------------------------------------------
// Cart: two stores, so the multi-store grouping is visible.
// ---------------------------------------------------------------------------

export const PLACEHOLDER_CART_ITEMS: CartItem[] = [
  {
    id: "cart-item-1",
    productId: "p1",
    variantId: "p1-black",
    productTitle: "Wireless Earbuds with Charging Case",
    variantLabel: "Black",
    storeId: "s1",
    storeName: "TechHub BD",
    unitPriceMinor: 129900,
    compareAtPriceMinor: 199900,
    quantity: 1,
    maxQuantity: 5,
  },
  {
    id: "cart-item-2",
    productId: "p4",
    variantId: "p4-44mm",
    productTitle: "Smart Watch with Heart-Rate Tracking",
    variantLabel: "44mm, Midnight",
    storeId: "s1",
    storeName: "TechHub BD",
    unitPriceMinor: 249900,
    compareAtPriceMinor: 399900,
    quantity: 1,
    maxQuantity: 3,
  },
  {
    id: "cart-item-3",
    productId: "p5",
    variantId: null,
    productTitle: "Organic Honey 500g - Sundarbans",
    variantLabel: null,
    storeId: "s4",
    storeName: "Nature's Basket",
    unitPriceMinor: 65000,
    compareAtPriceMinor: 85000,
    quantity: 2,
    maxQuantity: 10,
  },
  {
    id: "cart-item-4",
    productId: "p6",
    variantId: "p6-1kg",
    productTitle: "Cold-Pressed Mustard Oil 1L",
    variantLabel: "1 Litre",
    storeId: "s4",
    storeName: "Nature's Basket",
    unitPriceMinor: 42000,
    compareAtPriceMinor: null,
    quantity: 1,
    maxQuantity: 8,
  },
];

/**
 * Placeholder per-store delivery quotes (shipping-service will return the
 * real quote at checkout). Display only, like every other amount here.
 */
export const PLACEHOLDER_DELIVERY_QUOTES_MINOR: Record<string, number> = {
  s1: 6000, // TechHub BD
  s4: 8000, // Nature's Basket
};

export function groupCartByStore(items: CartItem[]): CartStoreGroup[] {
  const groups = new Map<string, CartStoreGroup>();
  for (const item of items) {
    let group = groups.get(item.storeId);
    if (!group) {
      group = {
        storeId: item.storeId,
        storeName: item.storeName,
        items: [],
        subtotalMinor: 0,
      };
      groups.set(item.storeId, group);
    }
    group.items.push(item);
    // Display subtotal only - the server recomputes the chargeable total.
    group.subtotalMinor += item.unitPriceMinor * item.quantity;
  }
  return [...groups.values()];
}

// ---------------------------------------------------------------------------
// Addresses (user-service address book).
// ---------------------------------------------------------------------------

export const PLACEHOLDER_ADDRESSES: Address[] = [
  {
    id: "addr-1",
    label: "Home",
    fullName: "A. Rahman",
    phone: "01700000000",
    addressLine: "House 12, Road 5, Dhanmondi",
    area: "Dhanmondi",
    district: "Dhaka",
    postalCode: "1205",
    isDefault: true,
  },
  {
    id: "addr-2",
    label: "Office",
    fullName: "A. Rahman",
    phone: "01700000000",
    addressLine: "Level 8, Gulshan Avenue",
    area: "Gulshan",
    district: "Dhaka",
    postalCode: "1212",
    isDefault: false,
  },
];

// COD only for now; card / mobile banking arrive as payment adapters later.
export const PLACEHOLDER_PAYMENT_METHODS: PaymentMethodOption[] = [
  {
    id: "cod",
    label: "Cash on Delivery",
    description: "Pay in cash when your order arrives.",
    available: true,
  },
  {
    id: "card",
    label: "Debit / Credit Card",
    description: "Coming soon.",
    available: false,
  },
  {
    id: "mobile_banking",
    label: "Mobile Banking (bKash / Nagad)",
    description: "Coming soon.",
    available: false,
  },
];

// ---------------------------------------------------------------------------
// Orders: 14 placeholder orders across every status, so the orders list
// pagination (10 per page) is exercised. Generated deterministically - no
// Date.now() / Math.random(), so server and client render identically.
// ---------------------------------------------------------------------------

const ORDER_PRODUCTS: Array<Omit<OrderItem, "id" | "quantity">> = [
  { productId: "p1", variantId: "p1-black", productTitle: "Wireless Earbuds with Charging Case", variantLabel: "Black", unitPriceMinor: 129900 },
  { productId: "p2", variantId: "p2-l", productTitle: "Men's Cotton Panjabi - Eid Collection", variantLabel: "Size L", unitPriceMinor: 149000 },
  { productId: "p3", variantId: null, productTitle: "Stainless Steel Electric Kettle 1.8L", variantLabel: null, unitPriceMinor: 115000 },
  { productId: "p4", variantId: "p4-44mm", productTitle: "Smart Watch with Heart-Rate Tracking", variantLabel: "44mm, Midnight", unitPriceMinor: 249900 },
  { productId: "p5", variantId: null, productTitle: "Organic Honey 500g - Sundarbans", variantLabel: null, unitPriceMinor: 65000 },
  { productId: "p6", variantId: "p6-1kg", productTitle: "Cold-Pressed Mustard Oil 1L", variantLabel: "1 Litre", unitPriceMinor: 42000 },
];

const ORDER_STORES = [
  { storeId: "s1", storeName: "TechHub BD" },
  { storeId: "s2", storeName: "Fashion House" },
  { storeId: "s3", storeName: "Home Essentials" },
  { storeId: "s4", storeName: "Nature's Basket" },
];

// Newest first. Covers every status at least once.
const ORDER_STATUSES: OrderStatus[] = [
  "pending",
  "confirmed",
  "packed",
  "shipped",
  "delivered",
  "delivered",
  "cancelled",
  "delivered",
  "shipped",
  "delivered",
  "returned",
  "delivered",
  "cancelled",
  "delivered",
];

const TIMELINE_STEPS: Array<{ status: OrderStatus; label: string }> = [
  { status: "pending", label: "Order placed" },
  { status: "confirmed", label: "Order confirmed" },
  { status: "packed", label: "Packed" },
  { status: "shipped", label: "Shipped" },
  { status: "delivered", label: "Delivered" },
];

function buildTimeline(status: OrderStatus, placedAt: Date): OrderTimelineEvent[] {
  const at = (hoursAfter: number) =>
    new Date(placedAt.getTime() + hoursAfter * 60 * 60 * 1000).toISOString();

  if (status === "cancelled") {
    return [
      { status: "pending", label: "Order placed", at: at(0) },
      { status: "cancelled", label: "Order cancelled", at: at(5) },
    ];
  }
  if (status === "returned") {
    return [
      ...TIMELINE_STEPS.map((step, i) => ({ ...step, at: at(i * 24) })),
      { status: "returned" as const, label: "Returned", at: at(24 * 6) },
    ];
  }
  const reachedIndex = TIMELINE_STEPS.findIndex((step) => step.status === status);
  return TIMELINE_STEPS.map((step, i) => ({
    ...step,
    at: i <= reachedIndex ? at(i * 24) : null,
  }));
}

function buildPlaceholderOrders(): Order[] {
  return ORDER_STATUSES.map((status, index) => {
    const id = `ORD-${1055 - index}`;
    // Deterministic placed dates: newest 2026-12-24, then one day apart.
    const placedAt = new Date(Date.UTC(2026, 11, 24 - index, 10, 30));
    const store = ORDER_STORES[index % ORDER_STORES.length];
    const itemCount = (index % 3) + 1;
    const items: OrderItem[] = Array.from({ length: itemCount }, (_, i) => {
      const product = ORDER_PRODUCTS[(index + i) % ORDER_PRODUCTS.length];
      return {
        ...product,
        id: `${id}-item-${i + 1}`,
        quantity: ((index + i) % 2) + 1,
      };
    });
    const subtotalMinor = items.reduce(
      (sum, item) => sum + item.unitPriceMinor * item.quantity,
      0,
    );
    const deliveryChargeMinor = 6000;
    const discountMinor = index % 4 === 0 ? 10000 : 0;

    return {
      id,
      storeId: store.storeId,
      storeName: store.storeName,
      status,
      placedAt: placedAt.toISOString(),
      items,
      subtotalMinor,
      deliveryChargeMinor,
      discountMinor,
      totalMinor: subtotalMinor + deliveryChargeMinor - discountMinor,
      paymentMethod: "cod",
      paymentStatus:
        status === "delivered"
          ? "collected"
          : status === "cancelled" || status === "returned"
            ? "not_applicable"
            : "pending_collection",
      deliveryAddress: PLACEHOLDER_ADDRESSES[index % PLACEHOLDER_ADDRESSES.length],
      timeline: buildTimeline(status, placedAt),
    };
  });
}

export const PLACEHOLDER_ORDERS: Order[] = buildPlaceholderOrders();

export function getPlaceholderOrderById(id: string): Order | undefined {
  return PLACEHOLDER_ORDERS.find((order) => order.id === id);
}

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending: "Pending",
  confirmed: "Confirmed",
  packed: "Packed",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
  returned: "Returned",
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  pending_collection: "Cash on delivery - pending collection",
  collected: "Cash on delivery - collected",
  not_applicable: "Cash on delivery - not collected",
};

/** Deterministic date formatting (UTC) so SSR and hydration agree. */
export function formatOrderDate(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(iso));
}

export function formatOrderDateTime(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "UTC",
  }).format(new Date(iso));
}
