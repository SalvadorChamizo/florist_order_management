import type { FulfilmentType, OrderStatus } from "./types";

export const OPEN_STATUSES: OrderStatus[] = ["CREATED", "IN_PROGRESS", "READY"];

export const isOpen = (status: OrderStatus) => OPEN_STATUSES.includes(status);

export function nextStatus(status: OrderStatus, fulfilment: FulfilmentType): OrderStatus | null {
  switch (status) {
    case "CREATED":
      return "IN_PROGRESS";
    case "IN_PROGRESS":
      return "READY";
    case "READY":
      return fulfilment === "PICKUP" ? "COLLECTED" : "DELIVERED";
    default:
      return null;
  }
}

/** Lets staff undo a status set by mistake while the order is open. */
export function previousStatus(status: OrderStatus): OrderStatus | null {
  if (status === "IN_PROGRESS") return "CREATED";
  if (status === "READY") return "IN_PROGRESS";
  return null;
}

export function canTransition(from: OrderStatus, to: OrderStatus, fulfilment: FulfilmentType): boolean {
  if (!isOpen(from)) return false;
  return to === "CANCELED" || to === nextStatus(from, fulfilment) || to === previousStatus(from);
}
