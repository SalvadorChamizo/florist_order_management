import type { Metadata } from "next";
import { OrderForm } from "@/components/order-form";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { today } from "@/lib/format";
import { listProducts } from "@/lib/orders/repository";

export const metadata: Metadata = { title: "Nuevo pedido" };

export default async function NewOrderPage() {
  await requireUser();
  return (
    <>
      <h1 className="text-2xl font-bold">Nuevo pedido</h1>
      <OrderForm products={await listProducts(db())} minDate={today()} />
    </>
  );
}
