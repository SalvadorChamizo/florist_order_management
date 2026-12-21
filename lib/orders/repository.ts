import { createHash } from "node:crypto";
import type { Sql, TransactionSql } from "postgres";
import { sumLines, today } from "../format";
import { normalizePhone, type OrderInput } from "./schema";
import { canTransition, OPEN_STATUSES } from "./status";
import type { FulfilmentType, Order, OrderStatus, OrderSummary, Product } from "./types";

export type OrderFilters = {
  query?: string;
  dueDate?: string;
  status?: OrderStatus | "OPEN" | "ALL";
  fulfilmentType?: FulfilmentType;
};

export type CreateResult =
  | { kind: "saved"; id: string }
  /** The form was already saved, but with different contents. */
  | { kind: "already-saved"; id: string; orderNumber: string }
  | { kind: "past-date" };

export type UpdateResult = "saved" | "conflict" | "closed" | "not-found" | "past-date";
export type StatusResult = "saved" | "conflict" | "not-allowed" | "not-found";

const PAGE_SIZE = 500;

export async function listProducts(sql: Sql): Promise<Product[]> {
  return sql<Product[]>`
    select id, name, base_price as "basePrice" from public.products
    where active order by sort_order, name`;
}

/** Names already used in orders, offered as suggestions so that they are written the same way. */
export async function listFlorists(sql: Sql): Promise<string[]> {
  const rows = await sql<{ name: string }[]>`
    select min(requested_florist) as name from public.order_lines
    where requested_florist is not null
    group by public.search_text(requested_florist) order by name limit 50`;
  return rows.map((row) => row.name);
}

/** A phone or number typed with spaces is one term; otherwise every word must match. */
export function searchTerms(query: string): string[] {
  const text = query.trim();
  if (/^\+?[\d\s.-]+$/.test(text) && /\d/.test(text) && !/^\d{4}-\d+$/.test(text)) {
    return [normalizePhone(text)];
  }
  return text.split(/\s+/).filter(Boolean);
}

export async function listOrders(
  sql: Sql,
  { query = "", dueDate, status = "OPEN", fulfilmentType }: OrderFilters,
): Promise<{ orders: OrderSummary[]; hasMore: boolean }> {
  const terms = searchTerms(query);
  const statuses = status === "OPEN" ? OPEN_STATUSES : status === "ALL" ? null : [status];

  const rows = await sql<OrderSummary[]>`
    select
      o.id, o.order_number as "orderNumber", o.status, o.fulfilment_type as "fulfilmentType",
      o.due_date::text as "dueDate", o.time_slot as "timeSlot",
      c.name as "customerName", c.phone_number as "customerPhone", o.total_price::text as "totalPrice",
      l.summary, l.waiting as "waitingForContainer", l.florists as "requestedFlorists"
    from public.orders o
    join public.customers c on c.id = o.customer_id
    cross join lateral (
      select
        string_agg(li.quantity || ' × ' || lower(p.name), ', ' order by li.position) as summary,
        bool_or(li.container_source = 'CUSTOMER' and not li.container_received) as waiting,
        string_agg(concat_ws(' ', p.name, li.description, li.requested_florist), ' ') as search,
        string_agg(distinct li.requested_florist, ', ') as florists
      from public.order_lines li join public.products p on p.id = li.product_id
      where li.order_id = o.id
    ) l
    where true
      ${statuses ? sql`and o.status in ${sql(statuses)}` : sql``}
      ${dueDate ? sql`and o.due_date = ${dueDate}::date` : sql``}
      ${fulfilmentType ? sql`and o.fulfilment_type = ${fulfilmentType}` : sql``}
      and not exists (
        select 1 from unnest(${terms}::text[]) as term
        where position(public.search_text(term) in public.search_text(
          concat_ws(' ', o.order_number, c.name, c.phone_number, l.search))) = 0)
    order by o.due_date, case o.time_slot when 'MORNING' then 0 when 'AFTERNOON' then 1 else 2 end, o.created_at
    limit ${PAGE_SIZE + 1}`;

  return { orders: rows.slice(0, PAGE_SIZE), hasMore: rows.length > PAGE_SIZE };
}

export async function getOrder(sql: Sql, id: string): Promise<Order | null> {
  const [order] = await sql<Order[]>`
    select
      o.id, o.order_number as "orderNumber", o.version, o.status, o.fulfilment_type as "fulfilmentType",
      o.due_date::text as "dueDate", o.time_slot as "timeSlot",
      c.name as "customerName", c.phone_number as "customerPhone", c.email as "customerEmail",
      o.delivery_address as "deliveryAddress", o.recipient_name as "recipientName",
      o.recipient_phone as "recipientPhone", o.total_price::text as "totalPrice", o.notes,
      (
        select json_agg(json_build_object(
          'id', li.id, 'productId', p.id, 'productName', p.name, 'quantity', li.quantity,
          'description', li.description, 'size', li.size, 'nichePosition', li.niche_position,
          'requestedFlorist', li.requested_florist,
          'containerSource', li.container_source, 'containerReceived', li.container_received,
          'unitPrice', li.unit_price::text) order by li.position)
        from public.order_lines li join public.products p on p.id = li.product_id
        where li.order_id = o.id
      ) as lines
    from public.orders o join public.customers c on c.id = o.customer_id
    where o.id = ${id}`;
  return order ?? null;
}

