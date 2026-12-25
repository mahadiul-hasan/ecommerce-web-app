// Typed gateway operations. Every document below matches
// api-gateway/src/schema/typeDefs.ts exactly (field names, arguments and
// nullability). Notes on schema gaps the UI codes defensively around:
//  - Auth mutations exist (register/login/refreshToken) but there is NO
//    logout mutation revokes the refresh token server-side.
//  - There is NO productBySlug / storeBySlug query: product(id) and
//    store(id) only. /products/[slug] resolves a slug via search/scan
//    fallback (see resolveProduct below).
//  - There is NO delivery-quote query and checkout returns a single Order:
//    delivery charge + final total are only known from the checkout
//    response, never estimated client-side.
//  - myOrders/myCart/paymentMethods/myAddresses are permission-gated
//    (FORBIDDEN for anonymous callers), so those pages require sign-in.
//  - Store.commissionRateBps and Store.members are restricted fields and
//    are never requested here.
//
// PRICE RULE: mutations send IDs + quantities (+ address/payment codes and
// the idempotency key) only. All amounts are server-computed minor units.

import { clearGuestCartItems, readGuestCart } from "@/lib/guest-cart";
import {
  gqlMutation,
  gqlQuery,
  notifyCartChanged,
  storeSession,
  type StoredUser,
} from "@/lib/graphql";

// ---------------------------------------------------------------------------
// Domain types (mirroring the schema)
// ---------------------------------------------------------------------------

export interface Category {
  id: string;
  parentId: string | null;
  slug: string;
  name: string;
}

export interface Brand {
  id: string;
  slug: string;
  name: string;
}

export interface StoreSummary {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  logoUrl: string | null;
  status: string;
  rating: number | null;
}

export interface ProductVariant {
  id: string;
  sku: string;
  /** JSON object serialized, e.g. {"size":"L"} */
  attributes: string;
  priceMinor: number | null;
  isActive: boolean;
}

export interface Product {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  status: string;
  priceMinor: number;
  compareAtPriceMinor: number | null;
  currency: string;
  store: StoreSummary;
  category: Category | null;
  brand: Brand | null;
  variants: ProductVariant[];
}

export interface Address {
  id: string;
  label: string;
  recipientName: string;
  phone: string;
  line1: string;
  line2: string | null;
  city: string;
  district: string;
  postalCode: string | null;
  isDefault: boolean;
}

export interface AddressInput {
  label: string;
  recipientName: string;
  phone: string;
  line1: string;
  line2?: string | null;
  city: string;
  district: string;
  postalCode?: string | null;
  isDefault?: boolean;
}

/** Slim product shape for grids/lists (keeps query complexity low). */
export interface ProductCardData {
  id: string;
  slug: string;
  title: string;
  status: string;
  priceMinor: number;
  compareAtPriceMinor: number | null;
  currency: string;
  store: { id: string; slug: string; name: string; rating: number | null; status: string };
  category: { id: string; slug: string; name: string } | null;
}

export interface Me extends StoredUser {
  phone: string | null;
}

export interface AuthPayload {
  accessToken: string;
  refreshToken: string;
  user: StoredUser;
}

export interface CartItem {
  id: string;
  product: Product | null;
  variantId: string | null;
  quantity: number;
  unitPriceMinor: number;
  lineTotalMinor: number;
  currency: string;
}

export interface Cart {
  id: string;
  items: CartItem[];
  subtotalMinor: number;
  currency: string;
}

export type OrderStatus =
  | "pending"
  | "confirmed"
  | "packed"
  | "shipped"
  | "delivered"
  | "cancelled"
  | "returned";

export interface OrderItem {
  id: string;
  product: { id: string; slug: string; title: string } | null;
  variantId: string | null;
  title: string;
  quantity: number;
  unitPriceMinor: number;
  lineTotalMinor: number;
}

export interface Order {
  id: string;
  store: StoreSummary | null;
  storeId: string;
  addressId: string;
  status: string;
  items: OrderItem[];
  subtotalMinor: number;
  shippingChargeMinor: number;
  totalMinor: number;
  currency: string;
  paymentMethodCode: string;
  paymentStatus: string;
  createdAt: string;
}

export interface PaymentMethod {
  code: string;
  displayName: string;
  kind: string; // "cod" | "online"
  isEnabled: boolean;
}

