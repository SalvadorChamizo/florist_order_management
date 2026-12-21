import { describe, expect, it } from "vitest";
import { addDays, parseMoney, sumLines, today } from "@/lib/format";
import { orderSchema, toFieldErrors, type OrderFormValues } from "@/lib/orders/schema";
import { canTransition, nextStatus } from "@/lib/orders/status";
import { searchTerms } from "@/lib/orders/repository";
import { orderForm } from "./fixtures";

const errorsOf = (change: Partial<OrderFormValues>) => {
  const result = orderSchema.safeParse({ ...orderForm(), ...change });
  return result.success ? {} : toFieldErrors(result.error);
};

describe("order form", () => {
  it("accepts an order without prices", () => {
    expect(orderSchema.parse(orderForm()).totalPrice).toBeNull();
  });

  it("normalises phones", () => {
    expect(orderSchema.parse({ ...orderForm(), customerPhone: "+34 600 12 31 23" }).customerPhone).toBe("600123123");
  });

  it("points at each wrong field", () => {
    const lines = [{ ...orderForm().lines[0], quantity: "0", unitPrice: "abc" }];
    expect(Object.keys(errorsOf({ customerName: " ", dueDate: "2027-02-30", lines })).sort()).toEqual([
      "customerName",
      "dueDate",
      "lines.0.quantity",
      "lines.0.unitPrice",
    ]);
  });

  it("needs an address only for deliveries", () => {
    expect(errorsOf({ fulfilmentType: "DELIVERY" })).toHaveProperty("deliveryAddress");
    expect(orderSchema.parse({ ...orderForm(), deliveryAddress: "Calle Falsa 1" }).deliveryAddress).toBeNull();
  });

  it("needs at least one line", () => {
    expect(errorsOf({ lines: [] })).toHaveProperty("lines");
  });
});

describe("status changes", () => {
  it("ends as collected or delivered depending on the order", () => {
    expect(nextStatus("READY", "PICKUP")).toBe("COLLECTED");
    expect(nextStatus("READY", "DELIVERY")).toBe("DELIVERED");
    expect(canTransition("READY", "DELIVERED", "PICKUP")).toBe(false);
  });

  it("can go back one step but not skip steps or leave a final status", () => {
    expect(canTransition("READY", "IN_PROGRESS", "PICKUP")).toBe(true);
    expect(canTransition("CREATED", "READY", "PICKUP")).toBe(false);
    expect(canTransition("COLLECTED", "READY", "PICKUP")).toBe(false);
    expect(canTransition("CANCELED", "CREATED", "PICKUP")).toBe(false);
  });
});

describe("money and dates", () => {
  it("reads Spanish prices", () => {
    expect(parseMoney("45,5")).toBe("45.50");
    expect(parseMoney("45 €")).toBe("45.00");
    expect(parseMoney("1.234,50")).toBeNull();
    expect(parseMoney("-3")).toBeNull();
  });

  it("sums in cents and only when every line has a price", () => {
    expect(sumLines([{ quantity: 3, unitPrice: "0.10" }])).toBe("0.30");
    expect(sumLines([{ quantity: 1, unitPrice: "5.00" }, { quantity: 1, unitPrice: null }])).toBeNull();
  });

  it("uses the shop's time zone", () => {
    expect(today(new Date("2027-10-31T23:30:00Z"))).toBe("2027-11-01");
    expect(addDays("2027-10-31", 1)).toBe("2027-11-01");
  });
});

describe("search terms", () => {
  it("joins a phone typed with spaces and splits words", () => {
    expect(searchTerms("600 12 31")).toEqual(["6001231"]);
    expect(searchTerms("maría clavel")).toEqual(["maría", "clavel"]);
    expect(searchTerms("2027-001")).toEqual(["2027-001"]);
  });
});
