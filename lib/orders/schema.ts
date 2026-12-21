import { z } from "zod";
import { parseMoney } from "../format";
import { CONTAINER_SOURCES, FULFILMENT_TYPES, SIZES, TIME_SLOTS } from "./types";

/** Removes separators and the Spanish prefix, so the same phone is always stored the same way. */
export function normalizePhone(value: string): string {
  return value.replace(/[\s.-]/g, "").replace(/^(\+34|0034)(?=\d{9}$)/, "");
}

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Máximo ${max} caracteres`)
    .transform((value) => value || null);

const optionalMoney = z.string().transform((value, ctx) => {
  if (!value.trim()) return null;
  const amount = parseMoney(value);
  if (amount === null) ctx.addIssue({ code: "custom", message: "Precio no válido. Ejemplo: 45,50" });
  return amount;
});

const optionalChoice = <T extends readonly [string, ...string[]]>(values: T) =>
  z.union([z.literal("").transform(() => null), z.enum(values)]);

function isRealDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

const lineSchema = z
  .object({
    productId: z.uuid("Elige un producto"),
    quantity: z
      .string()
      .trim()
      .regex(/^[1-9]\d{0,3}$/, "Cantidad no válida")
      .transform(Number),
    description: optionalText(1000),
    size: optionalChoice(SIZES),
    nichePosition: optionalText(60),
    requestedFlorist: optionalText(60),
    containerSource: z.enum(CONTAINER_SOURCES),
    containerReceived: z.boolean(),
    unitPrice: optionalMoney,
  })
  .transform((line) => ({
    ...line,
    containerReceived: line.containerSource === "CUSTOMER" && line.containerReceived,
  }));

export const orderSchema = z
  .object({
    customerName: z.string().trim().min(1, "Escribe el nombre").max(120, "Máximo 120 caracteres"),
    customerPhone: z
      .string()
      .trim()
      .regex(/^\+?[\d\s.-]{9,20}$/, "Teléfono no válido")
      .transform(normalizePhone),
    customerEmail: z.union([z.literal("").transform(() => null), z.email("Correo no válido")]),
    fulfilmentType: z.enum(FULFILMENT_TYPES),
    dueDate: z.string().refine(isRealDate, "Elige una fecha"),
    timeSlot: optionalChoice(TIME_SLOTS),
    deliveryAddress: optionalText(300),
    recipientName: optionalText(120),
    recipientPhone: optionalText(30),
    totalPrice: optionalMoney,
    notes: optionalText(1000),
    lines: z.array(lineSchema).min(1, "Añade al menos una línea").max(50, "Máximo 50 líneas"),
  })
  .superRefine((order, ctx) => {
    if (order.fulfilmentType === "DELIVERY" && !order.deliveryAddress) {
      ctx.addIssue({ code: "custom", path: ["deliveryAddress"], message: "Escribe la dirección de entrega" });
    }
  })
  .transform((order) =>
    order.fulfilmentType === "PICKUP"
      ? { ...order, deliveryAddress: null, recipientName: null, recipientPhone: null }
      : order,
  );

/** What the form sends: text as typed. */
export type OrderFormValues = z.input<typeof orderSchema>;
export type OrderInput = z.output<typeof orderSchema>;

/** Keys are paths such as "customerName" or "lines.0.quantity". */
export type FieldErrors = Record<string, string>;

export function toFieldErrors(error: z.ZodError): FieldErrors {
  const errors: FieldErrors = {};
  for (const issue of error.issues) errors[issue.path.join(".")] ??= issue.message;
  return errors;
}
