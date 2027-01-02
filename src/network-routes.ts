import { useEffect, useState } from "react";
import type { Point } from "./guides";
import type { SavedMapPath } from "./map-paths";
import { distanceMeters } from "./route-math.ts";

export type TravelMode = "walk" | "drive" | "rail" | "boat" | "cable";
export type RouteStop = { id: string; title: string; point?: Point };
export type RouteLeg = {
  id: string;
  from: RouteStop & { point: Point };
  to: RouteStop & { point: Point };
  mode: TravelMode;
  savedPath?: SavedMapPath;
};
export type RouteResult = {
  points?: Point[];
  durationSeconds?: number;
  distanceMeters?: number;
  status: "pending" | "ready" | "unavailable" | "paused";
};

export function inferMode(
  from: RouteStop,
  to: RouteStop,
  routeTitle = "",
  estimate?: string,
): TravelMode {
  if (estimate === "walk" || estimate === "drive" || estimate === "boat")
    return estimate;
  if (
    /\b(cable car|gondola|bondinho)\b/i.test(from.title) &&
    /\b(summit|sunset|mountain|station|urca|sugarloaf)\b/i.test(to.title)
  )
    return "cable";
  if (/\b(ferry|boat)\b/i.test(from.title)) return "boat";
  if (
    /\b(rail|train|shinkansen|railway)\b/i.test(from.title) ||
    /\bby (rail|train)\b/i.test(routeTitle)
  )
    return "rail";
  return from.point && to.point && distanceMeters(from.point, to.point) < 2000
    ? "walk"
    : "drive";
}

export function routeLegs(
  stops: RouteStop[],
  choose: (from: RouteStop, to: RouteStop) => TravelMode,
): RouteLeg[] {
  return stops.slice(1).flatMap((to, i) => {
    const from = stops[i];
    if (!from.point || !to.point || distanceMeters(from.point, to.point) < 12)
      return [];
    return [
      {
        id: from.id + "→" + to.id,
        from: { ...from, point: from.point },
        to: { ...to, point: to.point },
        mode: choose(from, to),
      },
    ];
  });
}

export function routeKey(leg: RouteLeg) {
  return JSON.stringify([
    leg.mode,
    ...[leg.from.point, leg.to.point].map((point) =>
      point.map((n) => Number(n.toFixed(6))),
    ),
  ]);
}

const cachePrefix = "atlas-network-route-v1:";
type Cached = {
  points: Point[] | null;
  time: number;
  durationSeconds?: number;
  distanceMeters?: number;
};
const metric = (value: unknown): number | undefined =>
  typeof value === "number" && Number.isFinite(value) && value >= 0
    ? value
    : undefined;
const cachedResult = (value: Cached): RouteResult =>
  value.points
    ? {
        status: "ready",
        points: value.points,
        durationSeconds: metric(value.durationSeconds),
        distanceMeters: metric(value.distanceMeters),
      }
    : { status: "unavailable" };
const cachedDays = 30;
const networkBudget = 36;
let memoryBudget = { day: "", count: 0 };
let nextRoadAt = 0;
let roadCooldown = 0;

function wait(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (signal.aborted) return reject(signal.reason);
    const abort = () => {
      clearTimeout(timer);
      reject(signal.reason);
    };
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", abort);
      resolve();
    }, ms);
    signal.addEventListener("abort", abort, { once: true });
  });
}
async function cachedRoute(leg: RouteLeg) {
  try {
    const { db } = await import("./store");
    const stored = (await (
      await db
    ).get("data", cachePrefix + routeKey(leg))) as Cached | undefined;
    if (stored && (stored.points || Date.now() - stored.time < 86400000))
      return stored;
  } catch {}
}
function reserveRoad() {
  const day = new Date().toISOString().slice(0, 10);
  if (memoryBudget.day !== day) memoryBudget = { day, count: 0 };
  if (memoryBudget.count >= networkBudget) return false;
  try {
    const saved = JSON.parse(
      localStorage.getItem("atlas-route-budget") || "null",
    );
    const count =
      saved?.day === day && Number.isFinite(saved.count) ? saved.count : 0;
    if (count >= networkBudget) return false;
    localStorage.setItem(
      "atlas-route-budget",
      JSON.stringify({ day, count: count + 1 }),
    );
  } catch {}
  memoryBudget.count++;
  return true;
}

export function parseRoadGeometry(
  payload: unknown,
  leg: RouteLeg,
): Point[] | undefined {
  const result = payload as {
    code?: string;
    routes?: {
      distance?: number;
      geometry?: { type?: string; coordinates?: unknown };
    }[];
  };
  if (!result || result.code !== "Ok") return;
  const route = result.routes?.[0];
  const coordinates = route?.geometry?.coordinates;
  if (
    route?.geometry?.type !== "LineString" ||
    !Array.isArray(coordinates) ||
    coordinates.length < 2 ||
    coordinates.length > 60000
  )
    return;
  if (
    !coordinates.every(
      (p) =>
        Array.isArray(p) &&
        p.length === 2 &&
        p.every((n) => typeof n === "number" && Number.isFinite(n)) &&
        Math.abs(p[0]) <= 180 &&
        Math.abs(p[1]) <= 90,
    )
  )
    return;
  const points = coordinates as Point[];
  const snap = leg.mode === "walk" ? 300 : 1500;
  if (
    distanceMeters(points[0], leg.from.point) > snap ||
    distanceMeters(points.at(-1)!, leg.to.point) > snap
  )
    return;
  const straight = distanceMeters(leg.from.point, leg.to.point);
  // A disconnected access path can produce an enormous detour between nearby
  // pins. Leave that leg unresolved so it is never presented as a normal route.
  const maxDistance =
    leg.mode === "walk"
      ? Math.max(2500, straight * 9)
      : Math.max(12000, straight * 12);
  const length =
    route.distance ??
    points
      .slice(1)
      .reduce((sum, p, i) => sum + distanceMeters(points[i], p), 0);
  if (!Number.isFinite(length) || length > maxDistance) return;
  return points;
}

