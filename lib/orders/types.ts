export const ORDER_STATUSES = ["CREATED", "IN_PROGRESS", "READY", "COLLECTED", "DELIVERED", "CANCELED"] as const;
export const FULFILMENT_TYPES = ["PICKUP", "DELIVERY"] as const;
export const TIME_SLOTS = ["MORNING", "AFTERNOON"] as const;
export const SIZES = ["SMALL", "MEDIUM", "LARGE"] as const;
export const CONTAINER_SOURCES = ["SHOP", "CUSTOMER"] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];
export type FulfilmentType = (typeof FULFILMENT_TYPES)[number];
export type TimeSlot = (typeof TIME_SLOTS)[number];
export type Size = (typeof SIZES)[number];
export type ContainerSource = (typeof CONTAINER_SOURCES)[number];

export type Product = { id: string; name: string; basePrice: string | null };

export type OrderLine = {
  id: string;
  productId: string;
  productName: string;
  quantity: number;
  description: string | null;
  size: Size | null;
  nichePosition: string | null;
  requestedFlorist: string | null;
  containerSource: ContainerSource;
  containerReceived: boolean;
  unitPrice: string | null;
};

export type Order = {
  id: string;
  orderNumber: string;
  version: number;
  status: OrderStatus;
  fulfilmentType: FulfilmentType;
  dueDate: string;
  timeSlot: TimeSlot | null;
  customerName: string;
  customerPhone: string;
  customerEmail: string | null;
  deliveryAddress: string | null;
  recipientName: string | null;
  recipientPhone: string | null;
  totalPrice: string | null;
  notes: string | null;
  lines: OrderLine[];
};

export type OrderSummary = Pick<
  Order,
  | "id"
  | "orderNumber"
  | "status"
  | "fulfilmentType"
  | "dueDate"
  | "timeSlot"
  | "customerName"
  | "customerPhone"
  | "totalPrice"
> & { summary: string; requestedFlorists: string | null; waitingForContainer: boolean };
