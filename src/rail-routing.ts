import { VectorTile } from "@mapbox/vector-tile";
import { PbfReader } from "pbf";
import type { Point } from "./guides";
import { distanceMeters } from "./route-math.ts";

type NetworkMode = "rail" | "boat" | "cable";
type GridPoint = [number, number];
type Tile = { z: number; x: number; y: number };
const extent = 4096;
const maxTiles = 36;

function toGrid(point: Point, zoom: number): GridPoint {
  const n = 2 ** zoom * extent;
  const lat = (Math.max(-85, Math.min(85, point[1])) * Math.PI) / 180;
  return [
    ((point[0] + 180) / 360) * n,
    ((1 - Math.asinh(Math.tan(lat)) / Math.PI) / 2) * n,
  ];
}
function fromGrid(point: GridPoint, zoom: number): Point {
  const n = 2 ** zoom * extent;
  return [
    (point[0] / n) * 360 - 180,
    (Math.atan(Math.sinh(Math.PI * (1 - (2 * point[1]) / n))) * 180) / Math.PI,
  ];
}
const length = (a: GridPoint, b: GridPoint) =>
  Math.hypot(a[0] - b[0], a[1] - b[1]);

export function railCorridor(from: Point, to: Point, maxZoom = 12): Tile[] {
  const km = distanceMeters(from, to) / 1000;
  const startZoom =
    km > 450
      ? 8
      : km > 180
        ? 9
        : km > 70
          ? 10
          : km > 25
            ? 11
            : Math.min(14, maxZoom);
  for (let z = Math.min(startZoom, maxZoom); z >= 7; z--) {
    const a = toGrid(from, z).map((n) => n / extent);
    const b = toGrid(to, z).map((n) => n / extent);
    const steps = Math.max(
      1,
      Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 3),
    );
    const tiles = new Map<string, Tile>();
    for (let step = 0; step <= steps; step++) {
      const x = Math.floor(a[0] + ((b[0] - a[0]) * step) / steps);
      const y = Math.floor(a[1] + ((b[1] - a[1]) * step) / steps);
      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          const tx = x + dx,
            ty = y + dy;
          if (tx >= 0 && ty >= 0 && tx < 2 ** z && ty < 2 ** z)
            tiles.set(tx + ":" + ty, { z, x: tx, y: ty });
        }
      }
    }
    if (tiles.size <= maxTiles) return [...tiles.values()];
  }
  return [];
}

let tileTemplate: string | undefined;
const tileCache = new Map<string, GridPoint[][]>();
async function railTile(tile: Tile, signal: AbortSignal, mode: NetworkMode) {
  const key = [mode, tile.z, tile.x, tile.y].join("/");
  const cached = tileCache.get(key);
  if (cached) return cached;
  if (!tileTemplate) {
    const meta = await fetch("https://tiles.openfreemap.org/planet", {
      signal,
    });
    if (!meta.ok) throw new Error("Rail map unavailable");
    const data = await meta.json();
    const template = data?.tiles?.[0];
    if (
      typeof template !== "string" ||
      !template.startsWith("https://tiles.openfreemap.org/")
    )
      throw new Error("Invalid tile source");
    tileTemplate = template;
  }
  const url = tileTemplate
    .replace("{z}", String(tile.z))
    .replace("{x}", String(tile.x))
    .replace("{y}", String(tile.y));
  const response = await fetch(url, { signal, credentials: "omit" });
  if (!response.ok) throw new Error("Rail tile unavailable");
  const data = new VectorTile(new PbfReader(await response.arrayBuffer()))
    .layers.transportation;
  const lines: GridPoint[][] = [];
  if (data) {
    for (let i = 0; i < data.length; i++) {
      const feature = data.feature(i);
      const kind = feature.properties.class;
      if (
        feature.type !== 2 ||
        (mode === "rail"
          ? kind !== "rail"
          : mode === "boat"
            ? kind !== "ferry"
            : kind !== "aerialway" ||
              !["cable_car", "gondola"].includes(
                String(feature.properties.subclass),
              ))
      )
        continue;
      for (const line of feature.loadGeometry()) {
        lines.push(
          line.map((p) => [
            Math.round(tile.x * extent + (p.x * extent) / feature.extent),
            Math.round(tile.y * extent + (p.y * extent) / feature.extent),
          ]),
        );
      }
    }
  }
  if (tileCache.size >= 100) tileCache.delete(tileCache.keys().next().value!);
  tileCache.set(key, lines);
  return lines;
}