export const ORDER_STATUS_LABELS: Record<string, string> = {
  pending: "Pending",
  confirmed: "Confirmed",
  packed: "Packed",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
  returned: "Returned",
};

export const PAYMENT_STATUS_LABELS: Record<string, string> = {
  pending: "Payment pending",
  pending_collection: "Cash on delivery - pending collection",
  paid: "Paid",
  collected: "Cash on delivery - collected",
  failed: "Payment failed",
  refunded: "Refunded",
};

export function formatOrderDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function formatOrderDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "UTC",
  }).format(date);
}

/** Parse a variant's serialized attributes JSON, defensively. */
export function variantLabel(variant: ProductVariant): string {
  try {
    const parsed = JSON.parse(variant.attributes) as Record<string, unknown>;
    const parts = Object.entries(parsed).map(([key, value]) => `${key}: ${String(value)}`);
    return parts.length > 0 ? parts.join(", ") : variant.sku;
  } catch {
    return variant.attributes || variant.sku;
  }
}

// ---------------------------------------------------------------------------
// Fragments
// ---------------------------------------------------------------------------

const STORE_FIELDS = /* GraphQL */ `
  fragment StoreFields on Store {
    id
    slug
    name
    description
    logoUrl
    status
    rating
  }
`;

const PRODUCT_FIELDS = /* GraphQL */ `
  fragment ProductFields on Product {
    id
    slug
    title
    description
    status
    priceMinor
    compareAtPriceMinor
    currency
    store {
      ...StoreFields
    }
    category {
      id
      parentId
      slug
      name
    }
    brand {
      id
      slug
      name
    }
    variants {
      id
      sku
      attributes
      priceMinor
      isActive
    }
  }
  ${STORE_FIELDS}
`;

// NOTE on gateway complexity limits (max 1000): a list field multiplies
// its subtree by the page size, and a *variable* page size is charged at
// the maximum (50). List queries below therefore (a) use this slim card
// fragment and (b) inline the page size as a validated integer literal.
const PRODUCT_CARD_FIELDS = /* GraphQL */ `
  fragment ProductCardFields on Product {
    id
    slug
    title
    status
    priceMinor
    compareAtPriceMinor
    currency
    store {
      id
      slug
      name
      rating
      status
    }
    category {
      id
      slug
      name
    }
  }
`;

/** Validate + inline a page-size literal (see complexity note above). */
function pageSizeLiteral(first: number): number {
  if (!Number.isInteger(first) || first < 1 || first > 50) {
    throw new Error(`Invalid page size: ${first}`);
  }
  return first;
}

const ADDRESS_FIELDS = /* GraphQL */ `
  fragment AddressFields on Address {
    id
    label
    recipientName
    phone
    line1
    line2
    city
    district
    postalCode
    isDefault
  }
`;

const CART_FIELDS = /* GraphQL */ `
  fragment CartFields on Cart {
    id
    subtotalMinor
    currency
    items {
      id
      variantId
      quantity
      unitPriceMinor
      lineTotalMinor
      currency
      product {
        ...ProductFields
      }
    }
  }
  ${PRODUCT_FIELDS}
`;

const ORDER_FIELDS = /* GraphQL */ `
  fragment OrderFields on Order {
    id
    storeId
    addressId
    status
    subtotalMinor
    shippingChargeMinor
    totalMinor
    currency
    paymentMethodCode
    paymentStatus
    createdAt
    store {
      ...StoreFields
    }
    items {
      id
      variantId
      title
      quantity
      unitPriceMinor
      lineTotalMinor
      product {
        id
        slug
        title
      }
    }
  }
  ${STORE_FIELDS}
`;

const AUTH_PAYLOAD_FIELDS = /* GraphQL */ `
  fragment AuthPayloadFields on AuthPayload {
    accessToken
    refreshToken
    user {
      id
      displayName
      role
      avatarUrl
    }
  }
`;

// ---------------------------------------------------------------------------
// Catalog (public)
// ---------------------------------------------------------------------------

export interface HomeData {
  categories: Category[];
  products: ProductCardData[];
  stores: StoreSummary[];
}

