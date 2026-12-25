import { ORDER_STATUS_LABELS } from "@/lib/api";
import { cn } from "@/lib/utils";

// Status badge colours for the order lifecycle. Unknown statuses from the
// server still render (label falls back to the raw value) instead of
// crashing the list.
const STATUS_STYLES: Record<string, string> = {
  pending: "bg-amber-100 text-amber-800",
  confirmed: "bg-blue-100 text-blue-800",
  packed: "bg-violet-100 text-violet-800",
  shipped: "bg-sky-100 text-sky-800",
  delivered: "bg-emerald-100 text-emerald-800",
  cancelled: "bg-red-100 text-red-800",
  returned: "bg-orange-100 text-orange-800",
};

export function OrderStatusBadge({ status }: { status: string }) {
  return (
    <span
      className={cn(
        "inline-flex min-h-6 shrink-0 items-center rounded-full px-2 text-xs font-medium",
        STATUS_STYLES[status] ?? "bg-muted text-muted-foreground",
      )}
    >
      {ORDER_STATUS_LABELS[status] ?? status}
    </span>
  );
}
