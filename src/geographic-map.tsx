import { useEffect, useMemo, useState } from "react";
import { MapPin, ArrowUpRight } from "lucide-react";
import {
  type Trip,
  type Entry,
  ordered,
  days,
  dayList,
  entryKind,
} from "./domain";
import {
  cityPoint,
  entryLocation,
  routeStopPoint,
  isJapanRailRoute,
} from "./map-locations";
import { StreetMap, type Pin } from "./street-map";
import { TourOverview, defaultTourMap } from "./tour-overview";
import { lookupRequest, useMapGeocoding } from "./geocoding";
import { MapPathEditor } from "./map-path-editor";
import { coarseCoordinates, pathMatchesLeg } from "./map-paths";
import { inferMode, routeLegs, type RouteLeg } from "./network-routes";

export function GeographicMap({
  trip,
  day,
  select,
  saveTrip,
  compact = false,
  overview = false,
  initialFilter = "all",
  focusId,
}: {
  trip: Trip;
  day?: number;
  select: (item: Entry) => void;
  saveTrip?: (trip: Trip, label?: string) => void;
  compact?: boolean;
  overview?: boolean;
  initialFilter?: "all" | "day";
  focusId?: string;
}) {
  const [filter, setFilter] = useState<"all" | "day">(initialFilter);
  const [mapStyle, setMapStyle] = useState<"journey" | "detailed">();
  const tourMap = useMemo(() => trip.tourMap || defaultTourMap(trip), [trip]);
  const showTour =
    filter === "all" && !!tourMap && (mapStyle ?? "journey") === "journey";
  const [active, setActive] = useState("");
  const [focusRequest, requestFocus] = useState(0);
  useEffect(() => setActive(""), [day]);
  const [automatic, setAutomatic] = useState(() => {
    if (overview) return false;
    try {
      return localStorage.getItem("atlas-automatic-addresses") !== "off";
    } catch {
      return true;
    }
  });
  const [retry, setRetry] = useState(0);
  const entries = useMemo(
    () =>
      filter === "day"
        ? ordered(trip, day || 1)
        : [
            ...Array.from({ length: days(trip) }, (_, i) =>
              ordered(trip, i + 1),
            ).flat(),
            ...(!compact ? ordered(trip, 0) : []),
          ],
    [trip, day, filter, compact],
  );
  const mapEntries = useMemo(
    () =>
      entries.filter(
        (entry) =>
          entryKind(entry) !== "task" &&
          (entryKind(entry) !== "flight" || entry.address.trim()),
      ),
    [entries],
  );
  const requests = useMemo(
    () =>
      (showTour ? [] : mapEntries).map((entry) => ({
        id: entry.id,
        request: lookupRequest(entry, trip),
      })),
    [mapEntries, trip, showTour],
  );
  const geocoded = useMapGeocoding(
    requests.flatMap(({ request }) => (request ? [request] : [])),
    automatic && !showTour,
    retry,
  );
  const lookupById = new Map(
    requests.map(({ id, request }) => [
      id,
      request ? geocoded[request.key] : undefined,
    ]),
  );
  const pending = requests.filter(
    ({ request }) =>
      request &&
      automatic &&
      (!geocoded[request.key] || geocoded[request.key].status === "pending"),
  ).length;
  const unavailable = requests.some(
    ({ request }) => request && geocoded[request.key]?.status === "unavailable",
  );
  const paused = requests.some(
    ({ request }) => request && geocoded[request.key]?.status === "paused",
  );
  const pins: Pin[] = mapEntries.flatMap((entry) => {
    const match = lookupById.get(entry.id)?.match;
    const local = entryLocation(entry, trip);
    const location =
      match || (local?.city && lookupRequest(entry, trip) ? undefined : local);
    return location
      ? [
          {
            id: entry.id,
            title: entry.title,
            point: location.point,
            address: entry.address,
            day: entry.day,
            ...(entry.day
              ? {
                  number:
                    filter === "day" ? entries.indexOf(entry) + 1 : entry.day,
                }
              : {}),
            done: entry.done,
            city: location.city,
            accuracy:
              coarseCoordinates(entry.address) ||
              location.city ||
              match?.precision === "street" ||
              match?.precision === "area"
                ? "approximate"
                : entry.locationPrecision,
            ...(match
              ? { matchLabel: match.label, precision: match.precision }
              : {}),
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
    const point =
      filter === "all"
        ? routeStopPoint(trip, name)
        : cityPoint(name, trip.country);
    return point
      ? [{ id: "city-" + name, title: name, point, address: name, city: true }]
      : [];
  });
  const routeStops =
    filter === "day"
      ? entries
          .filter((entry) => entryKind(entry) !== "task")
          .map((entry) => ({
            id: entry.id,
            title: entry.title,
            point: pins.find(
              (pin) =>
                pin.id === entry.id && !pin.city && pin.precision !== "street",
            )?.point,
          }))
      : trip.stops.map((stop, i) => ({
          id: "stay-" + i,
          title: stop.name,
          point: routeStopPoint(trip, stop.name),
        }));
  const networkLegs = routeLegs(routeStops, (from, to) =>
    (filter === "day" && trip.items.find(i => i.id === to.id)?.incomingMode) || inferMode(
      from,
      to,
      filter === "all"
        ? isJapanRailRoute(trip)
          ? "by train"
          : trip.title
        : "",
      trip.journeyEstimates?.find(
        (item) => item.from === from.title && item.to === to.title,
      )?.estimate.mode,
    ),
  );
  const missingLegs = routeStops.slice(1).flatMap((to, i) => {
    const from = routeStops[i];
    return !from.point || !to.point
      ? [
          {
            from: from.title,
            to: to.title,
            missing: [
              !from.point ? from.title : "",
              !to.point ? to.title : "",
            ].filter(Boolean),
          },
        ]
      : [];
  });
  const pathPins = pins.filter(
    (pin) => !pin.city && pin.precision !== "street",
  );
  const savedLegs: RouteLeg[] = (trip.mapPaths || []).flatMap((path) => {
    const from = pathPins.find((pin) => pin.id === path.fromId),
      to = pathPins.find((pin) => pin.id === path.toId);
    if (!from || !to) return [];
    const leg: RouteLeg = {
      id: from.id + "→" + to.id,
      from,
      to,
      mode: path.mode,
    };
    return pathMatchesLeg(path, leg) ? [{ ...leg, savedPath: path }] : [];
  });
  const legs = [
    ...networkLegs.filter(
      (leg) => !savedLegs.some((saved) => saved.id === leg.id),
    ),
    ...savedLegs,
  ];
  const shown = [...pins, ...cityPins];
  const selectedId = active || focusId || "";
  const chosen = shown.find((p) => p.id === selectedId);
  const unresolved = mapEntries.filter((i) => !pins.some((p) => p.id === i.id));
  function navigate(p: Pin) {
    return (
      "https://www.google.com/maps/search/?api=1&query=" +
      encodeURIComponent(
        p.city || p.precision === "street"
          ? [p.address || p.title, trip.country].join(", ")
          : [p.point[1], p.point[0]].join(","),
      )
    );
  }
  function choose(p: Pin) {
    setActive(p.id);
    requestFocus((n) => n + 1);
  }
  const mapControls = (
    <>
      <div className="trip-map-heading row">
        {!overview && <h2>{filter === "all" ? "Trip map" : "Day map"}</h2>}
        <div className="map-controls" aria-label="Map filters">
          <button
            type="button"
            aria-pressed={filter === "all"}
            onClick={() => {
              setFilter("all");
              setActive("");
            }}
          >
            Whole trip
          </button>
          <button
            type="button"
            aria-pressed={filter === "day"}
            onClick={() => {
              setFilter("day");
              setActive("");
            }}
          >
            {compact ? "Selected day" : "Day " + day}
          </button>
        </div>
      </div>
      {filter === "all" && tourMap && (
        <div className="tour-view-switch">
          <button
            type="button"
            className="outline"
            onClick={() => setMapStyle(showTour ? "detailed" : "journey")}
          >
            {showTour ? "Detailed map" : "Journey overview"}
          </button>
        </div>
      )}
    </>
  );
  if (showTour && tourMap)
    return (
      <section
        className={"geographic-map" + (compact ? " compact-geo-map" : "")}
      >
        {mapControls}
        <TourOverview map={tourMap} scope={trip.id} />
      </section>
    );
  return (
    <section className={"geographic-map" + (compact ? " compact-geo-map" : "")}>
      {mapControls}
      {compact && !shown.length ? (
        <p className="geo-empty-day">
          Add a place with an address to see it on the map.
        </p>
      ) : (
        <StreetMap
          pins={shown}
          sequence={
            filter === "day"
              ? pins.map((pin) => pin.point)
              : trip.stops.flatMap((stop) => {
                  const point = routeStopPoint(trip, stop.name);
                  return point ? [point] : [];
                })
          }
          legs={legs}
          missingLegs={missingLegs}
          routeScope={trip.id + ":" + (filter === "day" ? "day-" + day : "all")}
          focusZoom={focusId ? 16 : 14}
          active={selectedId}
          focusRequest={focusRequest}
          choose={choose}
        />
      )}
      {!compact && saveTrip && (
        <MapPathEditor
          key={filter + ":" + day + ":" + pathPins.map((p) => p.id).join(",")}
          trip={trip}
          pins={pathPins}
          day={filter === "day" ? day || 1 : undefined}
          save={saveTrip}
        />
      )}
      {!compact && (
        <div className="geo-lookup-options">
          <label className="geo-auto-lookup">
            <input
              type="checkbox"
              checked={automatic}
              onChange={(event) => {
                const enabled = event.target.checked;
                setAutomatic(enabled);
                try {
                  localStorage.setItem(
                    "atlas-automatic-addresses",
                    enabled ? "on" : "off",
                  );
                } catch {}
              }}
            />
            Automatically locate addresses
          </label>
          <small>
            Saved addresses and destination context are sent to{" "}
            <a
              href="https://photon.komoot.io/"
              target="_blank"
              rel="noreferrer"
            >
              Photon
            </a>{" "}
            and{" "}
            <a
              href="https://www.openstreetmap.org/copyright"
              target="_blank"
              rel="noreferrer"
            >
              OpenStreetMap data
            </a>
            . Matches are saved on this device.
          </small>
          {pending > 0 && (
            <small role="status">
              Locating {pending} {pending === 1 ? "address" : "addresses"}…
            </small>
          )}
          {automatic && unavailable && (
            <div className="geo-lookup-retry">
              <small role="status">
                Address lookup is temporarily unavailable. Try again in a
                minute.
              </small>
              <button
                className="outline"
                onClick={() => setRetry((n) => n + 1)}
              >
                Retry lookup
              </button>
            </div>
          )}
          {automatic && paused && (
            <small>
              Address lookup is paused while offline or after the daily lookup
              allowance.
            </small>
          )}
        </div>
      )}
      {chosen && (!compact || active) && (
        <div className="geo-detail">
          <MapPin />
          <div>
            <strong>{chosen.title}</strong>
            <small>{chosen.city ? "City-level marker" : chosen.address}</small>
            {chosen.accuracy && (
              <small className="geo-accuracy">
                {chosen.accuracy === "approximate"
                  ? "Approximate location"
                  : "Confirmed location"}
              </small>
            )}
            {chosen.precision && (
              <small>
                {chosen.precision === "street"
                  ? "Street-level estimate"
                  : "Address match"}{" "}
                · {chosen.matchLabel}
              </small>
            )}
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
      {!shown.length && !compact && (
        <p>
          No matching locations yet. Add a complete address or place name to a
          stop.
        </p>
      )}
      {compact && (
        <div className="overview-map-caption">
          <span>
            {pins.length} {filter === "all" ? "planned " : ""}
            {pins.length === 1 ? "stop" : "stops"} mapped
          </span>
          {pins.some((pin) => pin.accuracy === "approximate") && (
            <small>Some pins are approximate</small>
          )}
          {pending > 0 ? (
            <small role="status">Locating {pending} more…</small>
          ) : unresolved.length > 0 ? (
            <small>{unresolved.length} stops without confirmed locations</small>
          ) : null}
        </div>
      )}
      {!compact && (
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
                {p.accuracy === "approximate" && (
                  <small>
                    {p.precision === "street" ? "Street-level" : "Approximate"}
                  </small>
                )}
                {p.accuracy === "confirmed" && <small>Confirmed</small>}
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
                    {lookupById.get(i.id)?.status === "pending" && (
                      <small>Locating…</small>
                    )}
                    {lookupById.get(i.id)?.status === "unmatched" && (
                      <small>No match</small>
                    )}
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
      )}
    </section>
  );
}
