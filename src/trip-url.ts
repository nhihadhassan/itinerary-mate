import type { Trip } from "./domain.ts";

function compact(value: string) {
  return value.normalize("NFKD").replace(/\p{Mark}/gu, "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

function tripSlug(trip: Trip) {
  const year = trip.date.slice(0, 4) || trip.title.match(/\b(?:19|20)\d{2}\b/)?.[0];
  const name = compact(year ? trip.country || trip.title : trip.title || trip.country);
  return (year && !name.endsWith(year) ? name + year : name) || "trip";
}

export function tripSegment(trip: Trip, trips: readonly Trip[]): string {
  if (trip.id === "sample") return "sample";
  const slug = tripSlug(trip);
  const occupied = ["new", "sample"].includes(slug) || trips.some(
    (other) => other.id !== trip.id && (other.id === slug || tripSlug(other) === slug),
  );
  // A readable slug is unique within the library. Ambiguous names retain a
  // stable ID suffix, including when a matching trip is in Recently deleted.
  if (!occupied) return slug;
  const qualified = `${slug}-${trip.id}`;
  return trips.some((other) => other.id === qualified) ? trip.id : qualified;
}

export function tripPath(trip: Trip, trips: readonly Trip[]): string {
  return "/trips/" + encodeURIComponent(tripSegment(trip, trips));
}

export function resolveTrip(segment: string | undefined, trips: readonly Trip[]) {
  return trips.find((trip) => trip.id === segment) ?? trips.find(
    (trip) => tripSegment(trip, trips) === segment || `${tripSlug(trip)}-${trip.id}` === segment,
  );
}
