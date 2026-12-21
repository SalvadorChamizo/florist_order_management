import type { FulfilmentType, OrderStatus, Size, TimeSlot } from "./types";

export const STATUS_LABELS: Record<OrderStatus, string> = {
  CREATED: "Pendiente",
  IN_PROGRESS: "En preparación",
  READY: "Listo",
  COLLECTED: "Recogido",
  DELIVERED: "Entregado",
  CANCELED: "Anulado",
};

export const FULFILMENT_LABELS: Record<FulfilmentType, string> = {
  PICKUP: "Recogida en tienda",
  DELIVERY: "Entrega a domicilio",
};

export const TIME_SLOT_LABELS: Record<TimeSlot, string> = {
  MORNING: "Por la mañana",
  AFTERNOON: "Por la tarde",
};

export const SIZE_LABELS: Record<Size, string> = {
  SMALL: "Pequeño",
  MEDIUM: "Mediano",
  LARGE: "Grande",
};
