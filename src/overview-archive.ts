import { type Trip } from "./domain.ts";
import { type Cost } from "./overview-model.ts";

function number(value: unknown): number | undefined {
  if (
    typeof value !== "number" &&
    !(typeof value === "string" && /^\d+(\.\d+)?$/.test(value))
  )
    return undefined;
  const amount = Number(value);
  return Number.isFinite(amount) && amount >= 0 && amount <= 1e9
    ? amount
    : undefined;
}
function category(label: unknown): Cost["category"] {
  const text = String(label || "").toLowerCase();
  if (/flight|airfare|airline/.test(text)) return "Flights";
  if (/accommodation|hotel|lodging|airbnb|stay/.test(text))
    return "Accommodation";
  if (/transfer|tour|transport|train|bus|taxi|ferry|activity|ticket/.test(text))
    return "Transfers & tours";
  return "Food & other";
}
// Read the preserved archive only for its original trip identity. Keep the
// original amount and currency, and only retain a supplied CAD equivalent.
export function archivedCostPreview(archive: string | undefined, trip: Trip) {
  const costs: Cost[] = [];
  let skipped = 0;
  if (!archive || !trip.id.startsWith("legacy-")) return { costs, skipped };
  try {
    const raw = JSON.parse(archive);
    const source = raw["itinerary-mate-v2"] ?? raw;
    const legacy = typeof source === "string" ? JSON.parse(source) : source;
    const record =
      legacy.version === 2 ? legacy.trips?.[trip.id.slice(7)] : undefined;
    if (!record) return { costs, skipped };
    function capture(row: any, index: number, actual: boolean) {
      const amount = number(actual ? row?.amount : row?.estimatedCost);
      if (amount === undefined) {
        if (actual || row?.estimatedCost != null) skipped++;
        return;
      }
      const currency =
        typeof row.currency === "string" ? row.currency.toUpperCase() : "";
      if (!/^[A-Z]{3}$/.test(currency)) {
        skipped++;
        return;
      }
      const id = "archive-" + (actual ? "expense" : "plan") + "-" + index;
      const label = String(
        row.title ||
          row.name ||
          row.description ||
          row.label ||
          "Archived " +
            (actual ? "expense" : "planned cost") +
            " " +
            (index + 1),
      )
        .trim()
        .slice(0, 180);
      const booking = actual
        ? undefined
        : trip.items.find((e) => e.id === trip.id + "-" + index)?.id;
      costs.push({
        id,
        label,
        category: category(row.category || label),
        currency,
        ...(actual
          ? { actual: amount, recordedCad: number(row.cadEquivalent) }
          : { planned: amount }),
        ...(typeof row.paid === "boolean" ? { paid: row.paid } : {}),
        ...(booking ? { booking } : {}),
      });
    }
    if (Array.isArray(record.activities))
      record.activities.forEach((row: unknown, i: number) =>
        capture(row, i, false),
      );
    if (Array.isArray(record.actuals?.expenses))
      record.actuals.expenses.forEach((row: unknown, i: number) =>
        capture(row, i, true),
      );
    return { costs, skipped };
  } catch {
    return { costs: [], skipped: 0 };
  }
}
