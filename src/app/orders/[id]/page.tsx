import { OrderDetailClient } from "./order-detail-client";

// Order detail route. Data is fetched client-side with the stored access
// token (order(id) is permission-gated), so this stays a thin shell;
// the client component handles skeleton, degraded and not-found states.
export default async function OrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <OrderDetailClient orderId={decodeURIComponent(id)} />;
}
