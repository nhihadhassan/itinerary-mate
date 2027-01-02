import { useEffect, useState } from "react";
import { db } from "./store";
import { normalize, dayList, type Entry, type Trip } from "./domain";
import { cityPoint, entryLocation, type MapLocation } from "./map-locations";
import type { Point } from "./guides";

type LookupRequest = {
  key: string;
  query: string;
  address: string;
  country: string;
  bias?: Point;
};
type GeocodeMatch = MapLocation & {
  label: string;
  precision: "address" | "street" | "area";
};
type Cached = { match: GeocodeMatch | null; time: number };
type LookupState = {
  match?: GeocodeMatch;
  status: "pending" | "matched" | "unmatched" | "unavailable" | "paused";
};

const endpoint = "https://photon.komoot.io/api/";
const cacheKey = (key: string) => "atlas-geocode-v3:" + key;
const maxRequestsPerDay = 60;
const minimumInterval = 1250;
let nextRequestAt = 0;
let cooldownUntil = 0;
let sessionRequests = 0;

export function lookupRequest(
  entry: Entry,
  trip: Trip,
): LookupRequest | undefined {
  const local = entryLocation(entry, trip);
  if (local && !local.city) return;
  let address = entry.address.trim();
  if (!address) return;
  // Extract search terms from supported map links, without sending the link itself.
  if (/^https?:/i.test(address)) {
    try {
      const url = new URL(address);
      if (
        ![
          "www.google.com",
          "google.com",
          "maps.google.com",
          "maps.apple.com",
        ].includes(url.hostname)
      )
        return;
      address =
        url.searchParams.get("query") ||
        url.searchParams.get("q") ||
        decodeURIComponent(
          url.pathname.match(/\/maps\/place\/([^/]+)/)?.[1] || "",
        ).replace(/\+/g, " ");
    } catch {
      return;
    }
  }
  if (
    address.length < 3 ||
    address.length > 300 ||
    cityPoint(address, trip.country)
  )
    return;
  const parts = address
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  const namedCity = parts.find((part) => cityPoint(part, trip.country));
  if (
    local?.city &&
    namedCity &&
    parts.every(
      (part) =>
        part === namedCity || normalize(part) === normalize(trip.country),
    )
  )
    return;
  const stay = dayList(trip)[entry.day - 1];
  const city =
    namedCity || (stay && cityPoint(stay, trip.country) ? stay : undefined);
  const country = trip.country;
  const context = [address];
  if (city && !normalize(address).includes(normalize(city))) context.push(city);
  if (country && !normalize(address).includes(normalize(country)))
    context.push(country);
  const query = context.join(", ");
  const bias = city ? cityPoint(city, country) : undefined;
  const key = JSON.stringify([normalize(query), normalize(country), bias]);
  return { key, query, address, country, bias };
}

function words(text: string) {
  return (
    normalize(text)
      .replace(
        /\b(st|ave|av|rd|blvd|dr|n|s|e|w|r)\b/g,
        (value) =>
          ({
            st: "street",
            ave: "avenue",
            av: "avenida",
            rd: "road",
            blvd: "boulevard",
            dr: "drive",
            n: "north",
            s: "south",
            e: "east",
            w: "west",
            r: "rua",
          })[value] || value,
      )
      .match(/[\p{L}\p{N}]+/gu) || []
  );
}

function matchingName(address: string, value: unknown) {
  if (typeof value !== "string") return false;
  const target = words(value);
  const input = new Set(words(address));
  return (
    target.length > 0 &&
    target.every((word) => input.has(word)) &&
    target.some(
      (word) =>
        ![
          "street",
          "road",
          "avenue",
          "avenida",
          "drive",
          "boulevard",
          "rua",
          "rue",
          "via",
        ].includes(word),
    )
  );
}

function distance(a: Point, b: Point) {
  const rad = Math.PI / 180;
  const lat = ((a[1] + b[1]) * rad) / 2;
  return 111 * Math.hypot((a[0] - b[0]) * Math.cos(lat), a[1] - b[1]);
}

