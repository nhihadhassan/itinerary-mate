import {
  dayList,
  normalize,
  type Entry,
  type Route,
  type Trip,
} from "./domain";
import { experienceFor, guides, type Point } from "./guides";
import cities from "./cities.json";

export type MapLocation = { point: Point; city: boolean };

const regionalCities: Record<string, Point> = {
  "brazil:rio": [-43.227, -22.9231],
  "brazil:ilha grande": [-44.16, -23.14],
  "brazil:vila do abraao": [-44.168, -23.141],
  "brazil:angra dos reis": [-44.319, -23.006],
  "peru:ollantaytambo": [-72.2636416, -13.2586707],
  "peru:aguas calientes": [-72.524, -13.155],
  "peru:machu picchu": [-72.545, -13.163],
  "peru:maras": [-72.155829, -13.3344523],
  "japan:hakone": [139.1068849, 35.2323662],
};

export function cityPoint(name: string, country: string): Point | undefined {
  const q = normalize(name);
  if (!q) return;
  const regional = regionalCities[normalize(country) + ":" + q];
  if (regional) return regional;
  const rows = cities.filter((row) =>
    [row[0], row[1]].some((v) => normalize(String(v)) === q),
  );
  const match =
    rows.find((row) => normalize(String(row[2])) === normalize(country)) ||
    (rows.length === 1 ? rows[0] : undefined);
  return match ? [Number(match[3]), Number(match[4])] : undefined;
}

// Representative stations for the curated Japan by Rail itinerary. Coordinates
// checked against named OSM stations through Photon. These are planning anchors,
// not reservations or confirmation of a particular train service.
const japanRailStations: Record<string, Point> = {
  tokyo: [139.766706, 35.6812546],
  hakone: [139.1036639, 35.2333709],
  kyoto: [135.758766, 34.9853497],
  osaka: [135.5001888, 34.7335385],
  hiroshima: [132.4758369, 34.3973947],
};
export function isJapanRailRoute(route: Route) {
  return (
    route.id === "japan-rail" ||
    ("source" in route && route.source === "japan-rail") ||
    route.title === "Japan by Rail"
  );
}
export function routeStopPoint(route: Route, name: string): Point | undefined {
  return (
    (isJapanRailRoute(route)
      ? japanRailStations[normalize(name)]
      : undefined) || cityPoint(name, route.country)
  );
}

function parseCoordinates(text: string): Point | undefined {
  const match = text.trim().match(/^(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)$/);
  if (!match) return;
  const lat = Number(match[1]);
  const lon = Number(match[2]);
  if (Math.abs(lat) <= 90 && Math.abs(lon) <= 180) return [lon, lat];
}

export function entryLocation(
  entry: Entry,
  trip: Trip,
): MapLocation | undefined {
  if (entry.coordinates) return { point: entry.coordinates, city: false };
  let point = parseCoordinates(entry.address);
  if (point) return { point, city: false };
  // Coordinate links supplied by the traveler can be used without network lookups.
  try {
    const url = new URL(entry.address);
    if (
      [
        "www.google.com",
        "google.com",
        "maps.google.com",
        "maps.apple.com",
      ].includes(url.hostname)
    ) {
      point = parseCoordinates(
        url.searchParams.get("query") ||
          url.searchParams.get("q") ||
          url.searchParams.get("ll") ||
          url.pathname
            .match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/)
            ?.slice(1)
            .join(",") ||
          "",
      );
      if (point) return { point, city: false };
    }
  } catch {}
  // Public airport reference point from OpenStreetMap via Photon. A named
  // airport is often returned under a different language or operator name.
  // This point identifies the airport grounds, not a particular terminal.
  if (normalize(trip.country) === "brazil") {
    const address = normalize(entry.address).split(",")[0].trim();
    if (
      [
        "aeroporto internacional tom jobim",
        "rio galeao - aeroporto internacional tom jobim",
        "riogaleao - aeroporto internacional tom jobim",
        "aeroporto internacional do galeao",
        "galeao international airport",
        "rio de janeiro galeao international airport",
        "gig",
      ].includes(address)
    )
      return { point: [-43.2585631, -22.8112259], city: false };
  }
  // Curated regional landmarks for the sample route, using approximate
  // OpenStreetMap coordinates checked through Photon (December 2026).
  if (normalize(trip.country) === "peru") {
    const title = normalize(entry.title);
    const address = normalize(entry.address);
    if (title === "moray" && address === "moray")
      return { point: [-72.1939336, -13.3306551], city: false };
    if (title === "maras salt mines" && address === "maras")
      return { point: [-72.1562363, -13.3000819], city: false };
    if (address === "ollantaytambo station")
      return { point: [-72.2705005, -13.2630725], city: false };
  }
  const known = experienceFor(entry);
  if (
    known?.point &&
    (!entry.address.trim() ||
      normalize(entry.address) === normalize(known.address))
  )
    return { point: known.point, city: false };
  if (!entry.address.trim()) {
    const stay = dayList(trip)[entry.day - 1];
    const matches = guides
      .filter((g) => normalize(g.country) === normalize(trip.country))
      .flatMap((g) => g.experiences)
      .filter(
        (e) =>
          normalize(e.title) === normalize(entry.title) &&
          (!stay ||
            normalize(e.city) === normalize(stay) ||
            normalize(stay) === normalize(trip.country)),
      );
    if (matches.length === 1 && matches[0].point)
      return { point: matches[0].point, city: false };
  }
  if (/^https?:/i.test(entry.address)) return;
  // Match a whole city or a comma-delimited city in an address. Avoid pretending
  // the city center is an exact street address.
  for (const part of (entry.address || entry.title).split(",")) {
    point = cityPoint(part, trip.country);
    if (point) return { point, city: true };
  }
}