export async function fetchHomeData(): Promise<HomeData> {
  const data = await gqlQuery<HomeData>(
    /* GraphQL */ `
      query Home {
        categories {
          id
          parentId
          slug
          name
        }
        products(first: 10, offset: 0) {
          ...ProductCardFields
        }
        stores(first: 8, offset: 0) {
          ...StoreFields
        }
      }
      ${PRODUCT_CARD_FIELDS}
      ${STORE_FIELDS}
    `,
    undefined,
    { auth: false, timeoutMs: 6000 },
  );
  return {
    categories: data.categories ?? [],
    products: data.products ?? [],
    stores: data.stores ?? [],
  };
}

export async function fetchCategories(): Promise<Category[]> {
  const data = await gqlQuery<{ categories: Category[] }>(
    `query Categories { categories { id parentId slug name } }`,
    undefined,
    { auth: false, timeoutMs: 6000 },
  );
  return data.categories ?? [];
}

export interface ProductListParams {
  query?: string;
  categoryId?: string;
  storeId?: string;
  first: number;
  offset: number;
}

export async function fetchProducts(
  params: ProductListParams,
): Promise<ProductCardData[]> {
  const first = pageSizeLiteral(params.first);
  if (params.query?.trim()) {
    const data = await gqlQuery<{ searchProducts: ProductCardData[] }>(
      /* GraphQL */ `
        query SearchProducts($query: String!, $offset: Int!) {
          searchProducts(query: $query, first: ${first}, offset: $offset) {
            ...ProductCardFields
          }
        }
        ${PRODUCT_CARD_FIELDS}
      `,
      { query: params.query.trim(), offset: params.offset },
      { auth: false, timeoutMs: 6000 },
    );
    return data.searchProducts ?? [];
  }
  const data = await gqlQuery<{ products: ProductCardData[] }>(
    /* GraphQL */ `
      query ProductList($categoryId: ID, $storeId: ID, $offset: Int!) {
        products(categoryId: $categoryId, storeId: $storeId, first: ${first}, offset: $offset) {
          ...ProductCardFields
        }
      }
      ${PRODUCT_CARD_FIELDS}
    `,
    {
      categoryId: params.categoryId ?? null,
      storeId: params.storeId ?? null,
      offset: params.offset,
    },
    { auth: false, timeoutMs: 6000 },
  );
  return data.products ?? [];
}

export async function fetchStore(id: string): Promise<StoreSummary | null> {
  const data = await gqlQuery<{ store: StoreSummary | null }>(
    /* GraphQL */ `
      query Store($id: ID!) {
        store(id: $id) {
          ...StoreFields
        }
      }
      ${STORE_FIELDS}
    `,
    { id },
    { auth: false, timeoutMs: 6000 },
  );
  return data.store ?? null;
}

export async function fetchProductById(id: string): Promise<Product | null> {
  const data = await gqlQuery<{ product: Product | null }>(
    /* GraphQL */ `
      query Product($id: ID!) {
        product(id: $id) {
          ...ProductFields
        }
      }
      ${PRODUCT_FIELDS}
    `,
    { id },
    { auth: false, timeoutMs: 6000 },
  );
  return data.product ?? null;
}

/**
 * Resolve /products/[slug]. The schema has no productBySlug query, so:
 * 1) try the segment as a product id (cart/order links may carry ids),
 * 2) search by the slug's words and match the slug exactly,
 * 3) scan the first page of products for an exact slug match.
 * Returns null when nothing matches (caller renders a not-found state).
 */
export async function resolveProduct(slugOrId: string): Promise<Product | null> {
  const byId = await fetchProductById(slugOrId);
  if (byId) return byId;

  const words = slugOrId.replace(/[-_]+/g, " ").trim();
  if (words) {
    const found = await fetchProducts({ query: words, first: 20, offset: 0 });
    const exact = found.find((product) => product.slug === slugOrId);
    if (exact) return fetchProductById(exact.id);
  }
  const data = await gqlQuery<{ products: Array<{ id: string; slug: string }> }>(
    `query ProductSlugScan { products(first: 50, offset: 0) { id slug } }`,
    undefined,
    { auth: false, timeoutMs: 6000 },
  );
  const match = (data.products ?? []).find((product) => product.slug === slugOrId);
  return match ? fetchProductById(match.id) : null;
}

// ---------------------------------------------------------------------------
// Auth
// ---------------------------------------------------------------------------

