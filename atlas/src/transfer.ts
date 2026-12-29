import { blank, cleanDate, days, isDate, type Trip } from "./domain.ts";
export function parseImport(raw: string): {
  trips: Trip[];
  saved: string[];
  archive?: string;
} {
  const input = JSON.parse(raw);
  if (input.version === 1 && Array.isArray(input.trips)) {
    if (new Set(input.trips.map((t: Trip) => t.id)).size !== input.trips.length)
      throw Error();
    for (const t of input.trips) {
      if (
        !Array.isArray(t.interests) ||
        t.interests.some((i: unknown) => typeof i !== "string") ||
        typeof t.pace !== "string" ||
        typeof t.zone !== "string" ||
        t.id === "sample" ||
        t.id === "new"
      )
        throw Error();
      if (
        typeof t.title !== "string" ||
        typeof t.id !== "string" ||
        !/^[\w-]+$/.test(t.id) ||
        !Array.isArray(t.items) ||
        !Array.isArray(t.stops) ||
        !t.stops.length ||
        !t.stops.every(
          (s: Trip["stops"][number]) =>
            typeof s.name === "string" &&
            Number.isInteger(s.nights) &&
            s.nights >= 0,
        ) ||
        days(t) > 366 ||
        typeof t.country !== "string" ||
        typeof t.date !== "string" ||
        (t.date !== "" && !isDate(t.date))
      )
        throw Error();
      new Intl.DateTimeFormat("en", { timeZone: t.zone });
      for (const i of t.items)
        if (
          (i.note != null && typeof i.note !== "string") ||
          !Number.isInteger(i.day) ||
          i.day < 0 ||
          i.day > days(t) ||
          ["id", "title", "time", "address"].some(
            (k) => typeof i[k] !== "string",
          )
        )
          throw Error();
    }
    if (
      !Array.isArray(input.saved) ||
      input.saved.some((s: unknown) => typeof s !== "string")
    )
      throw Error();
    return input;
  }
  const src = input["itinerary-mate-v2"] ?? input;
  let v = typeof src === "string" ? JSON.parse(src) : src;
  const old = input["september-japan-planner-v1"];
  if (v.version === 1 || old) {
    const j =
      v.version === 1 ? v : typeof old === "string" ? JSON.parse(old) : old;
    if (
      j?.version === 1 &&
      Array.isArray(j.activities) &&
      !v.trips?.["japan-2026"]
    )
      v = {
        version: 2,
        trips: {
          ...v.trips,
          "japan-2026": {
            ...j,
            title: "Japan Trip",
            startDate: "2026-09-01",
            endDate: "2026-09-30",
          },
        },
      };
  }
  if (v.version !== 2 || !v.trips) throw Error();
  const trips = Object.entries<any>(v.trips).map(([key, r]) => {
    const z: Record<string, string> = {
      "japan-2026": "Asia/Tokyo",
      "peru-2026": "America/Lima",
      "portugal-2026": "Europe/Lisbon",
    };
    if (!z[key] || !Array.isArray(r.activities) || typeof r.title !== "string")
      throw Error();
    const span =
      r.startDate && r.endDate
        ? 1 + (Date.parse(r.endDate) - Date.parse(r.startDate)) / 86400000
        : 1;
    const length = Math.max(
      span,
      1,
      ...r.activities.map((a: any) => Number(a.day) || 0),
    );
    if (
      !Number.isInteger(length) ||
      length > 366 ||
      (r.startDate && !Number.isFinite(Date.parse(r.startDate)))
    )
      throw Error();
    const t = blank(r.title, length, cleanDate(r.startDate), z[key]);
    t.id = "legacy-" + key;
    t.country = key[0].toUpperCase() + key.slice(1, -5);
    t.items = r.activities.map((a: any, i: number) => ({
      id: t.id + "-" + i,
      title: String(a.title || a.name || "Activity"),
      day: Number(a.day) || 0,
      address: String(a.address || a.city || ""),
      time: /^\d\d:\d\d$/.test(a.startTime || a.time)
        ? a.startTime || a.time
        : "",
      note: String(a.notes || ""),
    }));
    return t;
  });
  if (!trips.length) throw Error();
  return parseImport(
    JSON.stringify({ version: 1, trips, saved: [], archive: raw }),
  );
}

export type Check = {
  title: string;
  lines: string[];
  warnings: string[];
};
const money = (rows: any[], amount: string) => {
  const sums: Record<string, number> = {};
  for (const r of rows) {
    const value = Number(r?.[amount]);
    if (value)
      sums[r.currency] = (sums[r.currency] || 0) + Math.round(value * 100);
  }
  return Object.entries(sums)
    .map(([c, v]) => c + " " + (v / 100).toFixed(2))
    .join(", ");
};
// Reads totals straight from an original export, to compare with the old app.
export function reconciliation(raw: string): Check[] {
  const input = JSON.parse(raw);
  const src = input["itinerary-mate-v2"] ?? input;
  const v = typeof src === "string" ? JSON.parse(src) : src;
  if (v.version !== 2 || !v.trips) return [];
  return Object.values<any>(v.trips).map((r) => {
    const lines: string[] = [],
      warnings: string[] = [];
    const list = (k: string) => (Array.isArray(r[k]) ? r[k] : []);
    const activities = list("activities");
    lines.push(activities.length + " activities");
    const planned = money(activities, "estimatedCost");
    if (planned) lines.push("Planned costs: " + planned);
    const spent = r.actuals?.expenses;
    if (Array.isArray(spent) && spent.length) {
      lines.push(spent.length + " expenses: " + money(spent, "amount"));
      const cad =
        spent.reduce(
          (n: number, e: any) =>
            n + Math.round(Number(e.cadEquivalent || 0) * 100),
          0,
        ) / 100;
      const stated = Number(r.actuals.sourceTotalCad);
      lines.push("Spent, converted: CAD " + cad.toFixed(2));
      if (stated && Math.abs(stated - cad) >= 0.05)
        warnings.push(
          "Expenses add to CAD " +
            cad.toFixed(2) +
            " but the old app states CAD " +
            stated.toFixed(2),
        );
    }
    const extras = (["flights", "hotels", "attachments"] as const)
      .filter((k) => list(k).length)
      .map((k) => list(k).length + " " + k);
    if (extras.length || spent?.length)
      warnings.push(
        "Costs" +
          (extras.length ? ", " + extras.join(", ") : "") +
          " are kept in the original archive but not shown in Atlas.",
      );
    return { title: String(r.title), lines, warnings };
  });
}
