import { randomUUID } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import postgres, { type Sql } from "postgres";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { addDays, today } from "@/lib/format";
import {
  changeStatus,
  createOrder,
  getOrder,
  listFlorists,
  listOrders,
  listProducts,
  updateOrder,
  type OrderFilters,
} from "@/lib/orders/repository";
import { orderSchema, type OrderFormValues } from "@/lib/orders/schema";
import { orderForm } from "./fixtures";

const url = process.env.TEST_DATABASE_URL;
const userId = "00000000-0000-4000-8000-0000000000aa";

describe.skipIf(!url)("orders in the database", () => {
  let sql: Sql;
  let productId: string;

  const input = (change: Partial<OrderFormValues> = {}) => orderSchema.parse({ ...orderForm(productId), ...change });
  const create = async (change: Partial<OrderFormValues> = {}, idempotencyKey: string = randomUUID()) => {
    const result = await createOrder(sql, input(change), { idempotencyKey, userId });
    if (result.kind !== "saved") throw new Error(result.kind);
    return (await getOrder(sql, result.id))!;
  };
  const find = async (filters: OrderFilters) => (await listOrders(sql, filters)).orders.map((order) => order.id);

  beforeAll(async () => {
    if (!new URL(url!).pathname.endsWith("_test")) throw new Error("TEST_DATABASE_URL must name a *_test database");
    sql = postgres(url!, { prepare: false, onnotice: () => {} });
    await sql.unsafe(`
      drop schema public cascade; create schema public;
      create schema if not exists auth;
      create table if not exists auth.users (id uuid primary key);`);
    await sql`insert into auth.users values (${userId}) on conflict do nothing`;
    for (const file of readdirSync("supabase/migrations").sort()) {
      await sql.unsafe(readFileSync(`supabase/migrations/${file}`, "utf8"));
    }
    productId = (await listProducts(sql))[0].id;
  });
  beforeEach(async () => {
    await sql`truncate public.orders, public.order_lines, public.customers, public.order_counters`;
  });
  afterAll(() => sql?.end());

  it("saves an order and reads it back", async () => {
    const order = await create();
    expect(order).toMatchObject({
      orderNumber: `ORD-${today().slice(0, 4)}-001`,
      status: "CREATED",
      customerName: "María López",
      totalPrice: null,
      lines: [{ productName: "Jardinera", quantity: 1, nichePosition: "1º", unitPrice: null }],
    });
  });

  it("gives every simultaneous order its own number", async () => {
    const orders = await Promise.all(Array.from({ length: 20 }, () => create()));
    expect(new Set(orders.map((order) => order.orderNumber)).size).toBe(20);
  });

  it("does not duplicate an order that is sent twice", async () => {
    const key = randomUUID();
    const [first, second] = await Promise.all([create({}, key), create({}, key)]);
    expect(second.id).toBe(first.id);
    expect(await createOrder(sql, input({ notes: "otra cosa" }), { idempotencyKey: key, userId })).toEqual({
      kind: "already-saved",
      id: first.id,
      orderNumber: first.orderNumber,
    });
    expect(await find({ status: "ALL" })).toHaveLength(1);
  });

  it("defaults the total to the sum of the lines", async () => {
    const line = orderForm(productId).lines[0];
    const lines = [{ ...line, quantity: "2", unitPrice: "12,50" }];
    expect((await create({ lines })).totalPrice).toBe("25.00");
    expect((await create({ lines, totalPrice: "20" })).totalPrice).toBe("20.00");
  });

  it("rejects past dates, except when the date does not change", async () => {
    const past = addDays(today(), -1);
    const result = await createOrder(sql, input({ dueDate: past }), { idempotencyKey: randomUUID(), userId });
    expect(result.kind).toBe("past-date");

    const order = await create();
    expect(await updateOrder(sql, order.id, 1, input({ dueDate: past }))).toBe("past-date");
    await sql`update public.orders set due_date = ${past}::date where id = ${order.id}`;
    expect(await updateOrder(sql, order.id, 1, input({ dueDate: past, notes: "tarde" }))).toBe("saved");
  });

  it("does not let one edit overwrite another", async () => {
    const order = await create();
    const results = await Promise.all([
      updateOrder(sql, order.id, order.version, input({ notes: "A" })),
      updateOrder(sql, order.id, order.version, input({ notes: "B" })),
    ]);
    expect(results.sort()).toEqual(["conflict", "saved"]);
  });

  it("changes a customer only in the edited order", async () => {
    const [first, second] = [await create(), await create()];
    await updateOrder(sql, second.id, 1, input({ customerName: "Ana Pérez" }));
    expect((await getOrder(sql, first.id))!.customerName).toBe("María López");
    expect((await getOrder(sql, second.id))!.customerName).toBe("Ana Pérez");
  });

  it("follows the status steps and closes the order", async () => {
    const { id } = await create();
    expect(await changeStatus(sql, id, "CREATED", "READY")).toBe("not-allowed");
    expect(await changeStatus(sql, id, "CREATED", "IN_PROGRESS")).toBe("saved");
    expect(await changeStatus(sql, id, "CREATED", "IN_PROGRESS")).toBe("conflict");
    expect(await changeStatus(sql, id, "IN_PROGRESS", "READY")).toBe("saved");
    expect(await changeStatus(sql, id, "READY", "COLLECTED")).toBe("saved");
    expect(await updateOrder(sql, id, 4, input())).toBe("closed");
    expect(await find({})).toEqual([]);
    expect(await find({ status: "COLLECTED" })).toEqual([id]);
  });

  it("keeps who makes each line, finds it and suggests the name once", async () => {
    const line = orderForm(productId).lines[0];
    const lines = [{ ...line, requestedFlorist: " Lucía " }, line];
    const order = await create({ lines });
    await create({ lines: [{ ...line, requestedFlorist: "lucia" }], customerName: "Ana Pérez" });
    await create();
    expect(order.lines.map((saved) => saved.requestedFlorist)).toEqual(["Lucía", null]);
    expect(await find({ query: "lucia" })).toHaveLength(2);
    expect((await listOrders(sql, { query: "maría lucia" })).orders[0].requestedFlorists).toBe("Lucía");
    expect(await listFlorists(sql)).toHaveLength(1);
  });

  it("searches without accents and combines filters", async () => {
    const maria = await create();
    const ana = await create({
      customerName: "Ana Pérez",
      customerPhone: "611222333",
      fulfilmentType: "DELIVERY",
      deliveryAddress: "Calle Falsa 1",
    });
    expect(await find({ query: "maria" })).toEqual([maria.id]);
    expect(await find({ query: "PEREZ clavel" })).toEqual([ana.id]);
    expect(await find({ query: "611 22 23" })).toEqual([ana.id]);
    expect(await find({ query: ana.orderNumber })).toEqual([ana.id]);
    expect(await find({ query: "100%" })).toEqual([]);
    expect(await find({ query: "clavel", fulfilmentType: "PICKUP", dueDate: maria.dueDate })).toEqual([maria.id]);
    expect(await find({ dueDate: today() })).toEqual([]);
  });
});
