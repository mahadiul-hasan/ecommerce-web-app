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
Phase 1 skeleton: layout, homepage and dashboard render with placeholder
data. GraphQL data fetching (urql/Apollo) is wired once the gateway's real
gRPC clients land; `src/lib/graphql.ts` holds the fetch helper placeholder.
