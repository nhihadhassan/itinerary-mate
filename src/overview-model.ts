import { same } from "./merge.ts";
import { current, days, isDate, type Trip } from "./domain.ts";
import { priceRange, pricedStops, stopCategory } from "./stop-price.ts";

export function tripStage(trip: Trip, now = new Date()) {
  if (!trip.date) return "undated";
  const day = current(trip, now);
  return day < 1 ? "upcoming" : day > days(trip) ? "past" : "active";
}

export const categories = [
  "Flights",
  "Accommodation",
  "Transfers & tours",
  "Food & other",
] as const;
export type Cost = {
  id: string;
  label: string;
  category: (typeof categories)[number];
  currency: string;
  planned?: number;
  actual?: number;
  paid?: boolean;
  recordedCad?: number;
  booking?: string;
};
export type Flight = {
  id: string;
  carrier: string;
  from: string;
  to: string;
  departure: string;
  arrival: string;
  departureZone: string;
  arrivalZone: string;
  booking?: string;
  leg: "Outbound" | "Connection" | "Return";
};
export type Packing = { id: string; name: string; packed: boolean };
export type Visa = {
  id: string;
  country: string;
  passport: string;
  source: string;
  checked: string;
  status: "Unchecked" | "Needs review" | "Reviewed";
  note: string;
};
export type PersonalPhrase = {
  local: string;
  english: string;
  group: number;
  pronunciation?: string;
};
export type TravelDetails = {
  budget?: number;
  currency: string;
  scope: string;
  costs: Cost[];
  flights: Flight[];
  packing: Packing[];
  visas: Visa[];
  locale?: string;
  destination?: string;
  position?: number;
  personalLanguage?: string;
  phrases: PersonalPhrase[];
};
export const emptyDetails = (): TravelDetails => ({
  currency: "CAD",
  scope: "",
  costs: [],
  flights: [],
  packing: [],
  visas: [],
  phrases: [],
});
export function totals(details: TravelDetails, actual: boolean) {
  const field = actual ? "actual" : "planned";
  const amountFor = (c: Cost) =>
    c.currency === details.currency
      ? c[field]
      : actual && details.currency === "CAD" && c.actual !== undefined
        ? c.recordedCad
        : undefined;
  const factor =
    10 **
    (new Intl.NumberFormat("en", {
      style: "currency",
      currency: details.currency,
    }).resolvedOptions().maximumFractionDigits ?? 2);
  const values = categories.map(
    (category) =>
      details.costs
        .filter((c) => c.category === category)
        .reduce((sum, c) => sum + Math.round((amountFor(c) ?? 0) * factor), 0) /
      factor,
  );
  return {
    values,
    total: values.reduce((a, b) => a + Math.round(b * factor), 0) / factor,
    partial: details.costs.some((c) => amountFor(c) === undefined),
  };
}
// Derived from the plan so editing, moving and undoing a stop update the budget.
export function plannedTotals(details: TravelDetails, trip: Trip) {
  const personal = totals(details, false);
  const linked = new Set(details.costs.filter(c => c.planned !== undefined && c.booking).map(c => c.booking!));
  const stops = pricedStops(trip, linked);
  const low = [...personal.values], high = [...personal.values];
  const otherCurrencies: Record<string, [number, number]> = {};
  let partial = personal.partial;
  const precision = new Intl.NumberFormat("en", { style: "currency", currency: details.currency }).resolvedOptions().maximumFractionDigits ?? 2;
  const factor = 10 ** precision;
  for (const entry of stops) {
    const price = entry.price!;
    const range = priceRange(price, details.currency);
    if (!range) {
      const original = priceRange(price)!;
      const previous = otherCurrencies[price.currency] || [0, 0];
      otherCurrencies[price.currency] = [previous[0] + original[0], previous[1] + original[1]];
      partial = true;
      continue;
    }
    const index = categories.indexOf(stopCategory(entry));
    low[index] += Math.round(range[0] * factor) / factor;
    high[index] += Math.round(range[1] * factor) / factor;
  }
  const sum = (rows: number[]) => rows.reduce((total, n) => total + Math.round(n * factor), 0) / factor;
  return { values: low, highValues: high, total: sum(low), maximum: sum(high), partial, otherCurrencies, stops };
}
// Government of Canada advisory index, checked 30 December 2026.
// Each linked advisory is written for Canadians; Canada uses IRCC's inbound guidance.
export function visaGuidance(country: string) {
  if (country === "Canada")
    return "https://www.canada.ca/en/immigration-refugees-citizenship/services/visit-canada.html";
  const slug = country.toLowerCase().replaceAll(" ", "-");
  if (
    [
      "japan",
      "peru",
      "portugal",
      "vietnam",
      "slovenia",
      "italy",
      "morocco",
      "iceland",
      "thailand",
      "brazil",
      "spain",
      "mexico",
      "greece",
      "colombia",
      "south-korea",
      "indonesia",
    ].includes(slug)
  )
    return "https://travel.gc.ca/destinations/" + slug;
  return "https://travel.gc.ca/travelling/advisories";
}
export function overnightOffset(flight: Flight) {
  if (!flight.departure || !flight.arrival) return undefined;
  return (
    (Date.parse(flight.arrival.slice(0, 10)) -
      Date.parse(flight.departure.slice(0, 10))) /
    86400000
  );
}