export async function login(email: string, password: string): Promise<AuthPayload> {
  const data = await gqlMutation<{ login: AuthPayload }>(
    /* GraphQL */ `
      mutation Login($email: String!, $password: String!) {
        login(email: $email, password: $password) {
          ...AuthPayloadFields
        }
      }
      ${AUTH_PAYLOAD_FIELDS}
    `,
    { email, password },
    { auth: false },
  );
  storeSession(data.login);
  return data.login;
}

export async function register(
  email: string,
  password: string,
  displayName: string,
): Promise<AuthPayload> {
  const data = await gqlMutation<{ register: AuthPayload }>(
    /* GraphQL */ `
      mutation Register($email: String!, $password: String!, $displayName: String!) {
        register(email: $email, password: $password, displayName: $displayName) {
          ...AuthPayloadFields
        }
      }
      ${AUTH_PAYLOAD_FIELDS}
    `,
    { email, password, displayName },
    { auth: false },
  );
  storeSession(data.register);
  return data.register;
}

export async function fetchMe(): Promise<Me | null> {
  const data = await gqlQuery<{ me: Me | null }>(
    `query Me { me { id displayName phone avatarUrl role } }`,
  );
  return data.me ?? null;
}

export async function updateProfile(input: {
  displayName?: string;
  phone?: string;
}): Promise<Me> {
  const data = await gqlMutation<{ updateProfile: Me }>(
    `mutation UpdateProfile($displayName: String, $phone: String) {
       updateProfile(displayName: $displayName, phone: $phone) {
         id displayName phone avatarUrl role
       }
     }`,
    { displayName: input.displayName ?? null, phone: input.phone ?? null },
  );
  return data.updateProfile;
}

// ---------------------------------------------------------------------------
// Addresses
// ---------------------------------------------------------------------------

export async function fetchMyAddresses(): Promise<Address[]> {
  const data = await gqlQuery<{ myAddresses: Address[] }>(
    /* GraphQL */ `
      query MyAddresses {
        myAddresses {
          ...AddressFields
        }
      }
      ${ADDRESS_FIELDS}
    `,
  );
  return data.myAddresses ?? [];
}

export async function addAddress(input: AddressInput): Promise<Address> {
  const data = await gqlMutation<{ addAddress: Address }>(
    /* GraphQL */ `
      mutation AddAddress($input: AddressInput!) {
        addAddress(input: $input) {
          ...AddressFields
        }
      }
      ${ADDRESS_FIELDS}
    `,
    { input },
  );
  return data.addAddress;
}

// ---------------------------------------------------------------------------
// Cart (account) + guest merge. IDs + quantities only, never prices.
// ---------------------------------------------------------------------------

export async function fetchMyCart(): Promise<Cart> {
  const data = await gqlQuery<{ myCart: Cart }>(
    /* GraphQL */ `
      query MyCart {
        myCart {
          ...CartFields
        }
      }
      ${CART_FIELDS}
    `,
  );
  return data.myCart;
}

export async function addToCart(
  productId: string,
  variantId: string | null,
  quantity: number,
): Promise<Cart> {
  const data = await gqlMutation<{ addToCart: Cart }>(
    /* GraphQL */ `
      mutation AddToCart($productId: ID!, $variantId: ID, $quantity: Int!) {
        addToCart(productId: $productId, variantId: $variantId, quantity: $quantity) {
          ...CartFields
        }
      }
      ${CART_FIELDS}
    `,
    { productId, variantId, quantity },
  );
  notifyCartChanged();
  return data.addToCart;
}

export async function updateCartItem(itemId: string, quantity: number): Promise<Cart> {
  const data = await gqlMutation<{ updateCartItem: Cart }>(
    /* GraphQL */ `
      mutation UpdateCartItem($itemId: ID!, $quantity: Int!) {
        updateCartItem(itemId: $itemId, quantity: $quantity) {
          ...CartFields
        }
      }
      ${CART_FIELDS}
    `,
    { itemId, quantity },
  );
  notifyCartChanged();
  return data.updateCartItem;
}

