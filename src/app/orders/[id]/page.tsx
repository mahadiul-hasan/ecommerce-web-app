import { notFound } from "next/navigation";

import {
  PLACEHOLDER_ORDERS,
  getPlaceholderOrderById,
} from "@/lib/placeholder-commerce";

import { OrderDetailClient } from "./order-detail-client";

// Order detail route (Phase 2). Placeholder orders are pre-rendered;
// unknown ids 404. Once wired, this fetches the order from the gateway.
export function generateStaticParams() {
  return PLACEHOLDER_ORDERS.map((order) => ({ id: order.id }));
}

export default async function OrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const order = getPlaceholderOrderById(id);
  if (!order) notFound();
  return <OrderDetailClient order={order} />;
}
