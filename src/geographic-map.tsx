import { useState } from "react";
import { MapPin, ArrowUpRight } from "lucide-react";
import { type Trip, type Entry, ordered, days, dayList } from "./domain";
import { cityPoint, entryLocation } from "./map-locations";
import { StreetMap, type Pin } from "./street-map";

export function GeographicMap({
  trip,
  day,
  select,
}: {
  trip: Trip;
  day?: number;
  select: (item: Entry) => void;
}) {
  const [filter, setFilter] = useState<"all" | "day">("all");
  const [active, setActive] = useState("");
  const [focusRequest, requestFocus] = useState(0);
  const entries =
    filter === "day"
      ? ordered(trip, day || 1)
      : [
          ...Array.from({ length: days(trip) }, (_, i) =>
            ordered(trip, i + 1),
          ).flat(),
          ...ordered(trip, 0),
        ];
  const pins: Pin[] = entries.flatMap((entry) => {
    const location = entryLocation(entry, trip);
    return location
      ? [
          {
            id: entry.id,
            title: entry.title,
            point: location.point,
            address: entry.address,
            day: entry.day,
            done: entry.done,
            city: location.city,
          },
        ]
      : [];
  });
  const stays =
    filter === "day"
      ? [dayList(trip)[(day || 1) - 1]]
      : trip.stops.map((s) => s.name);
  const cityPins: Pin[] = [...new Set(stays)].flatMap((name) => {
    if (!name) return [];
    const point = cityPoint(name, trip.country);
    return point
      ? [{ id: "city-" + name, title: name, point, address: name, city: true }]
      : [];
  });
  const shown = [...pins, ...cityPins];
  const chosen = shown.find((p) => p.id === active);
  const unresolved = entries.filter((i) => !pins.some((p) => p.id === i.id));
  function navigate(p: Pin) {
    return (
      "https://www.google.com/maps/search/?api=1&query=" +
      encodeURIComponent(
        p.city
          ? [p.address || p.title, trip.country].join(", ")
          : [p.point[1], p.point[0]].join(","),
      )
    );
  }
  function choose(p: Pin) {
    setActive(p.id);
    requestFocus((n) => n + 1);
  }
  return (
    <section className="geographic-map">
      <div className="row">
        <h2>Explore the map</h2>
        <div className="map-controls" aria-label="Map filters">
          <button
            type="button"
            aria-pressed={filter === "all"}
            onClick={() => {
              setFilter("all");
              setActive("");
            }}
          >
            All
          </button>
          <button
            type="button"
            aria-pressed={filter === "day"}
            onClick={() => {
              setFilter("day");
              setActive("");
            }}
          >
            Day {day}
          </button>
        </div>
      </div>
      <StreetMap
        pins={shown}
        active={active}
        focusRequest={focusRequest}
        choose={choose}
      />
      {chosen && (
        <div className="geo-detail">
          <MapPin />
          <div>
            <strong>{chosen.title}</strong>
            <small>{chosen.city ? "City-level marker" : chosen.address}</small>
            {chosen.day !== undefined && (
              <small>
                {chosen.done
                  ? "Completed"
                  : chosen.day
                    ? "Planned · Day " + chosen.day
                    : "Saved · Unscheduled"}
              </small>
            )}
            {trip.items.some((i) => i.id === chosen.id) && (
              <button
                className="blue"
                onClick={() =>
                  select(trip.items.find((i) => i.id === chosen.id)!)
                }
              >
                View or assign place
              </button>
            )}
          </div>
          <a
            href={navigate(chosen)}
            target="_blank"
            rel="noreferrer"
            aria-label={"Open directions to " + chosen.title}
          >
            <ArrowUpRight />
          </a>
        </div>
      )}
      {!shown.length && (
        <p>
          No known coordinates yet. Add a city or latitude, longitude to a
          place.
        </p>
      )}
      <div className="geo-list">
        {shown.map((p, i) => (
          <div className="geo-row" key={p.id}>
            <button
              type="button"
              onClick={() => choose(p)}
              aria-label={"Show on map: " + p.title}
              className={active === p.id ? "selected" : ""}
            >
              <b>{i + 1}</b>
              {p.title}{" "}
              {p.day !== undefined && (
                <small>
                  {p.done ? "Completed" : p.day ? "Day " + p.day : "Saved"}
                </small>
              )}
            </button>
            <a
              href={navigate(p)}
              target="_blank"
              rel="noreferrer"
              aria-label={"Open directions for " + p.title}
            >
              <ArrowUpRight />
            </a>
          </div>
        ))}
        {unresolved.length > 0 && (
          <>
            <h3>Locations to resolve · {unresolved.length}</h3>
            {unresolved.map((i) => (
              <div className="geo-row" key={i.id}>
                <button type="button" onClick={() => select(i)}>
                  {i.title}
                </button>
                <a
                  href={
                    "https://www.google.com/maps/search/?api=1&query=" +
                    encodeURIComponent(
                      [i.title, i.address, trip.country]
                        .filter(Boolean)
                        .join(", "),
                    )
                  }
                  target="_blank"
                  rel="noreferrer"
                  aria-label={"Search for " + i.title}
                >
                  <ArrowUpRight />
                </a>
              </div>
            ))}
          </>
        )}
      </div>
    </section>
  );
}