async function roadRoute(
  leg: RouteLeg,
  signal: AbortSignal,
): Promise<RouteResult> {
  if (Date.now() < roadCooldown) return { status: "paused" };
  let previous = nextRoadAt;
  try {
    previous = Math.max(
      previous,
      Number(localStorage.getItem("atlas-route-next")) || 0,
    );
  } catch {}
  await wait(Math.max(0, Math.min(1500, previous - Date.now())), signal);
  if (!reserveRoad()) return { status: "paused" };
  nextRoadAt = Date.now() + 1250;
  try {
    localStorage.setItem("atlas-route-next", String(nextRoadAt));
  } catch {}
  const profile = leg.mode === "walk" ? "routed-foot" : "routed-car";
  const coordinates = [leg.from.point, leg.to.point]
    .map((p) => p.map((n) => n.toFixed(6)).join(","))
    .join(";");
  const radius = leg.mode === "walk" ? 300 : 1500;
  const url =
    "https://routing.openstreetmap.de/" +
    profile +
    "/route/v1/driving/" +
    coordinates +
    "?overview=full&geometries=geojson&alternatives=false&steps=false&radiuses=" +
    radius +
    ";" +
    radius;
  const response = await fetch(url, {
    signal,
    credentials: "omit",
    referrerPolicy: "origin",
  });
  if (!response.ok) {
    if (response.status === 400) {
      const error = await response.json().catch(() => ({}));
      if (["NoRoute", "NoSegment"].includes(error.code))
        return { status: "unavailable" };
    }
    if (response.status === 429 || response.status >= 500)
      roadCooldown = Date.now() + 60000;
    throw new Error("Route unavailable");
  }
  const payload = await response.json();
  const points = parseRoadGeometry(payload, leg);
  const route = payload?.routes?.[0];
  return points
    ? {
        status: "ready",
        points,
        durationSeconds: metric(route?.duration),
        distanceMeters: metric(route?.distance),
      }
    : { status: "unavailable" };
}

async function calculateRoute(
  leg: RouteLeg,
  signal: AbortSignal,
): Promise<RouteResult> {
  const run = async (): Promise<RouteResult> => {
    const cached = await cachedRoute(leg);
    if (
      cached &&
      (!cached.points || Date.now() - cached.time < cachedDays * 86400000)
    )
      return cachedResult(cached);
    if (signal.aborted) throw signal.reason;
    const request = new AbortController();
    const cancel = () => request.abort();
    const timeout = setTimeout(
      cancel,
      ["rail", "boat", "cable"].includes(leg.mode) ? 30000 : 15000,
    );
    signal.addEventListener("abort", cancel, { once: true });
    try {
      let result: RouteResult;
      if (leg.mode === "rail" || leg.mode === "boat" || leg.mode === "cable") {
        if (leg.mode !== "rail" && !reserveRoad()) return { status: "paused" };
        const { railRoute } = await import("./rail-routing");
        const points = await railRoute(
          leg.from.point,
          leg.to.point,
          request.signal,
          leg.mode,
        );
        result = points
          ? { status: "ready", points }
          : { status: "unavailable" };
      } else result = await roadRoute(leg, request.signal);
      if (result.status === "ready" || result.status === "unavailable") {
        try {
          const { db } = await import("./store");
          await (
            await db
          ).put(
            "data",
            {
              points: result.points || null,
              durationSeconds: result.durationSeconds,
              distanceMeters: result.distanceMeters,
              time: Date.now(),
            } satisfies Cached,
            cachePrefix + routeKey(leg),
          );
        } catch {}
      }
      return result;
    } catch (e) {
      if (signal.aborted) throw e;
      return cached?.points ? cachedResult(cached) : { status: "paused" };
    } finally {
      clearTimeout(timeout);
      signal.removeEventListener("abort", cancel);
    }
  };
  return navigator.locks
    ? navigator.locks.request("atlas-network-routes", { signal }, run)
    : run();
}

export function useNetworkRoutes(
  legs: RouteLeg[],
  enabled: boolean,
  retry = 0,
) {
  const [results, setResults] = useState<Record<string, RouteResult>>({});
  const [online, setOnline] = useState(navigator.onLine);
  const signature = JSON.stringify(legs);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const unique = [
      ...new Map(
        (JSON.parse(signature) as RouteLeg[])
          .filter((leg) => !leg.savedPath)
          .map((leg) => [routeKey(leg), leg]),
      ).values(),
    ];
    setResults({});
    async function resolve() {
      const cached = await Promise.all(
        unique.map(async (leg) => ({ leg, saved: await cachedRoute(leg) })),
      );
      if (signal.aborted) return;
      const initial: Record<string, RouteResult> = {};
      for (const { leg, saved } of cached) {
        initial[routeKey(leg)] = saved
          ? cachedResult(saved)
          : { status: enabled && online ? "pending" : "paused" };
      }
      setResults(initial);
      if (!enabled || !online) return;
      for (const { leg, saved } of cached) {
        if (signal.aborted) return;
        if (
          saved &&
          (!saved.points || Date.now() - saved.time < cachedDays * 86400000)
        )
          continue;
        const result = await calculateRoute(leg, signal);
        if (signal.aborted) return;
        setResults((previous) => ({ ...previous, [routeKey(leg)]: result }));
      }
    }
    resolve().catch(() => {});
    return () => controller.abort();
  }, [signature, enabled, online, retry]);
  return results;
}