export async function removeCartItem(itemId: string): Promise<Cart> {
  const data = await gqlMutation<{ removeCartItem: Cart }>(
    /* GraphQL */ `
      mutation RemoveCartItem($itemId: ID!) {
        removeCartItem(itemId: $itemId) {
          ...CartFields
        }
      }
      ${CART_FIELDS}
    `,
    { itemId },
  );
  notifyCartChanged();
  return data.removeCartItem;
}

export async function mergeGuestCart(): Promise<Cart | null> {
  const guest = readGuestCart();
  if (guest.items.length === 0) return null;
  const data = await gqlMutation<{ mergeGuestCart: Cart }>(
    /* GraphQL */ `
      mutation MergeGuestCart($items: [CartItemInput!]!) {
        mergeGuestCart(items: $items) {
          ...CartFields
        }
      }
      ${CART_FIELDS}
    `,
    {
      items: guest.items.map((item) => ({
        productId: item.productId,
        variantId: item.variantId,
        quantity: item.quantity,
      })),
    },
  );
  clearGuestCartItems();
  notifyCartChanged();
  return data.mergeGuestCart;
}

// ---------------------------------------------------------------------------
// Checkout + orders + payment methods
// ---------------------------------------------------------------------------

export async function fetchPaymentMethods(): Promise<PaymentMethod[]> {
  const data = await gqlQuery<{ paymentMethods: PaymentMethod[] }>(
    `query PaymentMethods { paymentMethods { code displayName kind isEnabled } }`,
  );
  return (data.paymentMethods ?? []).filter((method) => method.isEnabled);
}

/**
 * Place an order from the signed-in cart. Sends addressId +
 * paymentMethodCode + idempotencyKey only; the server re-reads prices,
 * quotes delivery and computes every total.
 */
export async function checkout(input: {
  addressId: string;
  paymentMethodCode: string;
  idempotencyKey: string;
}): Promise<Order> {
  const data = await gqlMutation<{ checkout: Order }>(
    /* GraphQL */ `
      mutation Checkout($input: CheckoutInput!) {
        checkout(input: $input) {
          ...OrderFields
        }
      }
      ${ORDER_FIELDS}
    `,
    { input },
  );
  notifyCartChanged();
  return data.checkout;
}

export async function fetchMyOrders(first: number, offset: number): Promise<Order[]> {
  const data = await gqlQuery<{ myOrders: Order[] }>(
    /* GraphQL */ `
      query MyOrders($offset: Int!) {
        myOrders(first: ${pageSizeLiteral(first)}, offset: $offset) {
          ...OrderFields
        }
      }
      ${ORDER_FIELDS}
    `,
    { offset },
  );
  return data.myOrders ?? [];
}

export async function fetchOrder(id: string): Promise<Order | null> {
  const data = await gqlQuery<{ order: Order | null }>(
    /* GraphQL */ `
      query Order($id: ID!) {
        order(id: $id) {
          ...OrderFields
        }
      }
      ${ORDER_FIELDS}
    `,
    { id },
  );
  return data.order ?? null;
}

export async function cancelOrder(id: string): Promise<Order> {
  const data = await gqlMutation<{ cancelOrder: Order }>(
    /* GraphQL */ `
      mutation CancelOrder($id: ID!) {
        cancelOrder(id: $id) {
          ...OrderFields
        }
      }
      ${ORDER_FIELDS}
    `,
    { id },
  );
  return data.cancelOrder;
}

// ---------------------------------------------------------------------------
// Seller dashboard (real data only: own stores + their recent orders)
// ---------------------------------------------------------------------------

export async function fetchMyStores(): Promise<StoreSummary[]> {
  const data = await gqlQuery<{ myStores: StoreSummary[] }>(
    /* GraphQL */ `
      query MyStores {
        myStores {
          ...StoreFields
        }
      }
      ${STORE_FIELDS}
    `,
  );
  return data.myStores ?? [];
}

export async function fetchStoreOrders(
  storeId: string,
  first: number,
  offset: number,
): Promise<Order[]> {
  const data = await gqlQuery<{ storeOrders: Order[] }>(
    /* GraphQL */ `
      query StoreOrders($storeId: ID!, $offset: Int!) {
        storeOrders(storeId: $storeId, first: ${pageSizeLiteral(first)}, offset: $offset) {
          ...OrderFields
        }
      }
      ${ORDER_FIELDS}
    `,
    { storeId, offset },
  );
  return data.storeOrders ?? [];
}
