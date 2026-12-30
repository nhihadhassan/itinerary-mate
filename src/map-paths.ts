import type { Point } from "./guides";
import type { TravelMode, RouteLeg } from "./network-routes";
import { distanceMeters } from "./route-math.ts";

export type LocationPrecision = "approximate" | "confirmed";
export type SavedMapPath = {
  fromId: string;
  toId: string;
  mode: TravelMode;
  points: Point[];
  source: string;
};
export const travelModes = ["walk", "drive", "rail", "boat", "cable"] as const;
export const travelModeLabels: Record<TravelMode, string> = {
  walk: "Walk",
  drive: "Drive",
  rail: "Train",
  boat: "Boat / ferry",
  cable: "Cable car",
};

export function validMapPoints(value: unknown): value is Point[] {
  return (
    Array.isArray(value) &&
    value.length >= 2 &&
    value.length <= 2000 &&
    value.every(
      (p) =>
        Array.isArray(p) &&
        p.length === 2 &&
        p.every((n) => typeof n === "number" && Number.isFinite(n)) &&
        Math.abs(p[0]) <= 180 &&
        Math.abs(p[1]) <= 90,
    ) &&
    value.some((p) => p[0] !== value[0][0] || p[1] !== value[0][1])
  );
}

export function parsePathCoordinates(text: string): Point[] {
  let points: unknown;
  if (text.trim().startsWith("{")) {
    const data = JSON.parse(text);
    const geometry = data.type === "Feature" ? data.geometry : data;
    if (geometry?.type !== "LineString")
      throw Error("Provide a GeoJSON LineString.");
    points = geometry.coordinates;
  } else {
    points = text
      .trim()
      .split(/\r?\n/)
      .map((line) => {
        const parts = line
          .trim()
          .split(",")
          .map((s) => s.trim());
        if (
          parts.length !== 2 ||
          parts.some((s) => !s || !Number.isFinite(Number(s)))
        )
          return null;
        return [Number(parts[1]), Number(parts[0])];
      });
  }
  if (!validMapPoints(points))
    throw Error("Enter 2–2,000 valid, distinct coordinates.");
  return points;
}

export function pathMatchesLeg(path: SavedMapPath, leg: RouteLeg) {
  return (
    path.fromId === leg.from.id &&
    path.toId === leg.to.id &&
    distanceMeters(path.points[0], leg.from.point) <= 300 &&
    distanceMeters(path.points.at(-1)!, leg.to.point) <= 300
  );
}

export function coarseCoordinates(address: string) {
  const match = address
    .trim()
    .match(/^(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)$/);
  return Boolean(
    match && match.slice(1).some((v) => (v.split(".")[1]?.length || 0) <= 3),
  );
}
