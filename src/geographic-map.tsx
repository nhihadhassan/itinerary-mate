import { useEffect, useRef, useState } from "react";
import { MapPin, Minus, Plus, RotateCcw, ArrowUpRight } from "lucide-react";
import { type Trip, type Entry, normalize, ordered, days } from "./domain";
import { experienceFor, type Point } from "./guides";
import land from "./land.json";
import cities from "./cities.json";

function city(name: string, country: string): Point | undefined {
  const q = normalize(name);
  const rows = cities.filter((row) =>
    [row[0], row[1]].some((v) => normalize(String(v)) === q),
  );
  const match =
    rows.find((row) => normalize(String(row[2])) === normalize(country)) ||
    (rows.length === 1 ? rows[0] : undefined);
  return match ? [Number(match[3]), Number(match[4])] : undefined;
}
function coordinate(entry: Entry, country: string): Point | undefined {
  const text = entry.address.trim();
  const explicit = text.match(
    /^(-?\d{1,2}(?:\.\d+)?),\s*(-?\d{1,3}(?:\.\d+)?)$/,
  );
  if (
    explicit &&
    Math.abs(Number(explicit[1])) <= 90 &&
    Math.abs(Number(explicit[2])) <= 180
  )
    return [Number(explicit[2]), Number(explicit[1])];
  return experienceFor(entry)?.point || city(text, country);
}
type Pin = {
  id: string;
  title: string;
  point: Point;
  address: string;
  day?: number;
  done?: boolean;
  city?: boolean;
};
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
  const [zoom, setZoom] = useState(1);
  const canvas = useRef<HTMLDivElement>(null);
  const [dimensions, size] = useState({ width: 650, height: 500 });
  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) =>
      size({
        width: entry.contentRect.width,
        height: entry.contentRect.height,
      }),
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const entries =
    filter === "day"
      ? ordered(trip, day || 1)
      : [
          ...Array.from({ length: days(trip) }, (_, i) =>
            ordered(trip, i + 1),
          ).flat(),
          ...ordered(trip, 0),
        ];
  const pins: Pin[] = entries.flatMap((i) => {
    const point = coordinate(i, trip.country);
    return point
      ? [
          {
            id: i.id,
            title: i.title,
            point,
            address: i.address,
            day: i.day,
            done: i.done,
            city: !experienceFor(i)?.point && !/^-?\d/.test(i.address),
          },
        ]
      : [];
  });
  const citiesMapped: Pin[] = trip.stops.flatMap((s, i) => {
    const point = city(s.name, trip.country);
    return point
      ? [{ id: "city-" + i, title: s.name, point, address: s.name, city: true }]
      : [];
  });
  const shown = pins.length ? pins : citiesMapped;
  const chosen = shown.find((p) => p.id === active);
  const focus = chosen ? chosen.point : undefined;
  const xs = shown.map((p) => p.point[0]),
    ys = shown.map((p) => p.point[1]);
  const width = shown.length
    ? Math.max(0.11, Math.max(...xs) - Math.min(...xs))
    : 340;
  const height = shown.length
    ? Math.max(0.11, Math.max(...ys) - Math.min(...ys))
    : 140;
  const cx =
    focus?.[0] ?? (shown.length ? (Math.max(...xs) + Math.min(...xs)) / 2 : 0);
  const cy =
    focus?.[1] ?? (shown.length ? (Math.max(...ys) + Math.min(...ys)) / 2 : 0);
  const cos = Math.max(0.2, Math.cos((cy * Math.PI) / 180));
  const span = (Math.max(width * cos, height * 1.3) * 1.5) / zoom;
  const lonSpan = span / cos,
    latSpan = span / 1.3;
  const box = [
    cx - lonSpan / 2,
    cy - latSpan / 2,
    cx + lonSpan / 2,
    cy + latSpan / 2,
  ];
  const project = ([x, y]: number[]) => [
    ((x - box[0]) / lonSpan) * 650,
    ((box[3] - y) / latSpan) * 500,
  ];
  const rio = box[0] >= -45 && box[2] <= -42 && box[1] >= -24 && box[3] <= -21;
  const polygons = rio ? land.rio : land.world;
  const labels: [string, Point][] = rio
    ? [
        ["Rio de Janeiro", [-43.258, -22.922]],
        ["Guanabara Bay", [-43.15, -22.875]],
        ["Ilha Grande", [-44.23, -23.19]],
        ["Atlantic Ocean", [-43.47, -23.12]],
      ]
    : citiesMapped.map((p) => [p.title, p.point]);
  const paths = polygons
    .filter((p) => {
      const outer = p[0];
      const px = outer.map((r) => r[0]),
        py = outer.map((r) => r[1]);
      return (
        Math.max(...px) >= box[0] &&
        Math.min(...px) <= box[2] &&
        Math.max(...py) >= box[1] &&
        Math.min(...py) <= box[3]
      );
    })
    .map((p) =>
      p
        .map(
          (r) =>
            "M" +
            r
              .map((x) =>
                project(x)
                  .map((n) => n.toFixed(1))
                  .join(" "),
              )
              .join("L") +
            "Z",
        )
        .join(""),
    );
  const groups: { pins: Pin[]; x: number; y: number }[] = [];
  for (const pin of shown) {
    const [x, y] = project(pin.point);
    if (x < 0 || x > 650 || y < 0 || y > 500) continue;
    const group = groups.find(
      (g) =>
        Math.hypot(
          ((g.x - x) * dimensions.width) / 650,
          ((g.y - y) * dimensions.height) / 500,
        ) < 38,
    );
    if (group) group.pins.push(pin);
    else groups.push({ pins: [pin], x, y });
  }
  const unresolved = entries.filter((i) => !pins.some((p) => p.id === i.id));
  function navigate(p: Pin) {
    return (
      "https://www.google.com/maps/search/?api=1&query=" +
      encodeURIComponent(p.address || p.title)
    );
  }
  function choose(p: Pin) {
    setActive(p.id);
    setZoom(Math.max(2, zoom));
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
              setZoom(1);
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
              setZoom(1);
            }}
          >
            Day {day}
          </button>
        </div>
      </div>
      <div className="geo-canvas" ref={canvas}>
        <svg
          viewBox="0 0 650 500"
          role="img"
          aria-label="Geographic overview with approximate place locations"
          preserveAspectRatio="none"
        >
          <g className="geo-land" fillRule="evenodd">
            {paths.map((d, i) => (
              <path key={i} d={d} />
            ))}
          </g>
          <g className="geo-labels">
            {labels.map(([name, point]) => {
              const [x, y] = project(point);
              return x > 25 && x < 625 && y > 20 && y < 480 ? (
                <text key={name} x={x} y={y} textAnchor="middle">
                  {name}
                </text>
              ) : null;
            })}
          </g>
        </svg>
        {groups.map((group) => {
          const pin = group.pins.find((p) => p.id === active) || group.pins[0];
          const selected = group.pins.some((p) => p.id === active);
          const [x, y] = project(pin.point);
          const names = group.pins.map((p) => p.title).join(", ");
          return (
            <button
              key={group.pins[0].id}
              type="button"
              title={names}
              aria-label={
                (group.pins.length > 1 ? "Map locations: " : "Map marker: ") +
                names
              }
              aria-pressed={selected}
              className={
                "geo-pin " +
                (selected ? "selected" : "") +
                (group.pins.length > 1 ? " cluster" : "")
              }
              style={{ left: x / 6.5 + "%", top: y / 5 + "%" }}
              onClick={() => {
                choose(pin);
                if (group.pins.length > 1)
                  setZoom(Math.min(8, Math.max(2, zoom * 2)));
              }}
            >
              {group.pins.length > 1
                ? group.pins.length + "×"
                : pin.done
                  ? "✓"
                  : pin.day
                    ? shown.indexOf(pin) + 1
                    : "☆"}
            </button>
          );
        })}
        <div className="geo-zoom">
          <button
            type="button"
            aria-label="Zoom in"
            disabled={zoom >= 8}
            onClick={() => setZoom(Math.min(8, zoom * 1.5))}
          >
            <Plus />
          </button>
          <button
            type="button"
            aria-label="Zoom out"
            disabled={zoom <= 0.5}
            onClick={() => setZoom(Math.max(0.5, zoom / 1.5))}
          >
            <Minus />
          </button>
          <button
            type="button"
            aria-label="Fit all locations"
            onClick={() => {
              setZoom(1);
              setActive("");
            }}
          >
            <RotateCcw />
          </button>
        </div>
        <small className="geo-credit">
          Approximate locations · Made with Natural Earth
        </small>
      </div>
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
          No known coordinates yet. Add an address or latitude, longitude to a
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
                      i.address || i.title + " " + trip.country,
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
