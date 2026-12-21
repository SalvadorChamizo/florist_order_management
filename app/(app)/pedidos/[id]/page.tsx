import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { StatusActions } from "@/components/status-actions";
import { StatusBadge } from "@/components/status-badge";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDate, formatMoney } from "@/lib/format";
import { FULFILMENT_LABELS, SIZE_LABELS, TIME_SLOT_LABELS } from "@/lib/orders/labels";
import { getOrder } from "@/lib/orders/repository";
import { isOpen } from "@/lib/orders/status";
import type { OrderLine } from "@/lib/orders/types";

export const metadata: Metadata = { title: "Pedido" };

export default async function OrderPage({ params }: PageProps<"/pedidos/[id]">) {
  await requireUser();
  const { id } = await params;
  const order = z.uuid().safeParse(id).success ? await getOrder(db(), id) : null;
  if (!order) notFound();

  return (
    <>
      <Link href="/pedidos" className="inline-block py-2 text-brand underline underline-offset-4">
        Volver a la lista
      </Link>

      <article className="mt-2 overflow-hidden rounded-md border border-rule bg-sheet">
        <header className="flex flex-wrap items-start justify-between gap-3 p-4">
          <div>
            <h1 className="text-2xl font-bold">{order.orderNumber}</h1>
            <p className="text-lg">
              {formatDate(order.dueDate)}
              {order.timeSlot && `, ${TIME_SLOT_LABELS[order.timeSlot].toLowerCase()}`}
            </p>
          </div>
          <StatusBadge status={order.status} />
        </header>

        <dl className="border-y border-rule [&>div]:grid [&>div]:grid-cols-[7rem_1fr] [&>div]:gap-3 [&>div]:px-4 [&>div]:py-2 [&>div+div]:border-t [&>div+div]:border-rule [&_dt]:text-soft">
          <div>
            <dt>Cliente</dt>
            <dd className="font-semibold">{order.customerName}</dd>
          </div>
          <div>
            <dt>Teléfono</dt>
            <dd>
              <a href={`tel:${order.customerPhone}`} className="text-brand underline underline-offset-4">
                {order.customerPhone}
              </a>
            </dd>
          </div>
          {order.customerEmail && (
            <div>
              <dt>Correo</dt>
              <dd className="break-words">{order.customerEmail}</dd>
            </div>
          )}
          <div>
            <dt>Entrega</dt>
            <dd>
              {FULFILMENT_LABELS[order.fulfilmentType]}
              {order.deliveryAddress && <span className="block whitespace-pre-line">{order.deliveryAddress}</span>}
              {(order.recipientName || order.recipientPhone) && (
                <span className="block">
                  Para {[order.recipientName, order.recipientPhone].filter(Boolean).join(", ")}
                </span>
              )}
            </dd>
          </div>
          {order.notes && (
            <div>
              <dt>Notas</dt>
              <dd className="whitespace-pre-line">{order.notes}</dd>
            </div>
          )}
        </dl>

        <table className="w-full text-left">
          <thead className="bg-band text-sm">
            <tr>
              <th scope="col" className="w-12 py-2 pl-4">
                Cant.
              </th>
              <th scope="col" className="px-3 py-2">
                Concepto
              </th>
              <th scope="col" className="py-2 pr-4 text-right">
                Importe
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-rule">
            {order.lines.map((line) => (
              <LineRow key={line.id} line={line} />
            ))}
          </tbody>
          <tfoot className="border-t border-rule bg-band">
            <tr>
              <th scope="row" colSpan={2} className="py-3 pl-4">
                Total
              </th>
              <td className="whitespace-nowrap py-3 pr-4 text-right text-lg font-bold">
                {order.totalPrice === null ? "Sin precio" : formatMoney(order.totalPrice)}
              </td>
            </tr>
          </tfoot>
        </table>
      </article>

      {isOpen(order.status) && (
        <div className="mt-5 space-y-3">
          <StatusActions key={order.status} id={order.id} status={order.status} fulfilment={order.fulfilmentType} />
          <Link href={`/pedidos/${order.id}/editar`} className="btn btn-secondary w-full sm:w-auto">
            Editar pedido
          </Link>
        </div>
      )}
    </>
  );
}

function LineRow({ line }: { line: OrderLine }) {
  const details = [line.size && SIZE_LABELS[line.size], line.nichePosition && `Nicho: ${line.nichePosition}`];
  return (
    <tr className="align-top">
      <td className="py-3 pl-4 text-lg font-bold">{line.quantity}</td>
      <td className="px-3 py-3">
        <p className="font-semibold">{line.productName}</p>
        {details.some(Boolean) && <p>{details.filter(Boolean).join(" · ")}</p>}
        {line.description && <p className="whitespace-pre-line">{line.description}</p>}
        {line.requestedFlorist && <p className="font-semibold">Lo hace {line.requestedFlorist}</p>}
        {line.containerSource === "CUSTOMER" &&
          (line.containerReceived ? (
            <p className="text-soft">Jardinera del cliente, ya en la tienda</p>
          ) : (
            <p className="font-semibold text-alert">Falta que traiga la jardinera</p>
          ))}
      </td>
      <td className="whitespace-nowrap py-3 pr-4 text-right">
        {line.unitPrice !== null && formatMoney(Number(line.unitPrice) * line.quantity)}
      </td>
    </tr>
  );
}
