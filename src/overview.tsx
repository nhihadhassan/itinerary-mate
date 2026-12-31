import { PublicationSettings } from "./publication";
import {
  useEffect,
  useLayoutEffect,
  useState,
  useRef,
  lazy,
  Suspense,
  Component,
  type ReactNode,
} from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  ArrowLeft,
  ChevronDown,
  MessagesSquare,
  Coffee,
  Signpost,
  Waves,
  Plus,
} from "lucide-react";
import { Scene } from "./art";
import { Sheet, useAtlas } from "./context";
import { tripPath } from "./trip-url";
import {
  type Trip,
  type Entry,
  days,
  current,
  dayAt,
  dayList,
  ordered,
  clock,
  countries,
  entryKind,
  today as localToday,
} from "./domain";
import { entryPhoto, PlacePhoto, PhotoCredit } from "./experience-photos";
import { tripStage, totals, type TravelDetails } from "./overview-model";
import { TravelDetailsPanel } from "./overview-details";
import { useTravelDetails } from "./overview-store";
import { download } from "./store";
import { destinationLanguages, locales, groups } from "./phrases";
import cities from "./cities.json";
import { experienceFor } from "./guides";
import { Travellers } from "./travellers";
import { recapDayTitle, recapEntryTitle, recapHighlights } from "./recap";

