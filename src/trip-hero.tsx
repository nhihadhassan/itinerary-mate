import { Scene } from "./art";
import {
  current,
  days,
  dayAt,
  dayList,
  ordered,
  entryKind,
  type Trip,
} from "./domain";
import { experienceFor } from "./guides";
import { tripStage } from "./overview-model";

export function dayTitle(trip: Trip, day: number) {
  const entries = ordered(trip, day);
  const base = dayList(trip)[day - 1] || trip.title;
  const before = dayList(trip)[day - 2];
  if (day > 1 && before && before !== base) return before + " → " + base;
  const place = entries.find((e) => experienceFor(e)?.cluster);
  const area = place ? experienceFor(place)?.cluster : undefined;
  if (area) return area;
  if (entries.length && entries.every((e) => entryKind(e) === "flight"))
    return "Flight day";
  return base;
}
export function dateRange(trip: Trip) {
  if (!trip.date) return "Flexible dates";
  const start = new Date(trip.date + "T12:00Z");
  const end = new Date(dayAt(trip.date, days(trip) - 1) + "T12:00Z");
  return new Intl.DateTimeFormat("en", {
    timeZone: "UTC",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).formatRange(start, end);
}
export function TripHero({
  trip,
  now = new Date(),
}: {
  trip: Trip;
  now?: Date;
}) {
  const stage = tripStage(trip, now),
    today = current(trip, now),
    duration = days(trip);
  return (
    <div className="banner compact overview-hero">
      <Scene country={trip.country} />
      <div className="overview-hero-copy">
        <b>
          {stage === "upcoming"
            ? "Upcoming · In " + (1 - today) + " days"
            : stage === "active"
              ? "Day " +
                today +
                " of " +
                duration +
                " · " +
                dayTitle(trip, today)
              : stage === "past"
                ? "Trip recap"
                : "Dreaming · Dates open"}
        </b>
        <h1>{trip.title}</h1>
        <strong>
          {dateRange(trip)} · {duration} {duration === 1 ? "day" : "days"} ·{" "}
          {duration - 1} {duration === 2 ? "night" : "nights"}
        </strong>
      </div>
    </div>
  );
}
