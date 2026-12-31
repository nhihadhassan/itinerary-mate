import { useMemo, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { dayList, entryKind, normalize, type Trip } from "./domain";
import { cityPoint, routeStopPoint, isJapanRailRoute } from "./map-locations";
import { inferMode } from "./network-routes";
import type { TourMap, TourPanel, TourMode } from "./tour-map-model";
import { type Pin, StreetMap } from "./street-map";
import { tourModes } from "./tour-map-model";
import { tourDashes, tourIconHtml, tourModeLabels } from "./tour-map-icons";

export function defaultTourMap(trip: Trip): TourMap | undefined {
  const stays = trip.stops.flatMap((stop, i) => {
    const point = routeStopPoint(trip, stop.name);
    return point
      ? [{ id: "stay-" + i, name: stop.name, point, major: true, stopIndex: i }]
      : [];
  });
  // Older imports and newly created trips may only have a country-level stay.
  // Use recognizable city names in scheduled addresses or explicit day origins.
  const daily = dayList(trip).flatMap((_, i) => {
    const origin = trip.dayOrigins?.[i + 1];
    const names = origin
      ? [origin]
      : trip.items
          .filter(
            (entry) =>
              entry.day === i + 1 &&
              !["flight", "task"].includes(entryKind(entry)),
          )
          .flatMap((entry) =>
            entry.address.split(",").map((part) => part.trim()),
          );
    const candidates = names.flatMap((name) => {
      const point = cityPoint(name, trip.country);
      return point ? [{ name, point }] : [];
    });
    const ranked = candidates
      .map((candidate) => ({
        ...candidate,
        count: candidates.filter(
          (other) => normalize(other.name) === normalize(candidate.name),
        ).length,
      }))
      .sort((a, b) => b.count - a.count);
    const city = ranked[0];
    return city
      ? [
          {
            id: "day-" + i,
            name: city.name,
            point: city.point,
            major: true,
            stopIndex: i,
          },
        ]
      : [];
  });
  const points = stays.length ? stays : daily;
  const places = points.filter(
    (p, i) =>
      points.findIndex((q) => normalize(q.name) === normalize(p.name)) === i,
  );
  if (!places.length) return;
  const legs = points.slice(1).flatMap((to, i) => {
    const from = points[i];
    if (
      normalize(from.name) === normalize(to.name) ||
      (stays.length && to.stopIndex !== from.stopIndex + 1)
    )
      return [];
    const estimate = trip.journeyEstimates?.find(
      (e) => e.from === from.name && e.to === to.name,
    )?.estimate.mode;
    const transfer = trip.items.find((entry) => {
      const title = normalize(entry.title);
      return (
        title.includes(normalize(from.name)) &&
        title.includes(normalize(to.name)) &&
        /\b(flight|fly|plane|coach|bus|train|rail|shinkansen|ferry|boat)\b/.test(
          title,
        )
      );
    });
    const title = normalize(transfer?.title || "");
    const documentedMode: TourMode | undefined = /\b(flight|fly|plane)\b/.test(
      title,
    )
      ? "flight"
      : /\b(coach|bus)\b/.test(title)
        ? "bus"
        : /\b(train|rail|shinkansen)\b/.test(title)
          ? "rail"
          : /\b(ferry|boat)\b/.test(title)
            ? "boat"
            : undefined;
    return [
      {
        from: places.find((p) => normalize(p.name) === normalize(from.name))!
          .id,
        to: places.find((p) => normalize(p.name) === normalize(to.name))!.id,
        mode:
          documentedMode ??
          inferMode(
            { ...from, title: from.name },
            { ...to, title: to.name },
            isJapanRailRoute(trip) ? "by train" : trip.title,
            estimate,
          ),
      },
    ];
  });
  const first = places[0],
    last = places.find(
      (p) => normalize(p.name) === normalize(points.at(-1)?.name || ""),
    );
  return {
    panels: [
      {
        title: "Main journey",
        width: 900,
        height: 620,
        places: places.map((p) => ({
          id: p.id,
          name: p.name,
          point: p.point,
          major: p.major,
          caption:
            p === first && last === first
              ? "Start / end"
              : p === first
                ? "Start"
                : p === last
                  ? "End"
                  : undefined,
        })),
        legs,
      },
    ],
    note: "Illustrative journey overview. Routes and transport modes may be estimated from the itinerary.",
  };
}

function TourPanelView({
  panel,
  scope,
  index,
}: {
  panel: TourPanel;
  scope: string;
  index: number;
}) {
  const [active, setActive] = useState("");
  const pins = useMemo<Pin[]>(
    () =>
      panel.places.map((p) => ({
        id: p.id,
        title: p.name,
        point: p.point,
        address: p.name,
        accuracy: p.approximate ? "approximate" : undefined,
      })),
    [panel],
  );
  const selected = panel.places.find((p) => p.id === active);
  return (
    <section
      className={
        "tour-panel" + (index === 0 ? " tour-main-panel" : " tour-detail-panel")
      }
      aria-label={panel.title}
    >
      {index > 0 && (
        <div className="tour-panel-heading">
          <strong>{panel.title}</strong>
          {panel.caption && <small>{panel.caption}</small>}
        </div>
      )}
      <StreetMap
        pins={pins}
        active={active}
        choose={(pin) => setActive(pin.id)}
        tourPanel={panel}
        routeScope={scope + ":tour:" + index}
      />
      {selected && (
        <div className="tour-map-selection">
          <span>
            <b>{selected.name}</b>
            {selected.caption && <small>{selected.caption}</small>}
          </span>
          <a
            href={
              "https://www.google.com/maps/search/?api=1&query=" +
              encodeURIComponent(
                [selected.point[1], selected.point[0]].join(","),
              )
            }
            target="_blank"
            rel="noreferrer"
            aria-label={"Open directions to " + selected.name}
          >
            <ArrowUpRight />
          </a>
        </div>
      )}
    </section>
  );
}

export function TourOverview({ map, scope }: { map: TourMap; scope: string }) {
  const modes = tourModes.filter((mode) =>
    map.panels.some((panel) => panel.legs.some((leg) => leg.mode === mode)),
  );
  return (
    <div className="tour-overview">
      <div
        className={
          "tour-panel-grid" +
          (map.panels.length > 1
            ? " with-details" +
              (map.panels.length === 2 ? " single-detail" : "")
            : "")
        }
      >
        <TourPanelView
          panel={map.panels[0]}
          scope={scope}
          index={0}
          key={map.panels[0].title}
        />
        {map.panels.length > 1 && (
          <div className="tour-detail-grid">
            {map.panels.slice(1).map((panel, i) => (
              <TourPanelView
                panel={panel}
                scope={scope}
                index={i + 1}
                key={i + ":" + panel.title}
              />
            ))}
          </div>
        )}
      </div>
      <div className="tour-legend" aria-label="Transport modes">
        {modes.map((mode) => (
          <span key={mode}>
            <svg width="32" height="12" viewBox="0 0 32 12" aria-hidden="true">
              <path
                d="M3 6H29"
                fill="none"
                stroke="currentColor"
                strokeWidth="3"
                strokeDasharray={tourDashes[mode]}
                strokeLinecap="round"
              />
              {mode === "rail" && (
                <path
                  d="M3 6H29"
                  fill="none"
                  stroke="var(--bg)"
                  strokeWidth="1"
                  strokeDasharray="1 6"
                />
              )}
            </svg>
            <span
              className="tour-legend-icon"
              aria-hidden="true"
              dangerouslySetInnerHTML={{ __html: tourIconHtml[mode] }}
            />
            <span>{tourModeLabels[mode]}</span>
          </span>
        ))}
      </div>
      <small className="tour-note">
        {map.note ||
          "Illustrative journey routes. Open the detailed map for individual itinerary stops."}
      </small>
    </div>
  );
}