export function selectGeocode(
  payload: unknown,
  request: LookupRequest,
): GeocodeMatch | null {
  if (
    !payload ||
    typeof payload !== "object" ||
    !("features" in payload) ||
    !Array.isArray(payload.features)
  )
    throw new Error("Invalid address lookup response");
  const number =
    request.address.match(/^\s*(\d+[a-z]?)\b/i)?.[1] ||
    request.address.match(/,\s*(\d+[a-z]?)\s*(?=,|$|[-–])/i)?.[1] ||
    request.address.match(
      /^(?:rua|avenida|rue|via|calle)\b[^,]*?\s(\d+[a-z]?)\s*(?=,|$)/i,
    )?.[1];
  const firstPart = request.address.split(",")[0].trim();
  let best: { score: number; match: GeocodeMatch } | undefined;
  for (const feature of payload.features) {
    const p = feature?.properties;
    const coordinates = feature?.geometry?.coordinates;
    if (
      !p ||
      feature?.geometry?.type !== "Point" ||
      !Array.isArray(coordinates) ||
      coordinates.length !== 2 ||
      !coordinates.every(
        (n: unknown) => typeof n === "number" && Number.isFinite(n),
      ) ||
      Math.abs(coordinates[0]) > 180 ||
      Math.abs(coordinates[1]) > 90
    )
      continue;
    const point: Point = [coordinates[0], coordinates[1]];
    if (request.bias && distance(point, request.bias) > 100) continue;
    if (
      !request.bias &&
      request.country &&
      p.country &&
      !normalize(request.country).includes(normalize(String(p.country)))
    )
      continue;
    const streetMatch = matchingName(
      request.address,
      p.street || (p.type === "street" ? p.name : undefined),
    );
    const nameMatch =
      matchingName(request.address, p.name) ||
      (p.osm_key === "aeroway" &&
        typeof p.name === "string" &&
        matchingName(p.name, firstPart));
    if (!streetMatch && !nameMatch) continue;
    // Explicit neighbourhoods must match when the service identifies one.
    const parts = request.address
      .split(",")
      .map((part) => normalize(part.trim()));
    const neighbourhoods = [p.district, p.suburb, p.neighbourhood]
      .filter((v) => typeof v === "string")
      .map((v) => normalize(v));
    const cityIndex = parts.findIndex(
      (part, index) =>
        index > 0 &&
        (part === normalize(String(p.city || "")) ||
          !!cityPoint(part, request.country)),
    );
    const specified =
      cityIndex > 1
        ? parts
            .slice(1, cityIndex)
            .filter(
              (part) =>
                part &&
                !/^(?:\d|apt\b|apartment\b|unit\b|suite\b|floor\b|building\b|block\b)/.test(
                  part,
                ),
            )
        : [];
    if (
      number &&
      specified.length &&
      !specified.some((part) => neighbourhoods.includes(part))
    )
      continue;

    const numberMatch = Boolean(
      number && normalize(String(p.housenumber || "")) === normalize(number),
    );
    const area = [
      "city",
      "district",
      "locality",
      "county",
      "state",
      "country",
    ].includes(p.type);
    // City names are often included in full street addresses. Do not accept
    // a city centre as a match for an unrecognised street or building.
    if (area) continue;
    // A verified street is a useful approximate pin even when the house number
    // is absent from the provider. Never treat a different house as a match.
    if (
      number &&
      !numberMatch &&
      (p.housenumber || p.type !== "street" || !streetMatch)
    )
      continue;
    const precision =
      p.type === "street" || (!number && streetMatch && !nameMatch)
        ? "street"
        : "address";
    const label = [
      ...new Set(
        [
          p.name,
          [p.housenumber, p.street].filter(Boolean).join(" "),
          p.city,
          p.state,
          p.country,
        ].filter((v): v is string => typeof v === "string" && !!v.trim()),
      ),
    ].join(", ");
    const score =
      (numberMatch ? 4 : 0) +
      (matchingName(firstPart, p.name) ? 3 : 0) +
      (nameMatch ? 2 : 0) +
      (streetMatch ? 1 : 0) +
      (precision === "address" ? 1 : 0);
    if (!best || score > best.score)
      best = { score, match: { point, city: false, label, precision } };
  }
  return best?.match || null;
}

