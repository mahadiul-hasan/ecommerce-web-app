# web-app

Marketplace web frontend — Next.js 16 + TypeScript + Tailwind CSS v4 +
shadcn/ui. Talks **GraphQL to the API Gateway only**
(`NEXT_PUBLIC_GRAPHQL_URL`); never calls a backend service directly.

## Design
- **Storefront (Design 1):** clean light theme, orange primary + dark blue
  secondary, header search bar, category row, flash-sale grid, store cards.
- **Dashboard (Design 2):** light theme, teal accent, left sidebar, stat
  cards, orders table (`src/app/dashboard/`).
- Mobile responsive everywhere; on mobile a **bottom navigation**
  (Home, Category, Cart, Orders, Account) replaces the header nav.
- UI rules: skeleton loading placeholders, buttons always `cursor-pointer`,
  minimum 44px tap targets, loading spinner + disabled state on actions.

## Price rule
The UI only *displays* server-side prices (`priceMinor` from the gateway).
It never sends a price for charging; checkout totals are computed
server-side in Phase 2.

## Run locally
```bash
cp .env.example .env.local
npm install
npm run dev   # http://localhost:3000  (dashboard: /dashboard)
```

## Status
Wired to the GraphQL gateway (fetch-based client in `src/lib/graphql.ts`,
typed operations in `src/lib/api.ts` matching the gateway schema exactly).
No placeholder/demo data: when the gateway is unreachable, pages show a
"service unavailable, retry" state instead of fake data.

- Catalog (public, server-rendered): home (`/` categories/products/stores),
  listing + search + category/store filters (`/products`, 10 per page),
  product detail (`/products/[slug]`; schema has no productBySlug query,
  so the slug resolves via id/search/scan fallback).
- Auth: `/login`, `/register` (password eye toggle, spinner buttons),
  tokens in localStorage, one refresh-and-retry on expiry, logout in the
  account menu (local only - the schema has no logout mutation yet).
- Cart (`/cart`): account cart via myCart/updateCartItem/removeCartItem;
  guest cart in localStorage (guest token + IDs/quantities, live prices
  re-read from the server) merged on sign-in via mergeGuestCart.
  Single + bulk (remove all) delete, both with confirmation.
- Checkout (`/checkout`, `/checkout/address/new`): myAddresses +
  paymentMethods (COD), checkout mutation with addressId +
  paymentMethodCode + idempotency key only; delivery charge/total come
  from the server response (no delivery-quote query exists yet).
- Orders (`/orders` 10 per page, `/orders/[id]`): myOrders/order,
  cancelOrder with confirmation, status timeline from server status.
- Account (`/account`, `/account/edit`): me, myAddresses, updateProfile.
- Seller dashboard (`/dashboard`, Design 2): myStores + storeOrders
  (10 per page); stats derived only from fetched orders and labelled so.

UI rules throughout: skeleton loading, spinner + disabled action buttons,
`cursor-pointer`, top navigation progress bar + route skeletons, forms on
their own pages, lists paginated at 10, confirmation before destructive
actions, sliding toggle switches (never checkboxes), password eye toggle.
