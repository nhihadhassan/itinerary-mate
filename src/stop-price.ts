import type { Entry, Trip } from "./domain.ts";

export type StopPrice = {
  kind: "estimate" | "confirmed" | "free";
  currency: string;
  basis: "person" | "group";
  people: number;
  min?: number;
  max?: number;
  amount?: number;
  // One unit of currency expressed in budget currency; observed indicates an official daily rate.
  conversion?: { currency: string; rate: number; observed?: string };
};

const number = (value: unknown): value is number =>
  typeof value === "number" &&
  Number.isFinite(value) &&
  value >= 0 &&
  value <= 100000000;
const currency = (value: unknown): value is string =>
  typeof value === "string" && /^[A-Z]{3}$/.test(value);

export function validStopPrice(value: unknown): value is StopPrice {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const p = value as StopPrice;
  if (
    Object.keys(p).some(
      (k) =>
        ![
          "kind",
          "currency",
          "basis",
          "people",
          "min",
          "max",
          "amount",
          "conversion",
        ].includes(k),
    ) ||
    !currency(p.currency) ||
    !["person", "group"].includes(p.basis) ||
    !Number.isInteger(p.people) ||
    p.people < 1 ||
    p.people > 1000
  )
    return false;
  if (
    p.conversion !== undefined &&
    (!p.conversion ||
      Object.keys(p.conversion).some(
        (k) => !["currency", "rate", "observed"].includes(k),
      ) ||
      !currency(p.conversion.currency) ||
      !number(p.conversion.rate) ||
      p.conversion.rate <= 0 ||
      (p.conversion.observed !== undefined &&
        (typeof p.conversion.observed !== "string" ||
          !/^\d{4}-\d{2}-\d{2}$/.test(p.conversion.observed))))
  )
    return false;
  if (p.kind === "estimate")
    return (
      number(p.min) && number(p.max) && p.min <= p.max && p.amount === undefined
    );
  if (p.kind === "confirmed")
    return number(p.amount) && p.min === undefined && p.max === undefined;
  return (
    p.kind === "free" &&
    p.amount === undefined &&
    p.min === undefined &&
    p.max === undefined
  );
}

export function priceRange(
  price: StopPrice,
  currency = price.currency,
): [number, number] | undefined {
  if (price.kind === "free") return [0, 0];
  const factor =
    (price.basis === "person" ? price.people : 1) *
    (currency === price.currency
      ? 1
      : price.conversion?.currency === currency
        ? price.conversion.rate
        : 0);
  if (!factor) return;
  return price.kind === "estimate"
    ? [price.min! * factor, price.max! * factor]
    : [price.amount! * factor, price.amount! * factor];
}

export function priceLabel(price: StopPrice) {
  if (price.kind === "free") return "Free";
  const format = (n: number) =>
    new Intl.NumberFormat("en", { maximumFractionDigits: 2 }).format(n);
  const amount =
    price.kind === "estimate"
      ? format(price.min!) + "–" + format(price.max!)
      : format(price.amount!);
  return (
    price.currency +
    " " +
    amount +
    (price.kind === "estimate" ? " est." : " confirmed") +
    (price.basis === "person" ? " / person" : " / group")
  );
}

export function stopCategory(entry: Entry) {
  const text = entry.title + " " + (entry.idea?.category || "");
  if (/flight|airline/i.test(text)) return "Flights" as const;
  if (/hotel|lodging|accommodation|airbnb/i.test(text))
    return "Accommodation" as const;
  if (/tour|transfer|train|ticket|museum|landmark|attraction|boat/i.test(text))
    return "Transfers & tours" as const;
  return "Food & other" as const;
}

export function pricedStops(trip: Trip, linked: Set<string> = new Set()) {
  return trip.items.filter((e) => e.day > 0 && e.price && !linked.has(e.id));
}

// Broad, deliberately conservative budgeting allowances, not venue quotes.
// Only suggest ranges for categories and destinations with a defined allowance.
export function priceSuggestion(
  country: string,
  category: string,
): StopPrice | undefined {
  const local = country.toLowerCase();
  const food = /cafe|café|restaurant|food|dining|meal/i.test(category);
  const attraction = /museum|landmark|palace|attraction|sight|viewpoint/i.test(
    category,
  );
  if (!food && !attraction) return;
  const allowances: Record<
    string,
    [string, [number, number], [number, number]]
  > = {
    brazil: ["BRL", [30, 100], [20, 150]],
    morocco: ["MAD", [40, 150], [20, 150]],
    japan: ["JPY", [1000, 3500], [500, 3000]],
    portugal: ["EUR", [12, 35], [5, 30]],
    peru: ["PEN", [25, 80], [10, 90]],
  };
  const allowance = allowances[local];
  if (!allowance) return;
  const [min, max] = food ? allowance[1] : allowance[2];
  return {
    kind: "estimate",
    currency: allowance[0],
    basis: "person",
    people: 1,
    min,
    max,
  };
}
