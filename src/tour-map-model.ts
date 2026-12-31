import type { Point } from "./guides";

export const tourModes = [
  "drive",
  "bus",
  "flight",
  "rail",
  "boat",
  "walk",
  "cable",
] as const;
export type TourMode = (typeof tourModes)[number];
export type TourPlace = {
  id: string;
  name: string;
  point: Point;
  caption?: string;
  major?: boolean;
  approximate?: boolean;
  label?: [number, number, "start" | "middle" | "end"];
};
export type TourLeg = {
  from: string;
  to: string;
  mode: TourMode;
  via?: Point[];
  bow?: number;
  returnTrip?: boolean;
  badge?: [number, number] | false;
};
export type TourPanel = {
  title: string;
  caption?: string;
  width: number;
  height: number;
  bounds?: [number, number, number, number];
  region?: "world" | "rio";
  places: TourPlace[];
  legs: TourLeg[];
};
export type TourMap = { panels: TourPanel[]; note?: string };

const object = (v: unknown): v is Record<string, unknown> =>
  Boolean(v && typeof v === "object" && !Array.isArray(v));
const only = (v: Record<string, unknown>, keys: string[]) =>
  Object.keys(v).every((k) => keys.includes(k));
const str = (v: unknown, max = 180) =>
  typeof v === "string" && v.trim().length > 0 && v.length <= max;
const optionalText = (v: unknown, max = 180) => v === undefined || str(v, max);
const number = (v: unknown, low: number, high: number): v is number =>
  typeof v === "number" && Number.isFinite(v) && v >= low && v <= high;
const point = (v: unknown): v is Point =>
  Array.isArray(v) &&
  v.length === 2 &&
  number(v[0], -180, 180) &&
  number(v[1], -85, 85);
const offset = (v: unknown): boolean =>
  Array.isArray(v) && v.length === 2 && v.every((n) => number(n, -300, 300));
const optionalBool = (v: unknown) => v === undefined || typeof v === "boolean";
const id = (v: unknown) => str(v, 120) && /^[\w-]+$/.test(String(v));

export function validTourMap(v: unknown): v is TourMap {
  if (
    !object(v) ||
    !only(v, ["panels", "note"]) ||
    !optionalText(v.note, 500) ||
    !Array.isArray(v.panels) ||
    v.panels.length < 1 ||
    v.panels.length > 6
  )
    return false;
  return v.panels.every((panel) => {
    if (
      !object(panel) ||
      !only(panel, [
        "title",
        "caption",
        "width",
        "height",
        "bounds",
        "region",
        "places",
        "legs",
      ]) ||
      !str(panel.title) ||
      !optionalText(panel.caption) ||
      !number(panel.width, 280, 1800) ||
      !number(panel.height, 160, 1000) ||
      (panel.region !== undefined &&
        !["world", "rio"].includes(String(panel.region))) ||
      !Array.isArray(panel.places) ||
      panel.places.length < 1 ||
      panel.places.length > 40 ||
      !Array.isArray(panel.legs) ||
      panel.legs.length > 80
    )
      return false;
    if (
      panel.bounds !== undefined &&
      (!Array.isArray(panel.bounds) ||
        panel.bounds.length !== 4 ||
        !point(panel.bounds.slice(0, 2)) ||
        !point(panel.bounds.slice(2)) ||
        panel.bounds[0] >= panel.bounds[2] ||
        panel.bounds[1] >= panel.bounds[3])
    )
      return false;
    const ids = new Set<string>();
    for (const place of panel.places) {
      if (
        !object(place) ||
        !only(place, [
          "id",
          "name",
          "point",
          "caption",
          "major",
          "approximate",
          "label",
        ]) ||
        !id(place.id) ||
        ids.has(String(place.id)) ||
        !str(place.name) ||
        !point(place.point) ||
        !optionalText(place.caption) ||
        !optionalBool(place.major) ||
        !optionalBool(place.approximate)
      )
        return false;
      if (
        place.label !== undefined &&
        (!Array.isArray(place.label) ||
          place.label.length !== 3 ||
          !offset(place.label.slice(0, 2)) ||
          !["start", "middle", "end"].includes(String(place.label[2])))
      )
        return false;
      ids.add(String(place.id));
    }
    return panel.legs.every(
      (leg) =>
        object(leg) &&
        only(leg, [
          "from",
          "to",
          "mode",
          "via",
          "bow",
          "returnTrip",
          "badge",
        ]) &&
        typeof leg.from === "string" &&
        typeof leg.to === "string" &&
        ids.has(leg.from) &&
        ids.has(leg.to) &&
        leg.from !== leg.to &&
        tourModes.includes(leg.mode as TourMode) &&
        (leg.via === undefined ||
          (Array.isArray(leg.via) &&
            leg.via.length <= 100 &&
            leg.via.every(point))) &&
        (leg.bow === undefined || number(leg.bow, -1.5, 1.5)) &&
        optionalBool(leg.returnTrip) &&
        (leg.badge === undefined || leg.badge === false || offset(leg.badge)),
    );
  });
}

export function curveTour(a: Point, b: Point, bow: number): Point[] {
  const dx = b[0] - a[0],
    dy = b[1] - a[1];
  const control = [(a[0] + b[0]) / 2 - dy * bow, (a[1] + b[1]) / 2 + dx * bow];
  return Array.from({ length: 41 }, (_, i) => {
    const t = i / 40,
      u = 1 - t;
    return [
      u * u * a[0] + 2 * u * t * control[0] + t * t * b[0],
      u * u * a[1] + 2 * u * t * control[1] + t * t * b[1],
    ];
  });
}

export function smoothTour(points: Point[]): Point[] {
  if (points.length < 3) return points;
  return points.slice(0, -1).flatMap((b, i) => {
    const a = points[Math.max(0, i - 1)],
      c = points[i + 1],
      d = points[Math.min(i + 2, points.length - 1)];
    return Array.from({ length: 13 }, (_, j): Point => {
      const t = j / 12,
        t2 = t * t,
        t3 = t2 * t;
      return [0, 1].map(
        (k) =>
          0.5 *
          (2 * b[k] +
            (-a[k] + c[k]) * t +
            (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t2 +
            (-a[k] + 3 * b[k] - 3 * c[k] + d[k]) * t3),
      ) as Point;
    });
  });
}