type Edge = { to: number; cost: number };
type Candidate = {
  a: number;
  b: number;
  point: GridPoint;
  distance: number;
  position: number;
};
class Queue {
  items: { id: number; cost: number }[] = [];
  push(value: { id: number; cost: number }) {
    let index = this.items.push(value) - 1;
    while (index > 0) {
      const parent = Math.floor((index - 1) / 2);
      if (this.items[parent].cost <= value.cost) break;
      this.items[index] = this.items[parent];
      index = parent;
    }
    this.items[index] = value;
  }
  pop() {
    const first = this.items[0];
    const last = this.items.pop();
    if (!last || !this.items.length) return first;
    let index = 0;
    while (index * 2 + 1 < this.items.length) {
      let child = index * 2 + 1;
      if (
        child + 1 < this.items.length &&
        this.items[child + 1].cost < this.items[child].cost
      )
        child++;
      if (this.items[child].cost >= last.cost) break;
      this.items[index] = this.items[child];
      index = child;
    }
    this.items[index] = last;
    return first;
  }
}

export function traceRail(
  lines: GridPoint[][],
  from: Point,
  to: Point,
  zoom: number,
  mode: NetworkMode = "rail",
): Point[] | undefined {
  const nodes: GridPoint[] = [];
  const edges: Edge[][] = [];
  const index = new Map<string, number>();
  const endpoints = new Set<number>();
  const segments: [number, number][] = [];
  function node(point: GridPoint) {
    const key = point.join(",");
    const existing = index.get(key);
    if (existing !== undefined) return existing;
    const id = nodes.length;
    nodes.push(point);
    edges.push([]);
    index.set(key, id);
    return id;
  }
  function link(a: number, b: number, cost = length(nodes[a], nodes[b])) {
    if (a === b) return;
    edges[a].push({ to: b, cost });
    edges[b].push({ to: a, cost });
  }
  for (const line of lines) {
    const ids = line.map(node);
    if (ids.length < 2) continue;
    endpoints.add(ids[0]);
    endpoints.add(ids[ids.length - 1]);
    for (let i = 1; i < ids.length; i++) {
      if (ids[i] === ids[i - 1]) continue;
      link(ids[i - 1], ids[i]);
      segments.push([ids[i - 1], ids[i]]);
    }
  }
  if (!segments.length) return;
  // Adjacent vector tiles can round a shared boundary vertex by a grid unit.
  // Stitch only this small tolerance; never bridge a missing section of railway.
  for (const id of endpoints) {
    const [x, y] = nodes[id];
    for (let dx = -1; dx <= 1; dx++)
      for (let dy = -1; dy <= 1; dy++) {
        const neighbor = index.get(x + dx + "," + (y + dy));
        if (neighbor !== undefined && neighbor !== id) link(id, neighbor);
      }
  }
  const a = toGrid(from, zoom),
    b = toGrid(to, zoom);
  function nearest(target: GridPoint) {
    const candidates: Candidate[] = [];
    for (const [ai, bi] of segments) {
      const p = nodes[ai],
        q = nodes[bi],
        dx = q[0] - p[0],
        dy = q[1] - p[1];
      const position = Math.max(
        0,
        Math.min(
          1,
          ((target[0] - p[0]) * dx + (target[1] - p[1]) * dy) /
            (dx * dx + dy * dy),
        ),
      );
      const point: GridPoint = [p[0] + position * dx, p[1] + position * dy];
      candidates.push({
        a: ai,
        b: bi,
        point,
        distance: length(target, point),
        position,
      });
    }
    candidates.sort((a, b) => a.distance - b.distance);
    const targetPoint = fromGrid(target, zoom);
    const nearestMeters = candidates.length
      ? distanceMeters(fromGrid(candidates[0].point, zoom), targetPoint)
      : Infinity;
    const snapLimit =
      mode !== "rail"
        ? mode === "cable"
          ? 100
          : 250
        : Math.min(
            12000,
            Math.max(600, distanceMeters(from, to) * 0.15),
            nearestMeters + Math.max(500, Math.min(2500, nearestMeters * 1.5)),
          );
    const seen = new Set<string>();
    return candidates
      .filter((c) => {
        const key = [Math.min(c.a, c.b), Math.max(c.a, c.b)].join(",");
        if (seen.has(key)) return false;
        seen.add(key);
        return (
          distanceMeters(fromGrid(c.point, zoom), targetPoint) <= snapLimit
        );
      })
      .slice(0, 20);
  }
  const starts = nearest(a),
    ends = nearest(b);
  if (!starts.length || !ends.length) return;
  const terminal = (point: GridPoint) => {
    const id = nodes.length;
    nodes.push(point);
    edges.push([]);
    return id;
  };
  const source = terminal(a),
    target = terminal(b);
  const insert = (candidate: Candidate, terminal: number) => {
    const selected = node(candidate.point);
    link(terminal, selected, candidate.distance * 5);
    link(candidate.a, selected);
    link(candidate.b, selected);
    return selected;
  };
  const startNodes = starts.map((c) => insert(c, source));
  const endNodes = ends.map((c) => insert(c, target));
  for (let i = 0; i < starts.length; i++)
    for (let j = 0; j < ends.length; j++) {
      if (
        (starts[i].a === ends[j].a && starts[i].b === ends[j].b) ||
        (starts[i].a === ends[j].b && starts[i].b === ends[j].a)
      )
        link(startNodes[i], endNodes[j]);
    }
  const costs = new Float64Array(nodes.length);
  costs.fill(Infinity);
  costs[source] = 0;
  const previous = new Int32Array(nodes.length);
  previous.fill(-1);
  const queue = new Queue();
  queue.push({ id: source, cost: 0 });
  while (queue.items.length) {
    const step = queue.pop();
    if (step.cost !== costs[step.id]) continue;
    if (step.id === target) break;
    for (const edge of edges[step.id]) {
      const next = step.cost + edge.cost;
      if (next < costs[edge.to]) {
        costs[edge.to] = next;
        previous[edge.to] = step.id;
        queue.push({ id: edge.to, cost: next });
      }
    }
  }
  if (!Number.isFinite(costs[target])) return;
  const geometry: Point[] = [];
  for (let id = previous[target]; id !== source && id >= 0; id = previous[id])
    geometry.push(fromGrid(nodes[id], zoom));
  geometry.reverse();
  if (geometry.length < 2) return;
  const routeDistance = geometry
    .slice(1)
    .reduce((sum, p, i) => sum + distanceMeters(geometry[i], p), 0);
  if (routeDistance > Math.max(15000, distanceMeters(from, to) * 8)) return;
  return geometry;
}

export async function railRoute(
  from: Point,
  to: Point,
  signal: AbortSignal,
  mode: NetworkMode = "rail",
): Promise<Point[] | undefined> {
  const initial = railCorridor(from, to, mode === "cable" ? 14 : 12);
  if (!initial.length) return;
  // Try the more detailed network first. A lower-scale tile can join a
  // railway whose geometry was clipped or split differently at the first zoom.
  // Keep the retry bounded to one lower scale and a limited tile corridor.
  const lower =
    initial[0].z > 7 ? railCorridor(from, to, initial[0].z - 1) : [];
  for (const tiles of [initial, lower]) {
    if (!tiles.length) continue;
    const lines: GridPoint[][] = [];
    for (let i = 0; i < tiles.length; i += 3) {
      if (signal.aborted) throw signal.reason;
      const results = await Promise.all(
        tiles.slice(i, i + 3).map((tile) => railTile(tile, signal, mode)),
      );
      for (const result of results) lines.push(...result);
    }
    const path = traceRail(lines, from, to, tiles[0].z, mode);
    if (path) return path;
  }
}
