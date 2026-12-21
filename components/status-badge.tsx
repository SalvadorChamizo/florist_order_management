import { STATUS_LABELS } from "@/lib/orders/labels";
import type { OrderStatus } from "@/lib/orders/types";

const STYLES: Record<OrderStatus, string> = {
  CREATED: "border-brand bg-white text-brand",
  IN_PROGRESS: "border-[#8a5a00] bg-[#fff1cc] text-[#6b4500]",
  READY: "border-[#1d6b45] bg-[#1d6b45] text-white",
  COLLECTED: "border-transparent bg-band text-soft",
  DELIVERED: "border-transparent bg-band text-soft",
  CANCELED: "border-transparent bg-alert-band text-alert line-through",
};

export function StatusBadge({ status }: { status: OrderStatus }) {
  return (
    <span className={`inline-block whitespace-nowrap rounded border px-2 py-0.5 text-sm font-semibold ${STYLES[status]}`}>
      {STATUS_LABELS[status]}
    </span>
  );
}