const GeographicMap = lazy(() =>
  import("./geographic-map").then((m) => ({ default: m.GeographicMap })),
);
const topicIcons = [MessagesSquare, Coffee, Signpost, Waves];
export function useClock() {
  const [now, set] = useState(() => new Date());
  useEffect(() => {
    const refresh = () => set(new Date());
    const id = window.setInterval(refresh, 30000);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, []);
  return now;
}
function destinations(trip: Trip) {
  const names = countries.filter((country) =>
    trip.country.toLowerCase().includes(country.toLowerCase()),
  );
  for (const stop of trip.stops) {
    const matching = cities.filter(
      (c) => String(c[0]).toLowerCase() === stop.name.toLowerCase(),
    );
    const options = [...new Set(matching.map((c) => String(c[2])))];
    if (
      options.length === 1 &&
      countries.includes(options[0]) &&
      !names.includes(options[0])
    )
      names.push(options[0]);
  }
  return names.length ? names : [trip.country];
}
export function TripViewSwitch({
  base,
  selected,
}: {
  base: string;
  selected: "Overview" | "Plan";
}) {
  const [params] = useSearchParams();
  const query = params.has("day")
    ? "?day=" + encodeURIComponent(params.get("day")!)
    : "";
  return (
    <div className="trip-view-switch">
      <Link
        aria-label="Switch to overview"
        aria-current={selected === "Overview" ? "page" : undefined}
        className={selected === "Overview" ? "sel" : ""}
        to={base + "/overview" + query}
      >
        Overview
      </Link>
      <Link
        aria-label="Switch to plan"
        aria-current={selected === "Plan" ? "page" : undefined}
        className={selected === "Plan" ? "sel" : ""}
        to={base + query}
      >
        Plan
      </Link>
    </div>
  );
}
function Practice({
  trip,
  details,
  save,
  stage,
}: {
  trip: Trip;
  details: TravelDetails;
  save: (v: Partial<TravelDetails>) => Promise<boolean>;
  stage: string;
}) {
  const [params, setParams] = useSearchParams();
  const sheet = params.has("phrases");
  const previousSheet = useRef(sheet);
  useEffect(() => {
    if (previousSheet.current && !sheet)
      requestAnimationFrame(() =>
        document
          .getElementById("practice")
          ?.scrollIntoView({ block: "center" }),
      );
    previousSheet.current = sheet;
  }, [sheet]);
  const countries = destinations(trip);
  const stop =
    dayList(trip)[Math.max(0, Math.min(days(trip) - 1, current(trip) - 1))];
  const relevant =
    countries.find((country) =>
      cities.some((c) => c[0] === stop && c[2] === country),
    ) || countries[0];
  const destination =
    details.destination && countries.includes(details.destination)
      ? details.destination
      : relevant;
  const defaultLocale = destinationLanguages[destination]?.[0];
  const locale =
    details.locale && (details.locale === "personal" || locales[details.locale])
      ? details.locale
      : defaultLocale || "personal";
  const content = locales[locale];
  const phrases =
    locale === "personal" ? details.phrases : content?.phrases || [];
  const name =
    locale === "personal"
      ? details.personalLanguage || "Personal phrase sheet"
      : content?.name;
  const position = Math.min(
    Math.max(0, details.position || 0),
    Math.max(0, phrases.length - 1),
  );
  const [testing, test] = useState(false);
  const [revealed, reveal] = useState(false);
  const [started, start] = useState(false);
  const [adding, add] = useState<number>();
  const phrase = phrases[position];
  function move(index: number, quiz = testing) {
    test(quiz);
    reveal(false);
    void save({ position: (index + phrases.length) % phrases.length });
  }
  function openSheet() {
    setParams((p) => {
      const next = new URLSearchParams(p);
      next.set("phrases", "1");
      return next;
    });
    window.scrollTo(0, 0);
  }
  function closeSheet() {
    setParams((p) => {
      const next = new URLSearchParams(p);
      next.delete("phrases");
      return next;
    });
    requestAnimationFrame(() => {
      document.getElementById("practice")?.scrollIntoView({ block: "center" });
      const button = document.querySelector<HTMLButtonElement>(
        ".practice-test:not([disabled])",
      );
      button?.focus({ preventScroll: true });
    });
  }
  const chooser = (
    <div className="phrase-selectors">
      {countries.length > 1 && (
        <label>
          Destination
          <select
            value={destination}
            onChange={(e) => {
              test(false);
              reveal(false);
              void save({
                destination: e.target.value,
                locale: undefined,
                position: 0,
              });
            }}
          >
            {countries.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
      )}
      <label>
        Language
        <select
          value={locale}
          onChange={(e) => {
            test(false);
            reveal(false);
            void save({ locale: e.target.value, position: 0 });
          }}
        >
          {Object.entries(locales)
            .sort((a, b) => a[1].name.localeCompare(b[1].name))
            .map(([key, v]) => (
              <option key={key} value={key}>
                {v.name}
              </option>
            ))}
          <option value="personal">Personal bilingual sheet</option>
        </select>
      </label>
    </div>
  );
  const personal = locale === "personal" && (
    <>
      <p>
        {!defaultLocale
          ? "No built-in language sheet for " + destination + ". "
          : ""}
        Add your own bilingual phrases or choose a language above.
      </p>
      <label className="personal-language">
        Sheet language
        <input
          defaultValue={details.personalLanguage || ""}
          placeholder="Enter language name"
          onBlur={(e) => void save({ personalLanguage: e.target.value.trim() })}
        />
      </label>
      <button className="outline" onClick={() => add(-1)}>
        <Plus /> Add phrase
      </button>
    </>
  );
  return (
    <>
      <section
        className={
          "overview-practice" +
          (stage === "past" && !started ? " recap-practice" : "")
        }
        id="practice"
        hidden={sheet}
      >
        {stage === "past" && !started ? (
          <button className="blue" onClick={openSheet}>
            Phrase sheet <ArrowUpRight />
          </button>
        ) : (
          <>
            <Scene country={destination} />
            <div className="practice-inner">
              <div className="overview-heading">
                <b>
                  {name}
                  {phrase && " · " + groups[phrase.group]}
                </b>
                {phrase && (
                  <small>
                    {position + 1} / {phrases.length}
                  </small>
                )}
              </div>
              {chooser}
              {personal}
              {phrase && (
                <>
                  <div className="practice-answer" aria-live="polite">
                    {testing && !revealed ? (
                      <>
                        <h2>{phrase.english}</h2>
                        <p>How would you say this?</p>
                      </>
                    ) : (
                      <>
                        <h2
                          lang={locale === "personal" ? undefined : locale}
                          dir="auto"
                        >
                          {phrase.local}
                        </h2>
                        {phrase.pronunciation && (
                          <small className="phrase-reading">
                            {phrase.pronunciation}
                          </small>
                        )}
                        <p>{phrase.english}</p>
                      </>
                    )}
                  </div>
                  <div className="overview-heading practice-actions">
                    <div>
                      {testing ? (
                        <>
                          <button
                            className="practice-test"
                            onClick={() => reveal(true)}
                            disabled={revealed}
                          >
                            Show answer
                          </button>
                          <button
                            onClick={() => {
                              test(false);
                              reveal(false);
                            }}
                          >
                            End practice
                          </button>
                        </>
                      ) : (
                        <button
                          className="practice-test"
                          onClick={() => move(position + 1, true)}
                        >
                          Test yourself
                        </button>
                      )}
                      <button onClick={openSheet}>
                        Phrase sheet <ArrowUpRight />
                      </button>
                    </div>
                    <div>
                      <button
                        aria-label="Previous phrase"
                        onClick={() => move(position - 1)}
                      >
                        <ArrowLeft />
                      </button>
                      <button onClick={() => move(position + 1)}>
                        Next phrase <ArrowRight />
                      </button>
                    </div>
                  </div>
                </>
              )}
              {!phrase && (
                <button onClick={openSheet}>
                  Phrase sheet <ArrowUpRight />
                </button>
              )}
            </div>
          </>
        )}
      </section>
      {sheet && (
        <div className="phrase-sheet">
          <div className="overview-heading phrase-sheet-top">
            <button onClick={closeSheet}>
              <ArrowLeft /> Overview
            </button>
            <button onClick={() => window.print()}>Print / Save PDF</button>
          </div>
          <div className="phrase-banner">
            <Scene country={destination} />
            <div>
              <strong>{trip.title}</strong>
              <h1>{name}</h1>
              <b>{phrases.length} travel phrases · Choose one to practise</b>
            </div>
          </div>
          <div className="phrase-sheet-body">
            {chooser}
            {personal}
            <div className="phrase-groups">
              {groups.map((group, g) => {
                const Icon = topicIcons[g];
                return (
                  <section key={group}>
                    <h2>
                      <span className={"overview-icon icon-" + g}>
                        <Icon />
                      </span>
                      {group}
                    </h2>
                    {phrases.map(
                      (p, i) =>
                        p.group === g && (
                          <div className="phrase-row" key={i}>
                            <button
                              onClick={() => {
                                start(true);
                                move(i, true);
                                closeSheet();
                              }}
                            >
                              <span className="phrase-local">
                                <b
                                  lang={
                                    locale === "personal" ? undefined : locale
                                  }
                                  dir="auto"
                                >
                                  {p.local}
                                </b>
                                {p.pronunciation && (
                                  <small>{p.pronunciation}</small>
                                )}
                              </span>
                              <span>{p.english}</span>
                            </button>
                            {locale === "personal" && (
                              <>
                                <button
                                  aria-label={"Edit " + p.english}
                                  onClick={() => add(i)}
                                >
                                  Edit
                                </button>
                                <button
                                  aria-label={"Remove " + p.english}
                                  onClick={() =>
                                    void save({
                                      phrases: details.phrases.filter(
                                        (_, n) => i !== n,
                                      ),
                                      position: 0,
                                    })
                                  }
                                >
                                  ×
                                </button>
                              </>
                            )}
                          </div>
                        ),
                    )}
                  </section>
                );
              })}
            </div>
          </div>
        </div>
      )}
      {adding !== undefined && (
        <Sheet
          title={adding < 0 ? "Add personal phrase" : "Edit personal phrase"}
          close={() => add(undefined)}
        >
          <form
            className="overview-form"
            onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const phrase = {
                local: String(f.get("local")).trim(),
                english: String(f.get("english")).trim(),
                pronunciation: String(f.get("pronunciation")).trim(),
                group: Number(f.get("group")),
              };
              const next =
                adding < 0
                  ? [...details.phrases, phrase]
                  : details.phrases.map((p, i) => (i === adding ? phrase : p));
              if (await save({ phrases: next })) add(undefined);
            }}
          >
            <label>
              Local phrase
              <input
                name="local"
                defaultValue={details.phrases[adding]?.local}
                required
              />
            </label>
            <label>
              English meaning
              <input
                name="english"
                defaultValue={details.phrases[adding]?.english}
                required
              />
            </label>
            <label>
              Reading aid
              <input
                name="pronunciation"
                defaultValue={details.phrases[adding]?.pronunciation}
              />
            </label>
            <label>
              Category
              <select
                name="group"
                defaultValue={details.phrases[adding]?.group}
              >
                {groups.map((g, i) => (
                  <option key={g} value={i}>
                    {g}
                  </option>
                ))}
              </select>
            </label>
            <button className="primary">Save phrase</button>
          </form>
        </Sheet>
      )}
    </>
  );
}
function dayTitle(trip: Trip, day: number) {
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
function dateRange(trip: Trip) {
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
function OverviewMap({
  trip,
  day,
  select,
}: {
  trip: Trip;
  day: number;
  select: (entry: Entry) => void;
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
        <GeographicMap trip={trip} day={day} select={select} compact overview />
      </Suspense>
    </OverviewMapBoundary>
  );
}
export function Overview({ trip }: { trip: Trip }) {
  const now = useClock(),
    stage = tripStage(trip, now),
    duration = days(trip);
  const today = current(trip, now);
  const { data } = useAtlas();
  const base = tripPath(trip, data.trips);
  const nav = useNavigate();
  const [params] = useSearchParams();
  const sheet = params.has("phrases");
  const [openedOverview, markOverview] = useState(!sheet);
  useEffect(() => {
    if (!sheet) markOverview(true);
  }, [sheet]);
  const [expanded, expand] = useState(false);
  const [preview, setPreview] = useState<Entry>();
  const {
    details,
    save,
    status,
    conflict,
    resolve,
    retry,
    failed,
    retryRead,
    exportRecovery,
  } = useTravelDetails(trip.id);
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
    if (!itinerary || !map || sheet || expanded) return;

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
  const upcoming =
    stage === "active"
      ? Array.from({ length: duration - today + 1 }, (_, i) => today + i)
          .flatMap((d) => ordered(trip, d))
          .find((e) => {
            if (e.done || !e.time) return false;
            const zone = e.zone || trip.zone;
            const date = dayAt(trip.date, e.day - 1),
              localDate = localToday(zone, now);
            if (date !== localDate) return date > localDate;
            const localTime = new Intl.DateTimeFormat("en-GB", {
              timeZone: zone,
              hour: "2-digit",
              minute: "2-digit",
              hourCycle: "h23",
            }).format(now);
            return e.time.slice(0, 5) >= localTime;
          })
      : undefined;
  const recap = stage === "past" ? recapHighlights(trip) : [];
  const recapSection = recap.length > 0 && (
    <section id="highlights" className="overview-recap-highlights">
      <h2>Trip highlights</h2>
      <div className="overview-recap-cards">
        {recap.map(({ entry, title }) => (
          <Link
            key={entry.id}
            to={base + "?day=" + entry.day}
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
          Add places with catalogue photography to see highlights here.
        </p>
      )}
    </section>
  );
  if (failed)
    return (
      <main>
        <h1>Personal travel details need recovery</h1>
        <p>
          Your saved record is preserved. Export it before attempting recovery.
        </p>
        <div className="actions">
          <button className="primary" onClick={() => void exportRecovery()}>
            Export recovery record
          </button>
          <button className="outline" onClick={retryRead}>
            Retry
          </button>
          <Link to={base}>Open plan</Link>
        </div>
      </main>
    );
  if (!details) return <main>Opening travel details…</main>;
  const spending = totals(details, true);
  const spent =
    new Intl.NumberFormat("en", {
      style: "currency",
      currency: details.currency,
      currencyDisplay: "narrowSymbol",
    }).format(spending.total) +
    " " +
    details.currency;
  return (
    <div className={sheet ? "overview-root sheet-open" : "overview-root"}>
      {(!sheet || openedOverview) && (
        <div hidden={sheet}>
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
                {dateRange(trip)} · {duration} {duration === 1 ? "day" : "days"}{" "}
                · {duration - 1} {duration === 2 ? "night" : "nights"}
              </strong>
            </div>
          </div>
          <TripViewSwitch base={base} selected="Overview" />
          <main
            className={
              "overview-content" + (stage === "past" ? " overview-past" : "")
            }
          >
            {trip.id !== "sample" && <PublicationSettings trip={trip} />}
            <Travellers trip={trip} />
            <div className="overview-jumps">
              <div>
                <a href="#itinerary">Itinerary</a>
                <a href="#trip-map">Trip map</a>
                <a href="#budget">Budget</a>
                <a href="#flights">Flights</a>
                <a href="#practice">Phrases</a>
                <a href="#preparation">Visa & packing</a>
              </div>
              <Link
                to={
                  base +
                  (stage === "active"
                    ? "/today"
                    : stage === "past"
                      ? "?day=1"
                      : "")
                }
              >
                {stage === "active"
                  ? "Open Today"
                  : stage === "past"
                    ? "Revisit day 1"
                    : "Open plan"}{" "}
                <ArrowRight />
              </Link>
            </div>
            {stage === "undated" && (
              <div className="overview-note">
                <b>
                  {trip.stops.length} stays ·{" "}
                  {trip.items.filter((e) => e.day === 0).length} saved ideas ·{" "}
                  {
                    dayList(trip).filter((_, i) => !ordered(trip, i + 1).length)
                      .length
                  }{" "}
                  open days
                </b>
                <Link className="blue" to={base + "?settings=1"}>
                  Set dates <ArrowRight />
                </Link>
              </div>
            )}
            {stage === "active" && (
              <div className="overview-note">
                <b>
                  {duration - today} days remaining
                  {upcoming
                    ? " · Next timed commitment: Day " +
                      upcoming.day +
                      " · " +
                      clock(upcoming.time) +
                      " " +
                      upcoming.title
                    : ""}
                </b>
                <small>
                  {spent} recorded spending
                  {spending.partial ? " · Partial" : ""} ·{" "}
                  {
                    trip.items.filter(
                      (e) => e.done && e.day > 0 && entryKind(e) === "place",
                    ).length
                  }{" "}
                  completed visits
                </small>
              </div>
            )}
            {stage === "past" && recapSection}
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
                        <Link to={base + "?day=" + d}>
                          <div className="overview-day-label">
                            <b>
                              {stage === "active" && d === today
                                ? "Today"
                                : "Day " + d}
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
                                        (stage === "past" && e.done
                                          ? " ✓"
                                          : ""),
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
                  {expanded
                    ? "Show fewer days"
                    : "View all " + duration + " days"}{" "}
                  <ChevronDown />
                </button>
              </section>
              <section id="trip-map" ref={mapRef}>
                <div className="overview-heading">
                  <h2>Trip map</h2>
                  <Link className="blue" to={base + "/map"}>
                    Expand <ArrowUpRight />
                  </Link>
                </div>
                <OverviewMap
                  trip={trip}
                  day={first}
                  select={(e) =>
                    nav(base + (e.day ? "?day=" + e.day : "/places"))
                  }
                />
                <small>{trip.stops.map((s) => s.name).join(" → ")}</small>
              </section>
            </div>
            {stage !== "past" && highlights}
          </main>
        </div>
      )}
      <div className={sheet ? "" : "overview-content overview-lower"}>
        <Practice trip={trip} details={details} save={save} stage={stage} />
        {!sheet && (
          <>
            <TravelDetailsPanel
              trip={trip}
              details={details}
              save={save}
              base={base}
              stage={stage}
              destinations={destinations(trip)}
            />
            <small role="status">{status}</small>{" "}
            {status.includes("sync unavailable") && (
              <button className="blue" onClick={retry}>
                Retry sync
              </button>
            )}
            {conflict && (
              <div className="overview-note">
                <div>
                  <b>Personal details have competing versions.</b>
                  <p>Export both versions before choosing.</p>
                  <button
                    onClick={() =>
                      download("atlas-personal-conflict", {
                        local: details,
                        remote: conflict,
                      })
                    }
                  >
                    Export versions
                  </button>
                </div>
                <button onClick={() => void resolve(true)}>
                  Keep my version
                </button>
                <button onClick={() => void resolve(false)}>
                  Use other version
                </button>
              </div>
            )}
          </>
        )}
      </div>
      {preview && (
        <Sheet title={preview.title} close={() => setPreview(undefined)}>
          <PlacePhoto photo={entryPhoto(preview)} title={preview.title} />
          {entryPhoto(preview) && <PhotoCredit photo={entryPhoto(preview)!} />}
          <Link className="primary" to={base + "?day=" + preview.day}>
            Open day {preview.day}
            <ArrowRight />
          </Link>
        </Sheet>
      )}
    </div>
  );
}
