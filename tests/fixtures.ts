import { addDays, today } from "@/lib/format";
import type { OrderFormValues } from "@/lib/orders/schema";

/** Invented data only. */
export function orderForm(productId = "00000000-0000-4000-8000-000000000001"): OrderFormValues {
  return {
    customerName: "María López",
    customerPhone: "600 123 123",
    customerEmail: "",
    fulfilmentType: "PICKUP",
    dueDate: addDays(today(), 7),
    timeSlot: "AFTERNOON",
    deliveryAddress: "",
    recipientName: "",
    recipientPhone: "",
    totalPrice: "",
    notes: "",
    lines: [
      {
        productId,
        quantity: "1",
        description: "Claveles rojos con helecho",
        size: "LARGE",
        nichePosition: "1º",
        requestedFlorist: "",
        containerSource: "CUSTOMER",
        containerReceived: false,
        unitPrice: "",
      },
    ],
  };
}