async function readCache(request: LookupRequest): Promise<Cached | undefined> {
  try {
    const database = await db;
    const result = (await database.get("data", cacheKey(request.key))) as
      Cached | undefined;
    // Keep successful matches available offline; retry unsuccessful searches after a day.
    if (result && (result.match || Date.now() - result.time < 86400000))
      return result;
    const previous = (await database.get(
      "data",
      "atlas-geocode-v2:" + request.key,
    )) as Cached | undefined;
    if (previous?.match) return previous;
  } catch {}
}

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

function reserveRequest() {
  if (sessionRequests >= maxRequestsPerDay) return false;
  try {
    const day = new Date().toISOString().slice(0, 10);
    const key = "atlas-geocode-budget";
    const stored = JSON.parse(localStorage.getItem(key) || "null");
    const count =
      stored?.day === day && Number.isFinite(stored.count) ? stored.count : 0;
    if (count >= maxRequestsPerDay) return false;
    localStorage.setItem(key, JSON.stringify({ day, count: count + 1 }));
  } catch {}
  sessionRequests++;
  return true;
}

async function lookup(
  request: LookupRequest,
  signal: AbortSignal,
): Promise<LookupState> {
  const run = async (): Promise<LookupState> => {
    const cached = await readCache(request);
    if (cached)
      return cached.match
        ? { match: cached.match, status: "matched" }
        : { status: "unmatched" };
    if (!navigator.onLine || Date.now() < cooldownUntil)
      return { status: "unavailable" };
    let previous = nextRequestAt;
    try {
      previous = Math.max(
        previous,
        Number(localStorage.getItem("atlas-geocode-next")) || 0,
      );
    } catch {}
    await wait(Math.max(0, previous - Date.now()), signal);
    if (signal.aborted) throw signal.reason;
    if (!reserveRequest()) return { status: "paused" };
    nextRequestAt = Date.now() + minimumInterval;
    try {
      localStorage.setItem("atlas-geocode-next", String(nextRequestAt));
    } catch {}
    const url = new URL(endpoint);
    url.searchParams.set("q", request.query);
    url.searchParams.set("limit", "5");
    if (request.bias) {
      url.searchParams.set("lon", String(request.bias[0]));
      url.searchParams.set("lat", String(request.bias[1]));
    }
    const timeout = new AbortController();
    const timer = setTimeout(() => timeout.abort(), 10000);
    const cancel = () => timeout.abort();
    signal.addEventListener("abort", cancel, { once: true });
    try {
      const response = await fetch(url, {
        signal: timeout.signal,
        credentials: "omit",
        referrerPolicy: "origin",
      });
      if (!response.ok) throw new Error("Address lookup failed");
      const match = selectGeocode(await response.json(), request);
      try {
        await (
          await db
        ).put(
          "data",
          { match, time: Date.now() } satisfies Cached,
          cacheKey(request.key),
        );
      } catch {}
      return match ? { match, status: "matched" } : { status: "unmatched" };
    } catch (e) {
      if (signal.aborted) throw e;
      // Pause rather than hammer the public service during an outage or throttling.
      cooldownUntil = Date.now() + 60000;
      return { status: "unavailable" };
    } finally {
      clearTimeout(timer);
      signal.removeEventListener("abort", cancel);
    }
  };
  return navigator.locks
    ? navigator.locks.request("atlas-geocode", { signal }, run)
    : run();
}

