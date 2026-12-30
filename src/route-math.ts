import type { Point } from "./guides";

export function distanceMeters(a: Point, b: Point) {
  const rad = Math.PI / 180;
  const dlat = (b[1] - a[1]) * rad;
  const dlon = (b[0] - a[0]) * rad;
  const h =
    Math.sin(dlat / 2) ** 2 +
    Math.cos(a[1] * rad) * Math.cos(b[1] * rad) * Math.sin(dlon / 2) ** 2;
  return 6371000 * 2 * Math.asin(Math.min(1, Math.sqrt(h)));
}

// A schematic journey line in Mercator space. Reversing the direction bends
// the return journey to the other side, so round trips remain easy to read.
export function illustrativeConnection(from: Point, to: Point): Point[] {
  const radians = Math.PI / 180;
  const project = ([lon, lat]: Point): Point => [
    lon * radians,
    Math.asinh(Math.tan(Math.max(-85, Math.min(85, lat)) * radians)),
  ];
  const a = project(from);
  const b = project(to);
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  // Keep very long journeys within a modest bow rather than spanning the map.
  const bend = Math.min(0.34, 0.2 / Math.max(Math.hypot(dx, dy), 1e-9));
  const control: Point = [
    (a[0] + b[0]) / 2 - dy * bend,
    (a[1] + b[1]) / 2 + dx * bend,
  ];
  return Array.from({ length: 25 }, (_, i): Point => {
    if (i === 0) return from;
    if (i === 24) return to;
    const t = i / 24;
    const u = 1 - t;
    const x = u * u * a[0] + 2 * u * t * control[0] + t * t * b[0];
    const y = u * u * a[1] + 2 * u * t * control[1] + t * t * b[1];
    return [x / radians, Math.atan(Math.sinh(y)) / radians];
  });
}
