import { NotFound } from "./not-found";
import { PublicationSettings, JoinedTrips } from "./publication";
import { TripViewSwitch, useClock } from "./trip-navigation";
import { JourneyEstimateForm } from "./journey-estimate";
import { Fragment, lazy, Suspense, useEffect, useRef, useState } from "react";
import {
  Link,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import {
  ArrowRight,
  Plus,
  TrainFront,
  Footprints,
  Ticket,
  Check,
  MoreHorizontal,
  Undo2,
  GripVertical,
  ArrowUp,
  ArrowDown,
  Minus,
  MapPin,
  Plane,
  BedDouble,
  ClipboardList,
} from "lucide-react";
import { useAtlas, Sheet, Back } from "./context";
import { Art, Scene } from "./art";
import { AtlasCalendar } from "./calendar";
import { IdeasBoard } from "./ideas";
import { PlanningChoice } from "./start-choice";
import {
  startTrip,
  areaFor,
  clearInvalidAnchors,
  estimateFrom,
  fitRoute,
  previewStart,
  intervalFit,
  type StartChoice,
} from "./planning";
import { entryPhoto, PlacePhoto, PhotoCredit } from "./experience-photos";
const Overview = lazy(() => import("./overview").then((module) => ({ default: module.Overview })));
const GuestTrip = lazy(() => import("./guest-trip").then((module) => ({ default: module.GuestTrip })));
const GeographicMap = lazy(() =>
  import("./geographic-map").then((module) => ({
    default: module.GeographicMap,
  })),
);
import { guideFor } from "./guides";
import { db, saveTicket, ticketFile } from "./store";
import {
  routes,
  createTrip,
  today,
  current,
  days,
  dayAt,
  dateLabel,
  dayList,
  ordered,
  uid,
  clock,
  blank,
  example,
  move,
  nudge,
  replan,
  fixed,
  entryKind,
  type Trip,
  type Entry,
} from "./domain";
import { same } from "./merge";
import { resolveTrip, tripPath, tripSegment } from "./trip-url";
function range(t: Trip) {
  return t.date
    ? dateLabel(t.date) + " – " + dateLabel(dayAt(t.date, days(t) - 1))
    : "Dates flexible";
}
export function Trips() {
  const now = useClock();
  const { update: store, data: library, toast } = useAtlas();
  const [params, query] = useSearchParams();
  const demo = params.get("preview") === "1";
  const [examples] = useState(() =>
    [
      createTrip(routes[0], undefined, dayAt(today("Asia/Tokyo"), 12)),
      createTrip(routes[6], undefined, "2026-07-11"),
      createTrip(routes[7], undefined, "2026-06-08"),
    ].map((t) => ({ ...t, title: t.country })),
  );
  function adopt() {
    const fresh = examples.filter(
      (t) => !library.trips.some((v) => !v.deleted && v.source === t.source),
    );
    store({ trips: [...library.trips, ...fresh] });
    toast(
      fresh.length
        ? "Added " + fresh.length + (fresh.length > 1 ? " trips" : " trip")
        : "Those samples are already in your trips",
    );
    query({});
  }

  const { data, update } = useAtlas(),
    [tab, set] = useState(
      data.trips.some((t) => !t.deleted && !t.date) ? "Dreaming" : "Past trips",
    );
  const list = (demo ? examples : data.trips).filter((t) => !t.deleted),
    up = list
      .filter((t) => t.date && current(t,now) <= days(t))
      .sort((a,b)=>Number(current(b,now)>0)-Number(current(a,now)>0)||a.date.localeCompare(b.date));
  const first = up[0],
    others =
      tab === "Recently deleted"
        ? data.trips.filter((t) => t.deleted)
        : list.filter((t) =>
            tab === "Dreaming" ? !t.date : t.date && current(t,now) > days(t),
          );
  useEffect(() => {
    if (tab === "Recently deleted" && !data.trips.some((t) => t.deleted))
      set("Past trips");
  }, [data.trips, tab]);
  return (
    <main>
      <div className="row">
        <h1>My trips{demo && <small className="demo">Preview</small>}</h1>
        <Link className="primary" to="/trips/new">
          <Plus />
          New trip
        </Link>
      </div>
      {first ? (
        <>
          <Link
            className="bigtrip"
            to={
              demo
                ? "/routes/" + first.source
                : tripPath(first, data.trips) + (current(first,now) > 0 ? "/today" : "/overview")
            }
          >
            <Scene country={first.country} />
            <b>
              {current(first,now) > 0
                ? "Day " + current(first,now)
                : current(first,now) === 0
                  ? "Tomorrow"
                  : "In " + (1 - current(first,now)) + " days"}
            </b>
            <h1 className={first.title.length > 24 ? "long" : ""}>
              {first.title}
            </h1>
            <strong>{range(first)}</strong>
            <span className="black">
              Open trip <ArrowRight />
            </span>
          </Link>
          {up.slice(1).map((t) => (
            <Link className="row stop" to={tripPath(t, data.trips) + (current(t,now)>0 ? "/today" : "/overview")} key={t.id}>
              {t.title}
              <ArrowRight />
            </Link>
          ))}
        </>
      ) : (
        <section>
          <h2>Where to next?</h2>
          <Link className="blue" to="/">
            Explore itineraries <ArrowRight />
          </Link>
        </section>
      )}
      {!demo && <JoinedTrips />}
      <div className="tabs">
        {[
          "Past trips",
          "Dreaming",
          ...(data.trips.some((t) => t.deleted) ? ["Recently deleted"] : []),
        ].map((v) => (
          <button
            key={v}
            className={tab === v ? "sel" : ""}
            aria-pressed={tab === v}
            onClick={() => set(v)}
          >
            {v}
          </button>
        ))}
      </div>
      <div className="history">
        {others.map((t) => (
          <article key={t.id}>
            {t.deleted ? (
              <button
                onClick={() =>
                  update({
                    trips: data.trips.map((x) =>
                      x.id === t.id ? { ...x, deleted: undefined } : x,
                    ),
                  })
                }
              >
                Restore {t.title}
              </button>
            ) : (
              <Link to={demo ? "/routes/" + t.source : tripPath(t, data.trips) + "/overview"}>
                <div className="cover">
                  <Art country={t.country} />
                  {t.date && <div className="stamp">{t.country}</div>}
                </div>
                <h3>{t.title}</h3>
                {range(t)}
              </Link>
            )}
          </article>
        ))}
      </div>
      {!others.length && <p>No {tab.toLowerCase()} yet.</p>}
      <div className="chips">
        {demo ? (
          <>
            <button className="outline" onClick={adopt}>
              Add samples to my trips
            </button>
            <Link to="/trips">Leave preview</Link>
          </>
        ) : (
          <Link className="outline" to="/trips?preview=1">
            Preview sample trips
          </Link>
        )}
      </div>
      <Link className="blue" to="/trips/sample/today">
        Preview a travel day <ArrowRight />
      </Link>
    </main>
  );
}
export function NewTrip() {
  const { data, update } = useAtlas(),
    nav = useNavigate();
  const [destination, setDestination] = useState("");
  const [date, setDate] = useState("");
  const guide = guideFor(destination);
  const [choice, choose] = useState<StartChoice>("flexible");
  const [length, setLength] = useState(7);
  const [stays, setStays] = useState<
    { name: string; nights: number; origin?: string }[]
  >([]);
  const city =
    guide?.experiences.find(
      (e) => e.city.toLowerCase() === destination.trim().toLowerCase(),
    )?.city ||
    guide?.city ||
    destination;
  const slots = stays.length
    ? stays
    : [{ name: city, nights: length - 1, origin: "" }];
  const actualDays = 1 + slots.reduce((sum, s) => sum + s.nights, 0);
  const changeStay = (index: number, patch: Partial<(typeof slots)[number]>) =>
    setStays(slots.map((s, i) => (i === index ? { ...s, ...patch } : s)));
  return (
    <main className="form new-trip">
      <Back to="/trips" label="My trips" />
      <h1>New trip</h1>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const t = blank(
            String(f.get("title")).trim(),
            actualDays,
            String(f.get("date")),
            String(f.get("zone")),
          );
          if (guide) t.country = guide.country;
          t.stops = slots.map((s) => ({
            ...s,
            name: s.name.trim() || t.title,
            origin: s.origin?.trim() || undefined,
          }));
          update({ trips: [startTrip(t, choice), ...data.trips] });
          nav(
            tripPath(t, [...data.trips, t]) + (choice === "flexible" ? "/places" : "?day=1"),
          );
        }}
      >
        <label>
          Where to?
          <input
            required
            pattern=".*\S.*"
            title="Enter a name"
            maxLength={90}
            name="title"
            value={destination}
            onChange={(e) => {
              setDestination(e.target.value);
              setStays([]);
            }}
            placeholder="A city, country or trip name"
          />
        </label>
        {guide && (
          <div className="destination-hint">
            <Art country={guide.country} />
            <div>
              <strong>{guide.country} guide</strong>
              <p>{guide.experiences.length} ideas ready to explore.</p>
            </div>
          </div>
        )}
        <label>
          Days
          <input
            type="number"
            name="days"
            value={actualDays}
            onChange={(e) => {
              const n = Number(e.target.value);
              if (!stays.length) {
                setLength(n);
                return;
              }
              const previous = slots
                .slice(0, -1)
                .reduce((sum, s) => sum + s.nights, 0);
              if (n > previous)
                changeStay(slots.length - 1, { nights: n - previous - 1 });
            }}
            min={1}
            max={366}
            required
          />
        </label>
        <AtlasCalendar
          name="date"
          label="Start date"
          value={date}
          onChange={setDate}
        />
        <Zone
          key={guide?.zone || "Toronto"}
          zone={guide?.zone || "America/Toronto"}
        />
        {guide && (
          <small className="muted">
            Local trip time · Toronto is your default for other new trips.
          </small>
        )}
        <h2>Where you'll be</h2>
        <div className="stay-timeline">
          {slots.map((stay, i) => (
            <div className="stay-editor" key={i}>
              <p className="muted stay-date">
                {stay.nights + Number(i === slots.length - 1)} days
                {date &&
                  " · " +
                    dateLabel(
                      dayAt(
                        date,
                        slots.slice(0, i).reduce((sum, s) => sum + s.nights, 0),
                      ),
                    )}
              </p>
              <label>
                Stay {i + 1}
                <input
                  required
                  value={stay.name}
                  onChange={(e) => changeStay(i, { name: e.target.value })}
                />
              </label>
              <label>
                Nights
                <input
                  type="number"
                  min={i === slots.length - 1 ? 0 : 1}
                  max={365}
                  required
                  value={stay.nights}
                  onChange={(e) =>
                    changeStay(i, { nights: Number(e.target.value) })
                  }
                />
              </label>
              <label>
                Starting area
                <input
                  value={stay.origin || ""}
                  placeholder="Neighbourhood (optional)"
                  onChange={(e) => changeStay(i, { origin: e.target.value })}
                />
              </label>
              {slots.length > 1 && (
                <button
                  type="button"
                  className="blue"
                  onClick={() => setStays(slots.filter((_, j) => j !== i))}
                >
                  Remove stay
                </button>
              )}
            </div>
          ))}
        </div>
        <button
          className="outline"
          type="button"
          onClick={() =>
            setStays([
              ...slots,
              {
                name: guide?.country === "Brazil" ? "Ilha Grande" : "",
                nights: 0,
              },
            ])
          }
        >
          <Plus /> Add stay
        </button>
        <PlanningChoice value={choice} change={choose} />
        <button
          className="primary"
          disabled={
            actualDays > 366 ||
            slots.some((s, i) => s.nights < Number(i < slots.length - 1))
          }
        >
          Create trip <ArrowRight />
        </button>
      </form>
    </main>
  );
}
function Zone({ zone = "America/Toronto" }: { zone?: string }) {
  return (
    <label>
      Time zone
      <select name="zone" defaultValue={zone}>
        {[...new Set([zone, ...Intl.supportedValuesOf("timeZone")])].map(
          (z) => (
            <option key={z}>{z}</option>
          ),
        )}
      </select>
    </label>
  );
}
export function Plan() {
  const { id, view } = useParams(),
    { data, update } = useAtlas(),
    [sample] = useState(example);
  const { search, hash } = useLocation();
  const navigate = useNavigate();
  const loaded = useRef<{ segment?: string; tripId: string }>(undefined);
  const previous = loaded.current?.segment === id ? loaded.current : undefined;
  const t = id === "sample" ? { ...sample, id: "sample" } : previous
    ? data.trips.find((trip) => trip.id === previous.tripId)
    : resolveTrip(id, data.trips);
  if (t) loaded.current = { segment: id, tripId: t.id };
  const canonical = t && id !== "sample" ? tripSegment(t, data.trips) : id;
  useEffect(() => {
    if (t && !t.deleted && canonical !== id) {
      navigate(tripPath(t, data.trips) + (view ? "/" + view : "") + search + hash, { replace: true });
    }
  }, [canonical, id, t, data.trips, view, search, hash, navigate]);
  if (view && !["overview", "today", "map", "places"].includes(view)) return <NotFound />;
  if (!t) return <GuestTrip tripKey={id} />;
  if (t.deleted)
    return (
      <main>
        <Back to="/trips" label="My trips" />
        <h1>Trip unavailable</h1>
        {t?.deleted && (
          <button
            className="primary"
            onClick={() =>
              update({
                trips: data.trips.map((v) =>
                  v.id === t.id ? { ...v, deleted: undefined } : v,
                ),
              })
            }
          >
            Restore this trip
          </button>
        )}
      </main>
    );
  if(view === "overview") return <Overview key={t.id} trip={id==="sample"?{...t,id:"sample"}:t}/>;
  return <Planner key={t.id} trip={t} sample={id === "sample"} view={view} />;
}
function Planner({
  trip,
  sample,
  view,
}: {
  trip: Trip;
  sample: boolean;
  view?: string;
}) {
  const { data, update, toast } = useAtlas(),
    [params, query] = useSearchParams(),
    nav = useNavigate();
  const [demo, demoSet] = useState(trip),
    t = sample ? demo : trip;
  const today = sample ? 4 : Math.min(days(t), Math.max(1, current(t)));
  const [picked, set] = useState(
      Math.max(
        1,
        Math.min(days(t), Math.trunc(Number(params.get("day")) || today)),
      ),
    ),
    [edit, change] = useState<Entry>(),
    [config, show] = useState(params.has("settings")),
    [settingsDate, setSettingsDate] = useState(trip.date),
    [undo, remember] = useState<{
      before: Trip;
      after: Trip;
      label: string;
    }>(),
    [ticket, file] = useState<{ key: string; blob: Blob }>();
  useEffect(() => {
    const value = Number(params.get("day"));
    if (value >= 1 && value <= days(t)) set(value);
  }, [params, days(t)]);
  // Undo can shorten the trip below the day that was open.
  const inTrip = sample || (current(t) >= 1 && current(t) <= days(t));
  const d = view === "today" && inTrip ? today : Math.min(picked, days(t));
  const base = sample ? "/trips/sample" : tripPath(t, data.trips),
    places = view === "places",
    guidedPlaces = places && !sample,
    map = view === "map",
    active = view === "today",
    list = ordered(t, d),
    next = list.find((i) => !i.done),
    later = list.filter((i) => !i.done && i !== next);
  const title =
    sample && d === 4 ? "Sacred Valley" : dayList(t)[d - 1] || t.title;
  const key = t.id + "-" + next?.id;
  const stored = !sample && ticket?.key === key ? ticket.blob : undefined;
  useEffect(() => {
    let alive = true;
    file(undefined);
    if (sample || !next) return;
    db.then((b) => b.get("files", key))
      .then((v) => {
        const blob = ticketFile(v);
        if (alive && blob) file({ key, blob });
      })
      .catch(() => {
        if (alive) toast("Tickets unavailable on this device");
      });
    return () => {
      alive = false;
    };
  }, [key, sample]);
  const [drag, lift] = useState<string>(),
    [over, hover] = useState<string>();
  const target = (x: number, y: number) =>
    document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-drop]")
      ?.dataset.drop;
  function drop(to?: string) {
    const item = t.items.find((i) => i.id === drag);
    lift(undefined);
    hover(undefined);
    if (!item || !to) return;
    if (fixed(item)) return toast("Edit the booking explicitly to move it");
    const [kind, value] = to.split(":");
    const other = t.items.find((i) => i.id === value);
    if (kind === "day") {
      if (Number(value) === item.day) return;
      save(
        { ...t, items: move(t.items, item.id, Number(value)) },
        "Moved " + item.title,
      );
      toast("Moved to Day " + value);
    } else if (other && other.id !== item.id) {
      if (item.time || other.time)
        return toast("Timed stops stay in time order");
      const down =
        list.findIndex((i) => i.id === item.id) <
        list.findIndex((i) => i.id === other.id);
      const before = down ? list[list.indexOf(other) + 1]?.id : other.id;
      save(
        { ...t, items: move(t.items, item.id, d, before) },
        "Moved " + item.title,
      );
    }
  }
  function reorder(id: string, step: -1 | 1) {
    const item = t.items.find((i) => i.id === id);
    if (item && fixed(item))
      return toast("Edit the booking explicitly to move it");
    const items = nudge(t, id, step);
    if (items === t.items) return;
    save({ ...t, items }, "Moved " + item?.title);
    toast("Moved " + item?.title + (step < 0 ? " earlier" : " later"));
  }
  function add() {
    change({
      id: uid(),
      day: places ? 0 : d,
      title: "",
      address: "",
      time: "",
    });
  }
  useEffect(() => {
    if (params.has("add")) {
      const kind = params.get("add");
      const wantDay = Number(params.get("day")) || d;
      change({
        id: uid(),
        day: kind === "idea" ? 0 : wantDay,
        title: "",
        address: "",
        time: "",
        locked: kind === "booking" || undefined,
      });
      query({ day: String(wantDay) }, { replace: true });
    }
  }, [params]);
  function save(v: Trip, label = "Trip updated") {
    v = clearInvalidAnchors(v);
    remember({ before: t, after: v, label });
    if (sample) demoSet(v);
    else
      update({
        trips: data.trips.map((item) => (item.id === v.id ? v : item)),
      });
  }
  function item(e: Entry, remove = false) {
    const verb = remove
      ? "Removed "
      : !t.items.some((i) => i.id === e.id)
        ? "Added "
        : "Saved ";
    save(
      {
        ...t,
        items: remove
          ? t.items.filter((i) => i.id !== e.id)
          : t.items.some((i) => i.id === e.id)
            ? t.items.map((i) => (i.id === e.id ? e : i))
            : [...t.items, e],
      },
      verb + e.title,
    );
    change(undefined);
  }
  function link(i: Entry) {
    return i.address.startsWith("https://")
      ? i.address
      : "https://www.google.com/maps/search/?api=1&query=" +
          encodeURIComponent(i.address || i.title);
  }
  // Imported and shared trips can carry any web address as a "place".
  function check(event: React.MouseEvent, i: Entry) {
    if (!i.address.startsWith("https://")) return;
    let host = "";
    try {
      host = new URL(i.address).hostname;
    } catch {}
    if (
      [
        "google.com",
        "www.google.com",
        "maps.google.com",
        "maps.apple.com",
        "maps.app.goo.gl",
      ].includes(host)
    )
      return;
    if (!confirm("Open " + (host || "this link") + "?")) event.preventDefault();
  }
  return (
    <>
      <div
        className={
          "banner compact trip-plan-hero" +
          (places && !sample ? " places-hero" : "")
        }
      >
        <Scene country={t.country} />
        <button
          className="back"
          onClick={() => {
            setSettingsDate(t.date);
            show(true);
          }}
        >
          <span>Trip settings</span> <MoreHorizontal />
        </button>
        <h1 className={!places && t.title.length > 24 ? "long" : ""}>
          {places ? "Places" : t.title}
        </h1>
        <strong>
          {places && !sample ? (
            (t.date ? dateLabel(t.date) + " · " : "") + days(t) + " days"
          ) : (
            <>
              {t.date && dateLabel(dayAt(t.date, d - 1)) + " · "}Day {d} of{" "}
              {days(t)}
            </>
          )}
          {sample && " · Demo"}
        </strong>
      </div>
      {!map && !places && <TripViewSwitch base={base} selected="Plan"/>}
      {!sample && !map && !places && <div className="publication-plan"><PublicationSettings trip={t} /></div>}
      <div
        className={
          "split planner " + (map ? "map-view" : active ? "" : "listmode")
        }
      >
        <section>
          {active ? (
            <>
              {next ? (
                <>
                  <strong>
                    <TrainFront /> Up next · {clock(next.time) || "Flexible"}
                  </strong>
                  <h1>{next.title}</h1>
                  {entryPhoto(next) && (
                    <PlacePhoto
                      photo={entryPhoto(next)}
                      title={next.title}
                      className="today-experience-photo"
                    />
                  )}
                  <p>
                    {sample && next.title === "Inca Rail"
                      ? "Ollantaytambo → Aguas Calientes"
                      : next.address}
                  </p>
                  {next.note && <p>{next.note}</p>}
                  {sample && next.title === "Inca Rail" && (
                    <p>
                      <Footprints /> 13 min walk to station
                    </p>
                  )}
                  <div className="actions">
                    {next.address.trim() && entryKind(next) !== "task" && (
                      <a
                        href={link(next)}
                        onClick={(e) => check(e, next)}
                        target="_blank"
                        rel="noreferrer"
                        className="primary"
                      >
                        Directions
                      </a>
                    )}
                    {stored ? (
                      <button
                        className="outline"
                        onClick={() => {
                          const url = URL.createObjectURL(stored);
                          window.open(url, "_blank", "noopener");
                          setTimeout(() => URL.revokeObjectURL(url), 60000);
                        }}
                      >
                        <Ticket />
                        View ticket
                      </button>
                    ) : sample ? (
                      <button className="outline" onClick={() => change(next)}>
                        <Ticket />
                        View details
                      </button>
                    ) : (
                      <label className="outline date">
                        <Ticket />
                        Add ticket
                        <input
                          type="file"
                          accept="image/jpeg,image/png,application/pdf"
                          onChange={async (e) => {
                            const f = e.target.files?.[0];
                            if (!f) return;
                            if (
                              f.size > 3000000 ||
                              ![
                                "image/jpeg",
                                "image/png",
                                "application/pdf",
                              ].includes(f.type)
                            )
                              return toast("Use PDF, JPEG or PNG up to 3 MB");
                            if (
                              !confirm(
                                "Store this private ticket offline on this device? Anyone using this browser profile can open it.",
                              )
                            )
                              return;
                            try {
                              if (!(await saveTicket(key, f))) {
                                toast("Remove a ticket to stay under 25 MB.");
                                return;
                              }
                              const saved = ticketFile(
                                await (await db).get("files", key),
                              );
                              if (saved) file({ key, blob: saved });
                            } catch {
                              toast("Ticket could not be saved");
                            }
                          }}
                        />
                      </label>
                    )}
                  </div>
                  {stored && (
                    <button
                      onClick={async () => {
                        if (
                          !confirm(
                            "Delete the ticket for " +
                              next?.title +
                              " from this device? It is not synced or backed up here.",
                          )
                        )
                          return;
                        try {
                          await (await db).delete("files", key);
                          file((current) =>
                            current?.key === key ? undefined : current,
                          );
                        } catch {
                          toast("Ticket could not be removed");
                        }
                      }}
                    >
                      Remove offline ticket
                    </button>
                  )}
                  <button
                    className="blue"
                    onClick={() => item({ ...next, done: true })}
                  >
                    <Check /> Mark done
                  </button>
                </>
              ) : (
                <h2>
                  {!sample && current(t) < 1 && t.date
                    ? "Starts " + dateLabel(t.date)
                    : "Free time"}
                </h2>
              )}
              <hr />
              {!sample &&
                (!t.date || current(t) < 1 || current(t) > days(t)) && (
                  <p className="muted">
                    Day {d} preview · outside travel dates
                  </p>
                )}
              {!sample && (
                <DayTiming trip={t} day={d} save={save} base={base} />
              )}
              <h2>Later today</h2>
              {later.map((i) => (
                <button className="stop" key={i.id} onClick={() => change(i)}>
                  <b>{clock(i.time)}</b> {i.title}
                </button>
              ))}
              {!sample && (
                <Link className="blue" to={base + "/places?day=" + d}>
                  Explore more ideas <ArrowRight />
                </Link>
              )}
              <Link className="blue" to={base + "?day=" + d}>
                Full day <ArrowRight />
              </Link>
            </>
          ) : (
            <>
              {places && !sample && (
                <IdeasBoard
                  trip={t}
                  day={d}
                  save={save}
                  goToPlan={() => nav(base + "?day=" + d)}
                  edit={change}
                />
              )}
              {!places && (
                <div className="day-navigation">
                  <div className="day-navigation-heading">
                    <label>
                      Jump to day{" "}
                      <select
                        aria-label="Jump to day"
                        value={d}
                        onChange={(e) => {
                          set(Number(e.target.value));
                          query({ day: e.target.value }, { replace: true });
                        }}
                      >
                        {dayList(t).map((name, i) => (
                          <option value={i + 1} key={i}>
                            Day {i + 1} · {name}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <div className="tabs days">
                    {dayList(t).map((name, i) => (
                      <button
                        key={i}
                        data-drop={"day:" + (i + 1)}
                        aria-pressed={d === i + 1}
                        className={
                          (d === i + 1 ? "sel" : "") +
                          (over === "day:" + (i + 1) ? " over" : "")
                        }
                        onClick={() => {
                          set(i + 1);
                          query({ day: String(i + 1) }, { replace: true });
                        }}
                      >
                        Day {i + 1}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {!places && (
                <Link
                  className="blue travel-day-link"
                  to={base + "/today?day=" + d}
                >
                  Travel day <ArrowRight />
                </Link>
              )}
              {!guidedPlaces && <h2>{places ? "All places" : title}</h2>}

              {!places && !sample && (
                <DayTiming trip={t} day={d} save={save} base={base} />
              )}
              {!guidedPlaces &&
                (places
                  ? [...ordered(t, 0), ...t.items.filter((i) => i.day)]
                  : list
                ).map((i) => (
                  <Fragment key={i.id}>
                    <div
                      data-drop={places ? undefined : "item:" + i.id}
                      className={
                        "entry" +
                        (drag === i.id ? " dragging" : "") +
                        (over === "item:" + i.id ? " over" : "")
                      }
                    >
                      {!places && (
                        <button
                          className="grip"
                          aria-label={"Move " + i.title}
                          title="Drag, or use the up and down arrow keys"
                          onPointerDown={(e) => {
                            e.currentTarget.setPointerCapture(e.pointerId);
                            lift(i.id);
                          }}
                          onPointerMove={(e) =>
                            drag && hover(target(e.clientX, e.clientY))
                          }
                          onPointerUp={(e) =>
                            drop(target(e.clientX, e.clientY))
                          }
                          onPointerCancel={() => drop()}
                          onKeyDown={(e) => {
                            if (e.key !== "ArrowUp" && e.key !== "ArrowDown")
                              return;
                            e.preventDefault();
                            reorder(i.id, e.key === "ArrowUp" ? -1 : 1);
                          }}
                        >
                          <GripVertical />
                        </button>
                      )}
                      <button
                        aria-label={
                          (i.done ? "Restore " : "Complete ") + i.title
                        }
                        onClick={() => item({ ...i, done: !i.done })}
                        className={i.done ? "tick checked" : "tick"}
                      >
                        <Check />
                      </button>
                      <button
                        className={
                          "what" + (entryPhoto(i) ? " with-photo" : "")
                        }
                        onClick={() => change(i)}
                      >
                        <span className="entry-visual">
                          {entryPhoto(i) ? (
                            <PlacePhoto
                              photo={entryPhoto(i)}
                              title={i.title}
                              thumbnail
                            />
                          ) : entryKind(i) === "flight" ? (
                            <Plane />
                          ) : entryKind(i) === "lodging" ? (
                            <BedDouble />
                          ) : entryKind(i) === "task" ? (
                            <ClipboardList />
                          ) : (
                            <MapPin />
                          )}
                        </span>
                        <span className="entry-text">
                          <b>{i.title}</b>
                          <small>
                            {places && i.day ? "Day " + i.day + " · " : ""}
                            {i.locked && "Booked · "}
                            {clock(i.time)} {i.address}
                            {i.durationMinutes !== undefined &&
                              " · " + i.durationMinutes + " min"}
                            {i.anchorId &&
                              (() => {
                                const result = intervalFit(t, d, i.anchorId);
                                const leg = result?.legs.find(
                                  (l) => l.entryId === i.id,
                                );
                                return leg?.arrival !== undefined &&
                                  leg.arrival < 1440
                                  ? " · Around " +
                                      clock(
                                        String(
                                          Math.floor(leg.arrival / 60),
                                        ).padStart(2, "0") +
                                          ":" +
                                          String(leg.arrival % 60).padStart(
                                            2,
                                            "0",
                                          ),
                                      )
                                  : "";
                              })()}
                            {i.anchorId &&
                              " · Before " +
                                (t.items.find((a) => a.id === i.anchorId)
                                  ?.title || "commitment")}
                          </small>
                        </span>
                      </button>
                      {i.address.trim() && entryKind(i) !== "task" ? (
                        <a
                          aria-label={"Directions to " + i.title}
                          href={link(i)}
                          onClick={(e) => check(e, i)}
                          target="_blank"
                          rel="noreferrer"
                        >
                          <ArrowRight />
                        </a>
                      ) : (
                        <button
                          className="entry-open"
                          aria-label={"View " + i.title}
                          onClick={() => change(i)}
                        >
                          <ArrowRight />
                        </button>
                      )}
                    </div>
                  </Fragment>
                ))}
              <div className="plan-add-actions">
                {!guidedPlaces && (
                  <button className="blue" onClick={add}>
                    <Plus />
                    Add {places ? "place" : "stop"}
                  </button>
                )}
                {!places && !sample && (
                  <Link
                    className="outline ideas-link"
                    to={base + "/places?day=" + d}
                  >
                    <Plus /> Choose from Places{" "}
                    <span>
                      {
                        t.items.filter((i) => !i.day && entryKind(i) !== "task")
                          .length
                      }
                    </span>
                  </Link>
                )}
              </div>
            </>
          )}
          {undo && same(undo.after, t) && (
            <div className="undoBar">
              <span>{undo.label}</span>
              <button
                onClick={() => {
                  save(undo.before);
                  remember(undefined);
                }}
              >
                <Undo2 />
                Undo
              </button>
            </div>
          )}
        </section>
        {map ? (
          <Suspense
            fallback={
              <section className="geographic-map" aria-busy="true">
                Loading map…
              </section>
            }
          >
            <GeographicMap
              key={t.id}
              trip={t}
              day={d}
              select={change}
              saveTrip={save}
              initialFilter={sample ? "day" : "all"}
            />
          </Suspense>
        ) : !places ? (
          <section className="plan-map-column">
            <Suspense fallback={<p>Loading map…</p>}>
              <GeographicMap
                key={t.id + (active ? ":travel" : ":plan")}
                trip={t}
                day={d}
                select={change}
                saveTrip={save}
                compact
                initialFilter={active || sample ? "day" : "all"}
                focusId={active ? next?.id : undefined}
              />
            </Suspense>
            {!sample && (
              <Link
                className="outline trip-map-link"
                to={base + "/map?day=" + d}
              >
                Explore full map <ArrowRight />
              </Link>
            )}
          </section>
        ) : null}
      </div>
      {edit && (
        <Sheet
          title={edit.title ? "Edit stop" : "Add stop"}
          close={() => change(undefined)}
        >
          {entryPhoto(edit) && (
            <>
              <PlacePhoto
                photo={entryPhoto(edit)}
                title={edit.title}
                className="edit-place-photo"
              />
              <PhotoCredit photo={entryPhoto(edit)!} />
            </>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              let f = new FormData(e.currentTarget);
              if (
                fixed(edit) &&
                (Number(f.get("day")) !== edit.day ||
                  String(f.get("time")) !== edit.time) &&
                !confirm(
                  "Change the date or time of this existing commitment? Verify any booking before saving.",
                )
              )
                return;
              item({
                ...edit,
                title: String(f.get("title")).trim(),
                address: String(f.get("address")),
                locationPrecision:
                  f.get("locationPrecision") === "approximate"
                    ? "approximate"
                    : f.get("locationPrecision") === "confirmed"
                      ? "confirmed"
                      : undefined,
                day: Number(f.get("day")),
                time: String(f.get("time")),
                note: String(f.get("note")),
                ...(edit.idea || !Number(f.get("day")) || f.has("bookmark")
                  ? {
                      idea: {
                        ...edit.idea,
                        category: String(
                          f.get("category") || edit.idea?.category || "Other",
                        ),
                        priority: (f.get("priority") ||
                          edit.idea?.priority ||
                          "Interested") as "Interested" | "Must do" | "Maybe",
                        source: String(f.get("source") || "") || undefined,
                        bookmarked: !Number(f.get("day")) || f.has("bookmark"),
                      },
                    }
                  : {}),
                locked: f.has("locked") || undefined,
                durationMinutes: f.get("duration")
                  ? Number(f.get("duration"))
                  : undefined,
                anchorId:
                  f.get("time") ||
                  f.has("locked") ||
                  Number(f.get("day")) !== edit.day
                    ? undefined
                    : String(f.get("anchor") || "") || undefined,
              });
            }}
          >
            <label>
              Title
              <input
                name="title"
                defaultValue={edit.title}
                data-autofocus={edit.title ? undefined : true}
                pattern=".*\S.*"
                title="Enter a title"
                required
                maxLength={180}
              />
            </label>
            <label>
              Address or link
              <input name="address" defaultValue={edit.address} />
            </label>
            <label>
              Location accuracy
              <select
                name="locationPrecision"
                defaultValue={edit.locationPrecision || "auto"}
              >
                <option value="auto">Automatic / unspecified</option>
                <option value="approximate">
                  Approximate area or access point
                </option>
                <option value="confirmed">Confirmed location</option>
              </select>
            </label>
            <label>
              Day
              <select aria-label="Day" name="day" defaultValue={edit.day}>
                <option value="0">Unscheduled</option>
                {dayList(t).map((v, i) => (
                  <option key={i} value={i + 1}>
                    Day {i + 1} · {v}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Time · {t.zone}
              <input type="time" name="time" defaultValue={edit.time} />
            </label>
            <label>
              Visit or booking duration (minutes)
              <input
                type="number"
                name="duration"
                min={1}
                max={1440}
                defaultValue={edit.durationMinutes}
              />
            </label>
            {edit.day > 0 && !fixed(edit) && (
              <label>
                Place before commitment
                <select name="anchor" defaultValue={edit.anchorId || ""}>
                  <option value="">No fixed anchor</option>
                  {ordered(t, edit.day)
                    .filter((i) => i.time && i.id !== edit.id)
                    .map((i) => (
                      <option key={i.id} value={i.id}>
                        {clock(i.time)} · {i.title}
                      </option>
                    ))}
                </select>
              </label>
            )}
            <label className="check">
              <input
                type="checkbox"
                name="bookmark"
                defaultChecked={!edit.day || edit.idea?.bookmarked}
              />{" "}
              Save in Places
            </label>
            <label>
              Category
              <input
                name="category"
                defaultValue={edit.idea?.category || "Other"}
              />
            </label>
            <label>
              Priority
              <select
                name="priority"
                defaultValue={edit.idea?.priority || "Interested"}
              >
                <option>Must do</option>
                <option>Interested</option>
                <option>Maybe</option>
              </select>
            </label>
            <label>
              Source link
              <input
                type="url"
                name="source"
                pattern="https://.*"
                defaultValue={edit.idea?.source}
              />
            </label>
            <label>
              Notes
              <textarea name="note" defaultValue={edit.note} />
            </label>
            <label className="check">
              <input
                type="checkbox"
                name="locked"
                defaultChecked={edit.locked}
              />
              Booked · keep this day when replanning
            </label>
            {edit.day > 0 &&
              !edit.time &&
              t.items.some((i) => i.id === edit.id) && (
                <div className="chips">
                  {([-1, 1] as const).map((step) => (
                    <button
                      key={step}
                      type="button"
                      className="outline"
                      onClick={() => {
                        reorder(edit.id, step);
                        change(undefined);
                      }}
                    >
                      {step < 0 ? <ArrowUp /> : <ArrowDown />}
                      {step < 0 ? "Move earlier" : "Move later"}
                    </button>
                  ))}
                </div>
              )}
            <button className="primary">Save stop</button>
            {edit.day > 0 &&
              !fixed(edit) &&
              t.items.some((i) => i.id === edit.id) && (
                <button
                  type="button"
                  className="outline"
                  onClick={() =>
                    item({
                      ...edit,
                      day: 0,
                      anchorId: undefined,
                      idea: {
                        category: "Other",
                        priority: "Interested",
                        ...edit.idea,
                        bookmarked: true,
                      },
                    })
                  }
                >
                  Return to Saved places
                </button>
              )}
            <button type="button" onClick={() => item(edit, true)}>
              Remove
            </button>
          </form>
        </Sheet>
      )}
      {config && (
        <Sheet title="Trip settings" close={() => show(false)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const booked = t.items.filter((i) => i.day && fixed(i));
              if (
                t.date &&
                String(f.get("date")) !== t.date &&
                booked.length &&
                !confirm(
                  "These booked or timed stops will move with the new date:\n" +
                    booked.map((i) => "• " + i.title).join("\n") +
                    "\nCheck the bookings before relying on it.",
                )
              )
                return;
              save({
                ...t,
                title: String(f.get("title")).trim(),
                date: String(f.get("date")),
                zone: String(f.get("zone")),
                stops: t.stops.map((stay, i) => ({
                  ...stay,
                  origin:
                    String(f.get("origin-" + i) || "").trim() || undefined,
                })),
              });
              show(false);
            }}
          >
            <label>
              Trip name
              <input
                required
                pattern=".*\S.*"
                title="Enter a name"
                maxLength={90}
                name="title"
                defaultValue={t.title}
              />
            </label>
            <AtlasCalendar
              name="date"
              value={settingsDate}
              onChange={setSettingsDate}
            />
            <Zone zone={t.zone} />
            {t.stops.map((stay, i) => (
              <label key={i}>
                {stay.name} starting area
                <input name={"origin-" + i} defaultValue={stay.origin} />
              </label>
            ))}
            <button className="primary">Save changes</button>
            {!sample && (
              <button
                type="button"
                onClick={() => {
                  if (confirm("Move this trip to Recently deleted?")) {
                    save({ ...t, deleted: Date.now() });
                    nav("/trips");
                  }
                }}
              >
                Delete trip
              </button>
            )}
          </form>
          <Replan
            trip={t}
            apply={(v) => {
              save(v, "Trip length changed");
              set(Math.min(d, days(v)));
              show(false);
              toast("Trip length changed. Undo is below the plan.");
            }}
          />
        </Sheet>
      )}
    </>
  );
}
function Replan({ trip, apply }: { trip: Trip; apply: (t: Trip) => void }) {
  const [length, size] = useState(days(trip));
  const next = length === days(trip) ? undefined : replan(trip, length);
  const shifted = next
    ? next.trip.items.filter(
        (i) =>
          i.day &&
          fixed(i) &&
          trip.items.find((a) => a.id === i.id)?.day !== i.day,
      )
    : [];
  return (
    <section className="replan">
      <h3>Change length</h3>
      <div className="step">
        <button
          type="button"
          aria-label="Fewer days"
          disabled={length <= 1}
          onClick={() => size(length - 1)}
        >
          <Minus />
        </button>
        {length} days
        <button
          type="button"
          aria-label="More days"
          disabled={length >= 366}
          onClick={() => size(length + 1)}
        >
          <Plus />
        </button>
      </div>
      {next === null && (
        <p>Booked, timed or finished stops don’t fit in {length} days.</p>
      )}
      {next && (
        <>
          {next.trip.stops.map(
            (s, i) =>
              s.nights !== trip.stops[i].nights && (
                <p key={i}>
                  {s.name}: {trip.stops[i].nights} → {s.nights} nights
                </p>
              ),
          )}
          {next.displaced.length > 0 && (
            <p>
              To Unscheduled: {next.displaced.map((i) => i.title).join(", ")}
            </p>
          )}
          {next.restored.length > 0 && (
            <p>
              Back on the plan: {next.restored.map((i) => i.title).join(", ")}
            </p>
          )}
          {shifted.length > 0 && (
            <p role="alert">
              Existing commitments would shift:{" "}
              {shifted.map((i) => i.title + " to Day " + i.day).join(", ")}.
              Check dates before applying.
            </p>
          )}
          <button
            type="button"
            className="primary"
            onClick={() => {
              if (
                !shifted.length ||
                confirm("Apply the displayed changes to existing commitments?")
              )
                apply(next.trip);
            }}
          >
            Apply new length
          </button>
        </>
      )}
    </section>
  );
}

function DayTiming({
  trip,
  day,
  save,
  base,
}: {
  trip: Trip;
  day: number;
  save: (t: Trip, label: string) => void;
  base: string;
}) {
  const [open, setOpen] = useState(false);
  const [estimateOpen, setEstimateOpen] = useState(false);
  const origin = areaFor(trip, day);
  const list = ordered(trip, day);
  const anchors = list.filter((i) => i.time && !i.done);
  return (
    <details className="day-timing">
      <summary>Day settings & journey estimates</summary>
      <div className="timing-origin">
        <Footprints />
        <span>
          Travel from <b>{origin}</b>
        </span>
        <button className="blue" onClick={() => setOpen(!open)}>
          Change
        </button>
      </div>
      <button className="blue" onClick={() => setEstimateOpen(true)}>
        Journey estimates
      </button>
      {estimateOpen && (
        <Sheet title="Journey estimate" close={() => setEstimateOpen(false)}>
          <JourneyEstimateForm
            trip={trip}
            from={origin}
            save={save}
            close={() => setEstimateOpen(false)}
          />
        </Sheet>
      )}
      {open && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const dayOrigins = { ...trip.dayOrigins },
              dayStarts = { ...trip.dayStarts };
            const area = String(f.get("origin")).trim(),
              time = String(f.get("start"));
            if (area) dayOrigins[day] = area;
            else delete dayOrigins[day];
            if (time) dayStarts[day] = time;
            else delete dayStarts[day];
            save({ ...trip, dayOrigins, dayStarts }, "Day origin updated");
            setOpen(false);
          }}
        >
          <label>
            Starting area
            <input name="origin" defaultValue={origin} />
          </label>
          <label>
            Preview start
            <input
              name="start"
              type="time"
              defaultValue={trip.dayStarts?.[day]}
            />
          </label>
          <button className="primary">Save day settings</button>
        </form>
      )}
      {anchors.length > 0 &&
        anchors.map((anchor) => (
          <GapPreview
            trip={trip}
            day={day}
            anchor={anchor}
            base={base}
            key={anchor.id}
          />
        ))}
    </details>
  );
}
function GapPreview({
  trip,
  day,
  anchor,
  base,
}: {
  trip: Trip;
  day: number;
  anchor: Entry;
  base: string;
}) {
  const fit = intervalFit(trip, day, anchor.id);
  return (
    <div className="gap-preview">
      <small>
        Before {clock(anchor.time)} · {anchor.title}
      </small>
      <b>
        {fit?.remaining !== undefined
          ? fit.remaining < 0
            ? Math.abs(fit.remaining) + " min over"
            : fit.remaining + " min open"
          : fit?.status === "conflict"
            ? "Known duration exceeds interval"
            : "Timing needs review"}
      </b>
      <small>
        {fit?.remaining !== undefined
          ? "Visit time and onward journeys included. Check opening hours."
          : "Set a start time, visit durations and journey estimates to check this interval."}
      </small>
      {fit?.legs.length ? (
        <details>
          <summary>Journey and visit breakdown</summary>
          {fit.legs.map((leg, i) => (
            <small key={i}>
              {leg.from} → {leg.to} ·{" "}
              {leg.estimate
                ? leg.estimate.minutes +
                  " min " +
                  leg.estimate.mode +
                  " (" +
                  leg.estimate.source +
                  ")"
                : "journey unknown"}
            </small>
          ))}
        </details>
      ) : null}
      <Link
        className="blue"
        to={base + "/places?day=" + day + "&anchor=" + anchor.id}
      >
        Choose from Places <ArrowRight />
      </Link>
    </div>
  );
}
