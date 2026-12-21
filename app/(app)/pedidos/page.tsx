import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { StatusBadge } from "@/components/status-badge";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { addDays, formatDate, formatMoney, today } from "@/lib/format";
import { FULFILMENT_LABELS, STATUS_LABELS, TIME_SLOT_LABELS } from "@/lib/orders/labels";
import { listOrders, type OrderFilters } from "@/lib/orders/repository";
import { FULFILMENT_TYPES, ORDER_STATUSES, type OrderSummary } from "@/lib/orders/types";

export const metadata: Metadata = { title: "Lista" };

const STATUS_FILTERS = ["OPEN", "ALL", ...ORDER_STATUSES] as const;

export default async function OrdersPage({ searchParams }: PageProps<"/pedidos">) {
  await requireUser();
  const params = await searchParams;
  const text = (key: string) => (typeof params[key] === "string" ? params[key] : "");

  const filters = {
    query: text("q").slice(0, 100),
    dueDate: /^20\d{2}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(text("fecha")) ? text("fecha") : "",
    status: STATUS_FILTERS.find((status) => status === text("estado")) ?? "OPEN",
    fulfilmentType: FULFILMENT_TYPES.find((type) => type === text("entrega")),
  } satisfies OrderFilters;

  const { orders, hasMore } = await listOrders(db(), filters);
  const days = Map.groupBy(orders, (order) => order.dueDate);
  const now = today();
  const filtered = filters.query || filters.dueDate || filters.status !== "OPEN" || filters.fulfilmentType;

  const dateLink = (date: string) => {
    const query = new URLSearchParams();
    if (filters.query) query.set("q", filters.query);
    if (date) query.set("fecha", date);
    if (filters.status !== "OPEN") query.set("estado", filters.status);
    if (filters.fulfilmentType) query.set("entrega", filters.fulfilmentType);
    return `/pedidos?${query}`;
  };

  return (
    <>
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-bold">Pedidos</h1>
        <Link href="/pedidos/nuevo" className="btn btn-primary">
          Nuevo pedido
        </Link>
      </div>

      <Form action="/pedidos" key={JSON.stringify(filters)} className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="col-span-2 flex gap-2 sm:col-span-4">
          <input
            type="search"
            name="q"
            aria-label="Buscar pedidos"
            placeholder="Nombre, teléfono, número o flores"
            defaultValue={filters.query}
            className="field"
          />
          <button className="btn btn-secondary">Buscar</button>
        </div>
        <label className="text-sm font-semibold">
          Fecha
          <input type="date" name="fecha" defaultValue={filters.dueDate} className="field mt-1 font-normal" />
        </label>
        <label className="text-sm font-semibold">
          Estado
          <select name="estado" defaultValue={filters.status} className="field mt-1 font-normal">
            <option value="OPEN">Sin terminar</option>
            <option value="ALL">Todos</option>
            {ORDER_STATUSES.map((status) => (
              <option key={status} value={status}>
                {STATUS_LABELS[status]}
              </option>
            ))}
          </select>
        </label>
        <label className="col-span-2 text-sm font-semibold">
          Entrega
          <select name="entrega" defaultValue={filters.fulfilmentType ?? ""} className="field mt-1 font-normal">
            <option value="">Recogida y domicilio</option>
            {FULFILMENT_TYPES.map((type) => (
              <option key={type} value={type}>
                {FULFILMENT_LABELS[type]}
              </option>
            ))}
          </select>
        </label>
      </Form>

      <nav aria-label="Fechas rápidas" className="mt-3 flex flex-wrap gap-2">
        {[
          { label: "Hoy", date: now },
          { label: "Mañana", date: addDays(now, 1) },
          { label: "Todas las fechas", date: "" },
        ].map(({ label, date }) => (
          <Link
            key={label}
            href={dateLink(date)}
            aria-current={filters.dueDate === date ? "true" : undefined}
            className="flex min-h-11 items-center rounded-md border border-rule bg-sheet px-3 aria-[current]:border-brand aria-[current]:bg-band aria-[current]:font-semibold"
          >
            {label}
          </Link>
        ))}
      </nav>

      {orders.length === 0 ? (
        <div className="mt-8 border-y border-rule py-8">
          <p className="text-lg font-semibold">
            {filtered ? "Ningún pedido coincide con la búsqueda" : "No hay pedidos sin terminar"}
          </p>
          {filtered && (
            <Link href="/pedidos" className="mt-2 inline-block py-2 text-brand underline underline-offset-4">
              Quitar los filtros
            </Link>
          )}
        </div>
      ) : (
        [...days].map(([date, dayOrders]) => (
          <section key={date} className="mt-7" aria-labelledby={`day-${date}`}>
            <h2 id={`day-${date}`} className="flex flex-wrap items-baseline gap-x-3 text-lg font-bold">
              {formatDate(date)}
              <span className="text-base font-normal text-soft">
                {dayOrders.length} {dayOrders.length === 1 ? "pedido" : "pedidos"}
              </span>
            </h2>
            <ul className="mt-2 divide-y divide-rule rounded-md border border-rule bg-sheet">
              {dayOrders.map((order) => (
                <OrderRow key={order.id} order={order} />
              ))}
            </ul>
          </section>
        ))
      )}
      {hasMore && (
        <p className="mt-5 font-semibold">
          Se muestran los primeros {orders.length} pedidos. Elige una fecha para ver el resto.
        </p>
      )}
    </>
  );
}

function OrderRow({ order }: { order: OrderSummary }) {
  const details = [
    order.fulfilmentType === "DELIVERY" && FULFILMENT_LABELS.DELIVERY,
    order.timeSlot && TIME_SLOT_LABELS[order.timeSlot],
    order.totalPrice !== null && formatMoney(order.totalPrice),
  ].filter(Boolean);

  return (
    <li>
      <Link
        href={`/pedidos/${order.id}`}
        prefetch={false}
        className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-0.5 px-4 py-3 hover:bg-band/50 sm:grid-cols-[1fr_1fr_9rem]"
      >
        <div className="min-w-0">
          <p className="truncate text-lg font-semibold">{order.customerName}</p>
          <p className="text-soft">
            {order.customerPhone} · {order.orderNumber}
          </p>
        </div>
        <div className="order-last col-span-2 min-w-0 sm:order-none sm:col-span-1">
          <p>{order.summary}</p>
          {details.length > 0 && <p className="text-soft">{details.join(" · ")}</p>}
          {order.requestedFlorists && <p className="font-semibold">Lo hace: {order.requestedFlorists}</p>}
          {order.waitingForContainer && <p className="font-semibold text-alert">Falta que traiga la jardinera</p>}
        </div>
        <div className="text-right">
          <StatusBadge status={order.status} />
        </div>
      </Link>
    </li>
  );
}