function mergeRows<T extends { id: string }>(
  base: T[],
  local: T[],
  remote: T[],
) {
  const rows = new Map<string, T>();
  let conflict = false;
  const ids = new Set([...base, ...local, ...remote].map((r) => r.id));
  for (const id of ids) {
    const before = base.find((r) => r.id === id),
      mine = local.find((r) => r.id === id),
      other = remote.find((r) => r.id === id);
    if (same(before, mine)) {
      if (other) rows.set(id, other);
      continue;
    }
    if (!same(before, other) && !same(mine, other)) conflict = true;
    if (mine) rows.set(id, mine);
  }
  return { rows: [...rows.values()], conflict };
}

export function mergeDetails(
  base: TravelDetails,
  local: TravelDetails,
  remote: TravelDetails,
) {
  const output = { ...remote };
  const equal = same;
  let conflict = false;
  for (const key of Object.keys({
    ...base,
    ...local,
    ...remote,
  }) as (keyof TravelDetails)[]) {
    if (equal(base[key], local[key])) continue;
    if (!equal(base[key], remote[key]) && !equal(local[key], remote[key])) {
      if (
        key === "costs" ||
        key === "flights" ||
        key === "packing" ||
        key === "visas"
      ) {
        const merged = mergeRows(
          base[key] as { id: string }[],
          local[key] as { id: string }[],
          remote[key] as { id: string }[],
        );
        Object.assign(output, { [key]: merged.rows });
        conflict ||= merged.conflict;
        continue;
      }
      conflict = true;
    }
    Object.assign(output, { [key]: local[key] });
  }
  return { data: output, conflict };
}

