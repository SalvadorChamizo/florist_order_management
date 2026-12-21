import type { Metadata } from "next";
import { OrderForm } from "@/components/order-form";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { today } from "@/lib/format";
import { listFlorists, listProducts } from "@/lib/orders/repository";

export const metadata: Metadata = { title: "Nuevo pedido" };

export default async function NewOrderPage() {
  await requireUser();
  const [products, florists] = await Promise.all([listProducts(db()), listFlorists(db())]);
  return (
    <>
      <h1 className="text-2xl font-bold">Nuevo pedido</h1>
      <OrderForm products={products} florists={florists} minDate={today()} />
    </>
  );
}
