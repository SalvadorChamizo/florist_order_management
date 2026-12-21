const SHOP_TIME_ZONE = "Europe/Madrid";

/** Today in the shop as YYYY-MM-DD, whatever the server's time zone is. */
export function today(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: SHOP_TIME_ZONE }).format(now);
}

export function addDays(date: string, days: number): string {
  const result = new Date(`${date}T00:00:00Z`);
  result.setUTCDate(result.getUTCDate() + days);
  return result.toISOString().slice(0, 10);
}

export function formatDate(date: string): string {
  const text = new Intl.DateTimeFormat("es-ES", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${date}T00:00:00Z`));
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function formatMoney(amount: string | number): string {
  return new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" }).format(Number(amount));
}

/** Accepts "45", "45,5" and "45.50". Returns null when it is not a valid price. */
export function parseMoney(text: string): string | null {
  const value = text.trim().replace(/\s*€$/, "").replace(",", ".");
  return /^\d{1,8}(\.\d{1,2})?$/.test(value) ? Number(value).toFixed(2) : null;
}

/** Sums quantity × price in cents. Returns null unless every line has a price. */
export function sumLines(lines: { quantity: number; unitPrice: string | null }[]): string | null {
  let cents = 0;
  for (const { quantity, unitPrice } of lines) {
    if (unitPrice === null) return null;
    cents += quantity * Math.round(Number(unitPrice) * 100);
  }
  return lines.length > 0 ? (cents / 100).toFixed(2) : null;
}
