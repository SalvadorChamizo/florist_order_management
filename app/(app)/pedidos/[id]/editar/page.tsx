import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { OrderForm } from "@/components/order-form";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { today } from "@/lib/format";
import { getOrder, listFlorists, listProducts } from "@/lib/orders/repository";
import { isOpen } from "@/lib/orders/status";

export const metadata: Metadata = { title: "Editar pedido" };

export default async function EditOrderPage({ params }: PageProps<"/pedidos/[id]/editar">) {
  await requireUser();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const [order, products, florists] = await Promise.all([
    getOrder(db(), id),
    listProducts(db()),
    listFlorists(db()),
  ]);
  if (!order) notFound();
  if (!isOpen(order.status)) redirect(`/pedidos/${id}`);

  // Keeps products that were retired after this order was taken.
  for (const line of order.lines) {
    if (!products.some((product) => product.id === line.productId)) {
      products.push({ id: line.productId, name: line.productName, basePrice: null });
    }
  }
  const now = today();
  return (
    <>
      <h1 className="text-2xl font-bold">Editar {order.orderNumber}</h1>
      <OrderForm
        products={products}
        florists={florists}
        order={order}
        minDate={order.dueDate < now ? order.dueDate : now}
      />
    </>
  );
}
