import { validPlacePhoto } from "./place-photo.ts";
import { validStopPrice } from "./stop-price.ts";
import { validTourMap } from "./tour-map-model.ts";
import { validMapPoints, travelModes } from "./map-paths.ts";
import {
  blank,
  cleanDate,
  days,
  isDate,
  ideaPriorities,
  type Trip,
} from "./domain.ts";
export function parseImport(raw: string): {
  trips: Trip[];
  saved: string[];
  archive?: string;
} {
  const input = JSON.parse(raw);
  if (!input || typeof input !== "object" || Array.isArray(input))
    throw Error("Invalid backup");
  if (input.version === 1 && Array.isArray(input.trips)) {
    const strings = (v: unknown): v is string[] =>
      Array.isArray(v) && v.every((x) => typeof x === "string");
    const known = (value: object, keys: string[]) =>
      Object.keys(value).every((key) => keys.includes(key));
    const bool = (v: unknown) => v === undefined || typeof v === "boolean";
    const count = (v: unknown) =>
      v === undefined ||
      (Number.isInteger(v) && Number(v) >= 0 && Number(v) <= 366);
    const id = (v: unknown) => typeof v === "string" && /^[\w-]+$/.test(v);
    const zone = (v: unknown) => {
      if (typeof v !== "string" || !v) throw Error("Invalid timezone");
      new Intl.DateTimeFormat("en", { timeZone: v });
    };
    const unique = (rows: { id: string }[]) =>
      new Set(rows.map((r) => r.id)).size === rows.length;
    if (
      !strings(input.saved) ||
      (input.archive !== undefined && typeof input.archive !== "string")
    )
      throw Error("Invalid backup");
    for (const t of input.trips) {
      if (
        !t ||
        typeof t !== "object" ||
        !known(t, [
          "id",
          "title",
          "country",
          "style",
          "season",
          "zone",
          "stops",
          "ideas",
          "date",
          "pace",
          "interests",
          "items",
          "photo",
          "source",
          "deleted",
          "sync",
          "dayOrigins",
          "dayStarts",
          "journeyEstimates",
          "mapPaths",
          "tourMap",
          "travellers",
        ]) ||
        !id(t.id) ||
        ["sample", "new"].includes(t.id) ||
        ![t.title, t.country, t.style, t.season, t.pace, t.date].every(
          (v) => typeof v === "string",
        ) ||
        !strings(t.interests) ||
        !strings(t.ideas) ||
        (t.source !== undefined && typeof t.source !== "string") ||
        !count(t.photo) ||
        (t.date !== "" && !isDate(t.date)) ||
        !Array.isArray(t.stops) ||
        !t.stops.length ||
        !Array.isArray(t.items) ||
        !t.stops.every(
          (s: Trip["stops"][number]) =>
            s &&
            known(s, ["name", "nights", "locked", "min", "want", "origin"]) &&
            (s.origin === undefined || typeof s.origin === "string") &&
            bool(s.locked) &&
            count(s.min) &&
            count(s.want) &&
            typeof s.name === "string" &&
            Number.isInteger(s.nights) &&
            s.nights >= 0,
        ) ||
        days(t) > 366 ||
        (t.deleted !== undefined &&
          (!Number.isFinite(t.deleted) || t.deleted <= 0))
      )
        throw Error("Invalid trip");
      for (const [field, format] of [
        ["dayOrigins", /^.+$/],
        ["dayStarts", /^([01]\d|2[0-3]):[0-5]\d$/],
      ] as const) {
        const map = t[field];
        if (
          map !== undefined &&
          (!map ||
            typeof map !== "object" ||
            Array.isArray(map) ||
            Object.entries(map).some(
              ([k, v]) =>
                !/^\d+$/.test(k) ||
                Number(k) < 1 ||
                Number(k) > days(t) ||
                typeof v !== "string" ||
                !format.test(v),
            ))
        )
          throw Error("Invalid day settings");
      }
      if (
        t.journeyEstimates !== undefined &&
        (!Array.isArray(t.journeyEstimates) ||
          t.journeyEstimates.some(
            (e: any) =>
              !e ||
              !known(e, ["from", "to", "estimate"]) ||
              typeof e.from !== "string" ||
              !e.from ||
              typeof e.to !== "string" ||
              !e.to ||
              !e.estimate ||
              !known(e.estimate, [
                "minutes",
                "mode",
                "source",
                "bufferMinutes",
              ]) ||
              !Number.isInteger(e.estimate.minutes) ||
              e.estimate.minutes < 0 ||
              e.estimate.minutes > 1440 ||
              (e.estimate.bufferMinutes !== undefined &&
                (!Number.isInteger(e.estimate.bufferMinutes) ||
                  e.estimate.bufferMinutes < 0 ||
                  e.estimate.bufferMinutes > 1440)) ||
              !["walk", "drive", "boat"].includes(e.estimate.mode) ||
              typeof e.estimate.source !== "string" ||
              !e.estimate.source,
          ))
      )
        throw Error("Invalid journey estimate");
      zone(t.zone);
      for (const i of t.items) {
        if (
          !i ||
          !known(i, [
            "id",
            "day",
            "title",
            "time",
            "address",
            "done",
            "note",
            "locked",
            "zone",
            "idea",
            "anchorId",
            "durationMinutes",
            "locationPrecision",
            "coordinates",
            "price",
            "photoRef",
            "incomingMode",
          ]) ||
          (i.incomingMode !== undefined && !["walk", "drive"].includes(i.incomingMode)) ||
          (i.photoRef !== undefined && !validPlacePhoto(i.photoRef)) ||
          (i.price !== undefined && !validStopPrice(i.price)) ||
          (i.coordinates !== undefined && (!Array.isArray(i.coordinates) || i.coordinates.length !== 2 || !i.coordinates.every((n: unknown) => typeof n === "number" && Number.isFinite(n)) || Math.abs(i.coordinates[0]) > 180 || Math.abs(i.coordinates[1]) > 90)) ||
          (i.locationPrecision !== undefined &&
            !["approximate", "confirmed"].includes(i.locationPrecision)) ||
          (i.durationMinutes !== undefined &&
            (!Number.isInteger(i.durationMinutes) ||
              i.durationMinutes < 1 ||
              i.durationMinutes > 1440)) ||
          (i.anchorId !== undefined &&
            (!id(i.anchorId) ||
              !i.day ||
              i.time ||
              i.locked ||
              !t.items.some(
                (a: Trip["items"][number]) =>
                  a && a.id === i.anchorId && a.day === i.day && a.time,
              ))) ||
          !bool(i.done) ||
          !bool(i.locked) ||
          !id(i.id) ||
          ![i.title, i.time, i.address].every((v) => typeof v === "string") ||
          (i.time !== "" && !/^([01]\d|2[0-3]):[0-5]\d$/.test(i.time)) ||
          (i.note != null && typeof i.note !== "string") ||
          !Number.isInteger(i.day) ||
          i.day < 0 ||
          i.day > days(t)
        )
          throw Error("Invalid stop");
        if (i.zone !== undefined) zone(i.zone);
        if (i.idea !== undefined) {
          const v = i.idea;
          if (
            !v ||
            typeof v !== "object" ||
            Array.isArray(v) ||
            !known(v, [
              "guideId",
              "category",
              "priority",
              "source",
              "bookmarked",
            ]) ||
            !bool(v.bookmarked) ||
            typeof v.category !== "string" ||
            !ideaPriorities.includes(v.priority) ||
            (v.guideId !== undefined && !id(v.guideId)) ||
            (v.source !== undefined &&
              (typeof v.source !== "string" ||
                !/^https:\/\/[^\s]+$/i.test(v.source)))
          )
            throw Error("Invalid idea details");
        }
      }
      if (
        t.mapPaths !== undefined &&
        (!Array.isArray(t.mapPaths) ||
          t.mapPaths.length > 100 ||
          t.mapPaths.some(
            (path: any) =>
              !path ||
              !known(path, ["fromId", "toId", "mode", "points", "source"]) ||
              !id(path.fromId) ||
              !id(path.toId) ||
              path.fromId === path.toId ||
              !travelModes.includes(path.mode) ||
              !validMapPoints(path.points) ||
              typeof path.source !== "string" ||
              !path.source.trim() ||
              path.source.length > 500,
          ) ||
          new Set(t.mapPaths.map((path: any) => path.fromId + "→" + path.toId))
            .size !== t.mapPaths.length)
      )
        throw Error("Invalid saved map path");
      if (t.travellers !== undefined) {
        if (!Array.isArray(t.travellers) || t.travellers.length > 50 ||
          t.travellers.some((person: any) =>
            !person || typeof person !== "object" || Array.isArray(person) ||
            !known(person, ["id", "name", "subject"]) ||
            typeof person.id !== "string" || !/^[A-Za-z0-9_-]{1,120}$/.test(person.id) ||
            typeof person.name !== "string" || !person.name.trim() || person.name.length > 100 ||
            (person.subject !== undefined && (typeof person.subject !== "string" || !/^user_[a-zA-Z0-9]{1,80}$/.test(person.subject)))) ||
          !unique(t.travellers) ||
          new Set(t.travellers.filter((person: any) => !!person.subject).map((person: any) => person.subject)).size !== t.travellers.filter((person: any) => !!person.subject).length)
          throw Error("Invalid travellers");
      }
      if (t.tourMap !== undefined && !validTourMap(t.tourMap)) throw Error("Invalid tour map");
      if (!unique(t.items)) throw Error("Duplicate stop IDs");
      if (
        t.sync !== undefined &&
        (!t.sync ||
          !known(t.sync, ["user", "revision"]) ||
          typeof t.sync.user !== "string" ||
          !Number.isSafeInteger(t.sync.revision) ||
          t.sync.revision < 1)
      )
        throw Error("Invalid shared revision");
    }
    if (!unique(input.trips)) throw Error("Duplicate trip IDs");
    return {
      trips: input.trips,
      saved: [...new Set<string>(input.saved)],
      ...(input.archive === undefined ? {} : { archive: input.archive }),
    };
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
      time: /^([01]\d|2[0-3]):[0-5]\d$/.test(a.startTime || a.time)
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
  const legacy =
    input.version === 1 && typeof input.archive === "string"
      ? JSON.parse(input.archive)
      : input;
  const src = legacy["itinerary-mate-v2"] ?? legacy;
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