export async function createOrder(
  sql: Sql,
  input: OrderInput,
  { idempotencyKey, userId }: { idempotencyKey: string; userId: string },
): Promise<CreateResult> {
  const requestHash = createHash("sha256").update(JSON.stringify(input)).digest("hex");

  return sql.begin(async (tx): Promise<CreateResult> => {
    // Two simultaneous submissions of the same form wait for each other here.
    await tx`select pg_advisory_xact_lock(hashtextextended(${idempotencyKey}, 0))`;
    const [existing] = await tx<{ id: string; orderNumber: string; requestHash: string }[]>`
      select id, order_number as "orderNumber", request_hash as "requestHash"
      from public.orders where idempotency_key = ${idempotencyKey}`;
    if (existing) {
      return existing.requestHash === requestHash
        ? { kind: "saved", id: existing.id }
        : { kind: "already-saved", id: existing.id, orderNumber: existing.orderNumber };
    }
    if (input.dueDate < today()) return { kind: "past-date" };

    const customerId = await findOrCreateCustomer(tx, input);
    const year = Number(today().slice(0, 4));
    const [counter] = await tx<{ lastNumber: number }[]>`
      insert into public.order_counters as c (year, last_number) values (${year}, 1)
      on conflict (year) do update set last_number = c.last_number + 1
      returning last_number as "lastNumber"`;
    const orderNumber = `ORD-${year}-${String(counter.lastNumber).padStart(3, "0")}`;

    const [order] = await tx<{ id: string }[]>`
      insert into public.orders ${tx({
        order_number: orderNumber,
        idempotency_key: idempotencyKey,
        request_hash: requestHash,
        created_by: userId,
        ...orderColumns(input, customerId),
      })} returning id`;
    await insertLines(tx, order.id, input);
    return { kind: "saved", id: order.id };
  });
}

export async function updateOrder(
  sql: Sql,
  id: string,
  version: number,
  input: OrderInput,
): Promise<UpdateResult> {
  return sql.begin(async (tx): Promise<UpdateResult> => {
    const [current] = await tx<{ version: number; status: OrderStatus; dueDate: string }[]>`
      select version, status, due_date::text as "dueDate" from public.orders where id = ${id} for update`;
    if (!current) return "not-found";
    if (!OPEN_STATUSES.includes(current.status)) return "closed";
    if (current.version !== version) return "conflict";
    // An overdue order can still be corrected without moving its date.
    if (input.dueDate !== current.dueDate && input.dueDate < today()) return "past-date";

    const customerId = await findOrCreateCustomer(tx, input);
    await tx`
      update public.orders
      set ${tx(orderColumns(input, customerId))}, version = version + 1, updated_at = now()
      where id = ${id}`;
    await tx`delete from public.order_lines where order_id = ${id}`;
    await insertLines(tx, id, input);
    return "saved";
  });
}

export async function changeStatus(
  sql: Sql,
  id: string,
  from: OrderStatus,
  to: OrderStatus,
): Promise<StatusResult> {
  return sql.begin(async (tx): Promise<StatusResult> => {
    const [order] = await tx<{ status: OrderStatus; fulfilmentType: FulfilmentType }[]>`
      select status, fulfilment_type as "fulfilmentType" from public.orders where id = ${id} for update`;
    if (!order) return "not-found";
    if (order.status !== from) return "conflict";
    if (!canTransition(from, to, order.fulfilmentType)) return "not-allowed";
    await tx`
      update public.orders set status = ${to}, version = version + 1, updated_at = now() where id = ${id}`;
    return "saved";
  });
}

/**
 * Reuses a customer only when both name and phone match. Relatives can share a
 * phone, and changing a customer here would alter their other orders.
 */
async function findOrCreateCustomer(tx: TransactionSql, input: OrderInput): Promise<string> {
  const [existing] = await tx<{ id: string }[]>`
    select id from public.customers
    where phone_number = ${input.customerPhone}
      and public.search_text(name) = public.search_text(${input.customerName}::text)
      and email is not distinct from ${input.customerEmail}::text
    order by created_at limit 1`;
  if (existing) return existing.id;

  const [created] = await tx<{ id: string }[]>`
    insert into public.customers (name, phone_number, email)
    values (${input.customerName}, ${input.customerPhone}, ${input.customerEmail}) returning id`;
  return created.id;
}

function orderColumns(input: OrderInput, customerId: string) {
  return {
    customer_id: customerId,
    fulfilment_type: input.fulfilmentType,
    due_date: input.dueDate,
    time_slot: input.timeSlot,
    delivery_address: input.deliveryAddress,
    recipient_name: input.recipientName,
    recipient_phone: input.recipientPhone,
    total_price: input.totalPrice ?? sumLines(input.lines),
    notes: input.notes,
  };
}

async function insertLines(tx: TransactionSql, orderId: string, input: OrderInput) {
  const rows = input.lines.map((line, position) => ({
    order_id: orderId,
    position,
    product_id: line.productId,
    quantity: line.quantity,
    description: line.description,
    size: line.size,
    niche_position: line.nichePosition,
    requested_florist: line.requestedFlorist,
    container_source: line.containerSource,
    container_received: line.containerReceived,
    unit_price: line.unitPrice,
  }));
  await tx`insert into public.order_lines ${tx(rows)}`;
}
