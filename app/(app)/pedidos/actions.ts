"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { changeStatus, createOrder, updateOrder } from "@/lib/orders/repository";
import { orderSchema, toFieldErrors, type FieldErrors, type OrderFormValues } from "@/lib/orders/schema";
import { ORDER_STATUSES, type OrderStatus } from "@/lib/orders/types";

export type SaveOrderResult =
  | { ok: true; id: string }
  | { ok: false; message: string; fieldErrors?: FieldErrors; existingOrderId?: string };

/** Creating sends an idempotency key; editing sends the order and the version that was read. */
export type SaveTarget = { idempotencyKey: string } | { orderId: string; version: number };

const targetSchema = z.union([
  z.object({ orderId: z.uuid(), version: z.int().positive() }),
  z.object({ idempotencyKey: z.uuid() }),
]);

const CHECK_FIELDS = "Revisa los campos marcados.";
const PAST_DATE = { ok: false, message: CHECK_FIELDS, fieldErrors: { dueDate: "La fecha ya ha pasado" } } as const;

export async function saveOrder(target: SaveTarget, values: OrderFormValues): Promise<SaveOrderResult> {
  const user = await requireUser();
  const parsedTarget = targetSchema.parse(target);
  const parsed = orderSchema.safeParse(values);
  if (!parsed.success) return { ok: false, message: CHECK_FIELDS, fieldErrors: toFieldErrors(parsed.error) };

  if ("idempotencyKey" in parsedTarget) {
    const result = await createOrder(db(), parsed.data, {
      idempotencyKey: parsedTarget.idempotencyKey,
      userId: user.id,
    });
    if (result.kind === "past-date") return PAST_DATE;
    revalidatePath("/pedidos");
    if (result.kind === "already-saved") {
      return {
        ok: false,
        message: `Este pedido ya se guardó como ${result.orderNumber}, sin tus últimos cambios. Ábrelo para editarlo.`,
        existingOrderId: result.id,
      };
    }
    return { ok: true, id: result.id };
  }

  const { orderId, version } = parsedTarget;
  switch (await updateOrder(db(), orderId, version, parsed.data)) {
    case "saved":
      revalidatePath("/pedidos", "layout");
      return { ok: true, id: orderId };
    case "past-date":
      return PAST_DATE;
    case "conflict":
      return {
        ok: false,
        message: "Otra persona ha cambiado este pedido mientras lo editabas. Ábrelo para ver los cambios.",
        existingOrderId: orderId,
      };
    case "closed":
      return {
        ok: false,
        message: "Este pedido ya está terminado o anulado y no se puede editar.",
        existingOrderId: orderId,
      };
    case "not-found":
      return { ok: false, message: "Este pedido ya no existe." };
  }
}

export async function setOrderStatus(id: string, from: OrderStatus, to: OrderStatus): Promise<{ error?: string }> {
  await requireUser();
  const status = z.enum(ORDER_STATUSES);
  const result = await changeStatus(db(), z.uuid().parse(id), status.parse(from), status.parse(to));
  revalidatePath("/pedidos", "layout");
  switch (result) {
    case "saved":
      return {};
    case "conflict":
      return { error: "Otra persona ha cambiado el estado. Ya ves el actual." };
    case "not-allowed":
      return { error: "Ese cambio de estado no es posible." };
    case "not-found":
      return { error: "Este pedido ya no existe." };
  }
}