export function useMapGeocoding(
  requests: LookupRequest[],
  enabled: boolean,
  retry: number,
) {
  const [results, setResults] = useState<Record<string, LookupState>>({});
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  const signature = JSON.stringify(requests);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const unique = [
      ...new Map(
        (JSON.parse(signature) as LookupRequest[]).map((r) => [r.key, r]),
      ).values(),
    ];
    setResults({});
    async function resolve() {
      const saved = await Promise.all(
        unique.map(async (request) => ({
          request,
          cached: await readCache(request),
        })),
      );
      if (signal.aborted) return;
      const initial: Record<string, LookupState> = {};
      for (const { request, cached } of saved) {
        initial[request.key] = cached
          ? cached.match
            ? { match: cached.match, status: "matched" }
            : { status: "unmatched" }
          : { status: enabled && online ? "pending" : "paused" };
      }
      setResults(initial);
      if (!enabled || !online) return;
      for (const { request, cached } of saved) {
        if (signal.aborted) return;
        if (cached) continue;
        const result = await lookup(request, signal);
        if (signal.aborted) return;
        setResults((previous) => ({ ...previous, [request.key]: result }));
      }
    }
    resolve().catch(() => {});
    return () => controller.abort();
  }, [signature, enabled, online, retry]);
  return results;
}

export type PlaceMatch = {
  title: string;
  address: string;
  point: Point;
  category: string;
  approximate: boolean;
};
export function parsePlaceMatches(payload: unknown): PlaceMatch[] {
  if (!payload || typeof payload !== "object" || !("features" in payload) || !Array.isArray(payload.features)) return [];
  return payload.features.flatMap((feature): PlaceMatch[] => {
    const p = feature?.properties;
    const point = feature?.geometry?.coordinates;
    if (!p || feature.geometry.type !== "Point" || !Array.isArray(point) || point.length !== 2 ||
      !point.every((n: unknown) => typeof n === "number" && Number.isFinite(n)) ||
      Math.abs(point[0]) > 180 || Math.abs(point[1]) > 90) return [];
    const title = typeof p.name === "string" ? p.name.trim() : "";
    if (!title) return [];
    const parts = [
      [p.street, p.housenumber].filter(v => typeof v === "string").join(" "),
      p.district, p.city, p.state, p.country,
    ].filter(v => typeof v === "string" && v.trim());
    const address = [...new Set(parts)].join(", ") || title;
    const category = typeof p.osm_value === "string" ? p.osm_value.replace(/_/g, " ") : "Place";
    return [{ title: title.slice(0,180), address, point: [point[0], point[1]], category,
      approximate: ["city","district","locality","county","state","country","street"].includes(p.type) }];
  });
}

// Explicit searches share the map geocoder's quota, lock and cooldown.
export async function searchPlaces(query: string, bias: Point | undefined, signal: AbortSignal): Promise<PlaceMatch[]> {
  const run = async () => {
    if (!navigator.onLine || Date.now() < cooldownUntil) throw Error("Place search temporarily unavailable");
    let previous = nextRequestAt;
    try { previous = Math.max(previous, Number(localStorage.getItem("atlas-geocode-next")) || 0); } catch {}
    await wait(Math.max(0, previous - Date.now()), signal);
    if (signal.aborted) throw signal.reason;
    if (!reserveRequest()) throw Error("Daily place search limit reached");
    nextRequestAt = Date.now() + minimumInterval;
    try { localStorage.setItem("atlas-geocode-next", String(nextRequestAt)); } catch {}
    const url = new URL(endpoint);
    url.searchParams.set("q", query.slice(0, 300));
    url.searchParams.set("limit", "8");
    if (bias) { url.searchParams.set("lon", String(bias[0])); url.searchParams.set("lat", String(bias[1])); }
    const timeout = new AbortController();
    const cancel = () => timeout.abort();
    const timer = setTimeout(cancel, 10000);
    signal.addEventListener("abort", cancel, { once: true });
    try {
      const response = await fetch(url, { signal: timeout.signal, credentials: "omit", referrerPolicy: "origin" });
      if (!response.ok) throw Error("Place search unavailable");
      return parsePlaceMatches(await response.json());
    } catch (error) {
      if (!signal.aborted) cooldownUntil = Date.now() + 60000;
      throw error;
    } finally { clearTimeout(timer); signal.removeEventListener("abort", cancel); }
  };
  return navigator.locks ? navigator.locks.request("atlas-geocode", { signal }, run) : run();
}