export function validateDetails(input: unknown): input is TravelDetails {
  if (!input || typeof input !== "object" || Array.isArray(input)) return false;
  const data = input as TravelDetails;
  try {
    if (new TextEncoder().encode(JSON.stringify(data)).length > 128000)
      return false;
  } catch {
    return false;
  }
  const str = (v: unknown) => typeof v === "string" && v.length <= 2000;
  const id = (v: unknown) => typeof v === "string" && /^[\w-]{1,120}$/.test(v);
  const currency = (v: unknown) =>
    typeof v === "string" && /^[A-Z]{3}$/.test(v);
  const amt = (v: unknown) =>
    v === undefined ||
    (typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 1e9);
  const validDateTime = (v: unknown) =>
    v === "" ||
    (typeof v === "string" &&
      isDate(v.slice(0, 10)) &&
      (v.length === 10 ||
        /^\d{4}-\d\d-\d\dT(?:[01]\d|2[0-3]):[0-5]\d$/.test(v)));
  const zone = (v: unknown) => {
    if (v === "") return true;
    if (typeof v !== "string") return false;
    try {
      new Intl.DateTimeFormat("en", { timeZone: v });
      return true;
    } catch {
      return false;
    }
  };
  const rows = (v: unknown, check: (row: any) => boolean) =>
    Array.isArray(v) &&
    v.length <= 500 &&
    v.every((r) => r && typeof r === "object" && check(r));
  const distinct = (v: { id: string }[]) =>
    new Set(v.map((r) => r.id)).size === v.length;
  const keys = (v: object, allow: string[]) =>
    Object.keys(v).every((k) => allow.includes(k));
  return (
    keys(data, [
      "budget",
      "currency",
      "scope",
      "costs",
      "flights",
      "packing",
      "visas",
      "locale",
      "destination",
      "position",
      "personalLanguage",
      "phrases",
    ]) &&
    currency(data.currency) &&
    str(data.scope) &&
    amt(data.budget) &&
    (data.personalLanguage === undefined || str(data.personalLanguage)) &&
    (data.locale === undefined || str(data.locale)) &&
    (data.destination === undefined || str(data.destination)) &&
    (data.position === undefined ||
      (Number.isInteger(data.position) &&
        data.position >= 0 &&
        data.position < 500)) &&
    rows(
      data.costs,
      (c) =>
        keys(c, [
          "id",
          "label",
          "category",
          "currency",
          "planned",
          "actual",
          "paid",
          "recordedCad",
          "booking",
        ]) &&
        id(c.id) &&
        str(c.label) &&
        categories.includes(c.category) &&
        currency(c.currency) &&
        amt(c.planned) &&
        amt(c.actual) &&
        (c.paid === undefined || typeof c.paid === "boolean") &&
        amt(c.recordedCad) &&
        (c.recordedCad === undefined || c.actual !== undefined) &&
        (c.booking === undefined || id(c.booking)),
    ) &&
    distinct(data.costs) &&
    rows(
      data.flights,
      (f) =>
        keys(f, [
          "id",
          "carrier",
          "from",
          "to",
          "departure",
          "arrival",
          "departureZone",
          "arrivalZone",
          "booking",
          "leg",
        ]) &&
        id(f.id) &&
        [f.carrier, f.from, f.to].every(str) &&
        validDateTime(f.departure) &&
        validDateTime(f.arrival) &&
        zone(f.departureZone) &&
        zone(f.arrivalZone) &&
        ["Outbound", "Connection", "Return"].includes(f.leg) &&
        (f.booking === undefined || id(f.booking)),
    ) &&
    distinct(data.flights) &&
    rows(
      data.packing,
      (p) =>
        keys(p, ["id", "name", "packed"]) &&
        id(p.id) &&
        str(p.name) &&
        typeof p.packed === "boolean",
    ) &&
    distinct(data.packing) &&
    rows(
      data.visas,
      (v) =>
        keys(v, [
          "id",
          "country",
          "passport",
          "source",
          "checked",
          "status",
          "note",
        ]) &&
        id(v.id) &&
        [v.country, v.passport, v.source, v.checked, v.note].every(str) &&
        (!v.source || v.source.startsWith("https://")) &&
        (!v.checked || isDate(v.checked)) &&
        ["Unchecked", "Needs review", "Reviewed"].includes(v.status) &&
        (v.status !== "Reviewed" ||
          Boolean(v.passport.trim() && v.source && v.checked)),
    ) &&
    distinct(data.visas) &&
    rows(
      data.phrases,
      (p) =>
        keys(p, ["local", "english", "group", "pronunciation"]) &&
        (p.pronunciation === undefined || str(p.pronunciation)) &&
        str(p.local) &&
        str(p.english) &&
        Number.isInteger(p.group) &&
        p.group >= 0 &&
        p.group < 4,
    )
  );
}
