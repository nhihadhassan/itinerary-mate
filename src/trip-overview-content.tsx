import {
  Component,
  lazy,
  Suspense,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ArrowUpRight, ChevronDown } from "lucide-react";
import {
  clock,
  current,
  days,
  dayAt,
  ordered,
  type Entry,
  type Trip,
} from "./domain";
import { tripStage } from "./overview-model";
import { dayTitle } from "./trip-hero";
import { recapDayTitle, recapEntryTitle, recapHighlights } from "./recap";
import { entryPhoto, PlacePhoto } from "./experience-photos";

const GeographicMap = lazy(() =>
  import("./geographic-map").then((m) => ({ default: m.GeographicMap })),
);

class OverviewMapBoundary extends Component<
  { children: ReactNode; fallback: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
function RouteSummary({ trip }: { trip: Trip }) {
  return (
    <div className="overview-map-fallback">
      <b>Trip route</b>
      <p>Interactive map unavailable. Your planned route is still available.</p>
      <ol>
        {trip.stops.map((stop, i) => (
          <li key={i}>
            {stop.name} · {stop.nights} {stop.nights === 1 ? "night" : "nights"}
          </li>
        ))}
      </ol>
    </div>
  );
}
export function OverviewMap({
  trip,
  day,
  select,
  expanded = false,
}: {
  trip: Trip;
  day: number;
  select: (entry: Entry) => void;
  expanded?: boolean;
}) {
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
  if (!online && !trip.tourMap) return <RouteSummary trip={trip} />;
  return (
    <OverviewMapBoundary fallback={<RouteSummary trip={trip} />}>
      <Suspense
        fallback={
          <div className="overview-map-loading" role="status">
            <p>Opening map…</p>
          </div>
        }
      >
        <GeographicMap
          trip={trip}
          day={day}
          select={select}
          compact={!expanded}
          overview
        />
      </Suspense>
    </OverviewMapBoundary>
  );
}
export function ItineraryGrid({
  trip,
  now,
  dayHref,
  mapHref,
  select,
}: {
  trip: Trip;
  now: Date;
  dayHref: (day: number) => string;
  mapHref: string;
  select: (entry: Entry) => void;
}) {
  const stage = tripStage(trip, now),
    duration = days(trip),
    today = current(trip, now);
  const [expanded, expand] = useState(false);
  const first = stage === "active" ? today : 1;
  const minimumDays = Math.min(4, duration);
  const previewStart = Math.min(first, duration - minimumDays + 1);
  const [previewCount, setPreviewCount] = useState(minimumDays);
  const itineraryRef = useRef<HTMLElement>(null);
  const mapRef = useRef<HTMLElement>(null);
  const start = expanded ? 1 : previewStart;
  const end = expanded
    ? duration
    : Math.min(duration, start + Math.max(minimumDays, previewCount) - 1);
  const showToggle = expanded || start > 1 || end < duration;

  useLayoutEffect(() => {
    const itinerary = itineraryRef.current;
    const map = mapRef.current;
    if (!itinerary || !map || expanded) return;

    const measure = () => {
      // Stacked columns have no adjacent space to fill.
      if (
        map.getBoundingClientRect().left <=
        itinerary.getBoundingClientRect().left
      ) {
        setPreviewCount(minimumDays);
        return;
      }

      // Measure the actual rows, including wrapped text and fixed commitments.
      // Reveal them only during this synchronous layout measurement.
      itinerary.dataset.measuring = "";
      try {
        const rows = Array.from(
          itinerary.querySelectorAll(".overview-days > li"),
        );
        const toggle = itinerary.querySelector(".overview-day-toggle")!;
        const mapBottom = map.getBoundingClientRect().bottom;
        const allFit =
          previewStart === 1 &&
          rows[rows.length - 1]?.getBoundingClientRect().bottom <= mapBottom;
        const limit =
          mapBottom - (allFit ? 0 : toggle.getBoundingClientRect().height);
        const fitting = rows.filter(
          (row) => row.getBoundingClientRect().bottom <= limit,
        ).length;
        setPreviewCount(Math.max(minimumDays, fitting));
      } finally {
        delete itinerary.dataset.measuring;
      }
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(map);
    observer.observe(itinerary);
    return () => observer.disconnect();
  });
  return (
    <div className="overview-grid">
      <section id="itinerary" ref={itineraryRef}>
        <div className="overview-heading">
          <h2>
            {stage === "active"
              ? "Today & next"
              : stage === "past"
                ? "Day by day"
                : "Trip at a glance"}
          </h2>
          <small>{duration} days</small>
        </div>
        <ol className="overview-days">
          {Array.from(
            { length: duration - start + 1 },
            (_, i) => start + i,
          ).map((d) => {
            const items = ordered(trip, d);
            return (
              <li
                key={d}
                className={[
                  stage === "active" && d === today ? "is-today" : "",
                  d > end ? "overview-preview-hidden" : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
              >
                <Link to={dayHref(d)}>
                  <div className="overview-day-label">
                    <b>
                      {stage === "active" && d === today ? "Today" : "Day " + d}
                    </b>
                    {trip.date && (
                      <small>
                        {new Date(
                          dayAt(trip.date, d - 1) + "T12:00Z",
                        ).toLocaleDateString("en", {
                          month: "short",
                          day: "numeric",
                          timeZone: "UTC",
                        })}
                      </small>
                    )}
                  </div>
                  <div>
                    <b>
                      {stage === "past"
                        ? recapDayTitle(trip, items, dayTitle(trip, d))
                        : dayTitle(trip, d)}
                    </b>
                    <small>
                      {items.length
                        ? items
                            .slice(0, 3)
                            .map(
                              (e) =>
                                (e.time ? clock(e.time) + " " : "") +
                                recapEntryTitle(e) +
                                (stage === "past" && e.done ? " ✓" : ""),
                            )
                            .join(" · ") +
                          (items.length > 3
                            ? " · +" + (items.length - 3) + " more"
                            : "")
                        : "Open day"}
                    </small>
                    {items.some((e) => e.locked) && (
                      <small>Fixed commitment</small>
                    )}
                  </div>
                  <ArrowRight />
                </Link>
              </li>
            );
          })}
        </ol>
        <button
          className={
            "blue overview-day-toggle" +
            (showToggle ? "" : " overview-preview-hidden")
          }
          onClick={() => expand(!expanded)}
          aria-expanded={expanded}
        >
          {expanded ? "Show fewer days" : "View all " + duration + " days"}{" "}
          <ChevronDown />
        </button>
      </section>
      <section id="trip-map" ref={mapRef}>
        <div className="overview-heading">
          <h2>Trip map</h2>
          <Link className="blue" to={mapHref}>
            Expand <ArrowUpRight />
          </Link>
        </div>
        <OverviewMap trip={trip} day={first} select={select} />
        <small>{trip.stops.map((s) => s.name).join(" → ")}</small>
      </section>
    </div>
  );
}

export function TripHighlights({
  trip,
  now,
  dayHref,
  setPreview,
  readOnly = false,
}: {
  trip: Trip;
  now: Date;
  dayHref: (day: number) => string;
  setPreview: (entry: Entry) => void;
  readOnly?: boolean;
}) {
  const stage = tripStage(trip, now);
  const photos = trip.items
    .filter((e) => e.day > 0 && entryPhoto(e))
    .sort((a, b) =>
      stage === "past"
        ? Number(Boolean(b.done)) - Number(Boolean(a.done)) ||
          Number(b.idea?.priority === "Must do") -
            Number(a.idea?.priority === "Must do") ||
          a.day - b.day
        : Number(b.idea?.priority === "Must do") -
            Number(a.idea?.priority === "Must do") || a.day - b.day,
    );
  const uniquePhotos = photos
    .filter(
      (e, i) =>
        photos.findIndex((p) => entryPhoto(p)?.path === entryPhoto(e)?.path) ===
        i,
    )
    .slice(0, 8);
  const recap = stage === "past" ? recapHighlights(trip) : [];
  const recapSection = recap.length > 0 && (
    <section id="highlights" className="overview-recap-highlights">
      <h2>Trip highlights</h2>
      <div className="overview-recap-cards">
        {recap.map(({ entry, title }) => (
          <Link
            key={entry.id}
            to={dayHref(entry.day)}
            className="overview-recap-card"
          >
            {entryPhoto(entry) && (
              <PlacePhoto thumbnail photo={entryPhoto(entry)} title={title} />
            )}
            <span>
              <small>Day {entry.day}</small>
              <b>{title}</b>
            </span>
            <ArrowUpRight aria-hidden="true" />
          </Link>
        ))}
      </div>
    </section>
  );
  const highlights = (
    <section className="overview-highlights" id="highlights">
      <h2>{stage === "past" ? "Trip highlights" : "Places to see"}</h2>
      {uniquePhotos.length ? (
        <div className="overview-photos">
          {uniquePhotos.map((e) => (
            <button
              key={e.id}
              onClick={() => setPreview(e)}
              className="overview-photo"
            >
              <PlacePhoto photo={entryPhoto(e)} title={e.title} />
              <span>
                <b>{e.title}</b>
                <small>
                  Day {e.day} · {e.done ? "Visited" : "Planned"} · Catalogue
                  photo <ArrowUpRight />
                </small>
              </span>
            </button>
          ))}
        </div>
      ) : (
        <p className="overview-muted">
          {readOnly
            ? "No catalogue photos are available for this trip yet."
            : "Add places with catalogue photography to see highlights here."}
        </p>
      )}
    </section>
  );
  return stage === "past" ? recapSection : highlights;
}
