import { useEffect, useState } from "react";
import {
  Link,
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
} from "lucide-react";
import { useAtlas, Sheet, Back } from "./context";
import { Art, Scene } from "./art";
import { RouteMap } from "./map";
import { db } from "./store";
import { mergeTrip } from "./merge";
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
  type Trip,
  type Entry,
} from "./domain";
function range(t: Trip) {
  return t.date
    ? dateLabel(t.date) + " – " + dateLabel(dayAt(t.date, days(t) - 1))
    : "Dates flexible";
}
export function Trips() {
  const { update: store, data: library } = useAtlas();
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
    store({ trips: [...library.trips, ...examples] });
    query({});
  }

  const { data, update } = useAtlas(),
    [tab, set] = useState(
      data.trips.some((t) => !t.deleted && !t.date) ? "Dreaming" : "Past trips",
    );
  const list = (demo ? examples : data.trips).filter((t) => !t.deleted),
    up = list
      .filter((t) => t.date && current(t) <= days(t))
      .sort((a, b) => a.date.localeCompare(b.date));
  const first = up[0],
    others =
      tab === "Recently deleted"
        ? data.trips.filter((t) => t.deleted)
        : list.filter((t) =>
            tab === "Dreaming" ? !t.date : current(t) > days(t),
          );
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
                : "/trips/" + first.id + (current(first) > 0 ? "/today" : "")
            }
          >
            <Scene country={first.country} />
            <b>
              {current(first) > 0
                ? "Day " + current(first)
                : "In " + (1 - current(first)) + " days"}
            </b>
            <h1>{first.title}</h1>
            <strong>{range(first)}</strong>
            <span className="black">
              Open plan <ArrowRight />
            </span>
          </Link>
          {up.slice(1).map((t) => (
            <Link className="row stop" to={"/trips/" + t.id} key={t.id}>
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
      <div className="tabs">
        {[
          "Past trips",
          "Dreaming",
          ...(data.trips.some((t) => t.deleted) ? ["Recently deleted"] : []),
        ].map((v) => (
          <button
            key={v}
            className={tab === v ? "sel" : ""}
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
                      x.id === t.id ? { ...t, deleted: undefined } : x,
                    ),
                  })
                }
              >
                Restore {t.title}
              </button>
            ) : (
              <Link to={demo ? "/routes/" + t.source : "/trips/" + t.id}>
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
  return (
    <main className="form">
      <Back to="/trips" label="My trips" />
      <h1>New trip</h1>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const t = blank(
            String(f.get("title")).trim(),
            Number(f.get("days")),
            String(f.get("date")),
            String(f.get("zone")),
          );
          update({ trips: [t, ...data.trips] });
          nav("/trips/" + t.id);
        }}
      >
        <label>
          Where to?
          <input
            required
            pattern=".*\S.*"
            maxLength={90}
            name="title"
            placeholder="A city, country or trip name"
          />
        </label>
        <label>
          Days
          <input
            type="number"
            name="days"
            defaultValue={7}
            min={1}
            max={366}
            required
          />
        </label>
        <label>
          Start date · optional
          <input name="date" type="date" />
        </label>
        <Zone />
        <button className="primary">
          Create trip <ArrowRight />
        </button>
      </form>
    </main>
  );
}
function Zone({
  zone = Intl.DateTimeFormat().resolvedOptions().timeZone,
}: {
  zone?: string;
}) {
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
    { data } = useAtlas(),
    [sample] = useState(example);
  const t =
    id === "sample"
      ? sample
      : data.trips.find((v) => v.id === id && !v.deleted);
  if (!t)
    return (
      <main>
        <Back to="/trips" label="My trips" />
        <h1>Trip unavailable</h1>
      </main>
    );
  return <Planner trip={t} sample={id === "sample"} view={view} />;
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
  const [d, set] = useState(
      Math.max(
        1,
        Math.min(days(t), Math.trunc(Number(params.get("day")) || today)),
      ),
    ),
    [edit, change] = useState<Entry>(),
    [config, show] = useState(false),
    [undo, remember] = useState<{ before: Trip; after: Trip }>(),
    [stored, file] = useState<Blob>(),
    [selected, select] = useState(0);
  const base = "/trips/" + (sample ? "sample" : t.id),
    places = view === "places",
    map = view === "map",
    active = view === "today",
    list = ordered(t, d),
    next = list.find((i) => !i.done),
    later = list.filter((i) => !i.done && i !== next);
  const title =
    sample && d === 4 ? "Sacred Valley" : dayList(t)[d - 1] || t.title;
  const key = t.id + "-" + next?.id;
  useEffect(() => {
    let alive = true;
    file(undefined);
    db.then((b) => b.get("files", key))
      .then((v) => {
        if (alive) file(v);
      })
      .catch(() => {
        if (alive) toast("Tickets unavailable on this device");
      });
    return () => {
      alive = false;
    };
  }, [key]);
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
    const [kind, value] = to.split(":");
    const other = t.items.find((i) => i.id === value);
    if (kind === "day") {
      if (Number(value) === item.day) return;
      save({ ...t, items: move(t.items, item.id, Number(value)) });
      toast("Moved to Day " + value);
    } else if (other && other.id !== item.id) {
      if (item.time || other.time)
        return toast("Timed stops stay in time order");
      const down =
        list.findIndex((i) => i.id === item.id) <
        list.findIndex((i) => i.id === other.id);
      const before = down ? list[list.indexOf(other) + 1]?.id : other.id;
      save({ ...t, items: move(t.items, item.id, d, before) });
    }
  }
  function reorder(id: string, step: -1 | 1) {
    const items = nudge(t, id, step);
    if (items !== t.items) save({ ...t, items });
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
      add();
      query({}, { replace: true });
    }
  }, [params]);
  function save(v: Trip) {
    remember({ before: t, after: v });
    store(v);
  }
  function store(v: Trip) {
    if (sample) demoSet(v);
    else
      update({
        trips: data.trips.map((item) => (item.id === v.id ? v : item)),
      });
  }
  function item(e: Entry, remove = false) {
    save({
      ...t,
      items: remove
        ? t.items.filter((i) => i.id !== e.id)
        : t.items.some((i) => i.id === e.id)
          ? t.items.map((i) => (i.id === e.id ? e : i))
          : [...t.items, e],
    });
    change(undefined);
  }
  function link(i: Entry) {
    return i.address.startsWith("https://")
      ? i.address
      : "https://www.google.com/maps/search/?api=1&query=" +
          encodeURIComponent(i.address || i.title);
  }
  return (
    <>
      <div className="banner compact">
        <Scene country={t.country} />
        <button className="back" onClick={() => show(true)}>
          {t.title} <MoreHorizontal />
        </button>
        <h1>{places ? "Places" : title}</h1>
        <strong>
          {t.date && dateLabel(dayAt(t.date, d - 1)) + " · "}Day {d} of{" "}
          {days(t)}
          {sample && " · Demo"}
        </strong>
      </div>
      <div className={"split planner " + (active || map ? "" : "listmode")}>
        <section>
          {active ? (
            <>
              {next ? (
                <>
                  <strong>
                    <TrainFront /> Up next · {clock(next.time) || "Flexible"}
                  </strong>
                  <h1>{next.title}</h1>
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
                    <a
                      href={link(next)}
                      target="_blank"
                      rel="noreferrer"
                      className="primary"
                    >
                      Directions
                    </a>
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
                              const b = await db;
                              const tx = b.transaction("files", "readwrite");
                              const all: Blob[] = await tx.store.getAll();
                              const old = await tx.store.get(key);
                              if (
                                all.reduce((n, v) => n + v.size, 0) -
                                  (old?.size || 0) +
                                  f.size >
                                25000000
                              ) {
                                toast("Remove a ticket to stay under 25 MB.");
                                return;
                              }
                              await tx.store.put(f, key);
                              await tx.done;
                              file(await b.get("files", key));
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
                        await (await db).delete("files", key);
                        file(undefined);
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
                <h2>Free time</h2>
              )}
              <hr />
              <h2>Later today</h2>
              {later.map((i) => (
                <button className="stop" key={i.id} onClick={() => change(i)}>
                  <b>{clock(i.time)}</b> {i.title}
                </button>
              ))}
              <Link className="blue" to={base + "?day=" + d}>
                Full day <ArrowRight />
              </Link>
            </>
          ) : (
            <>
              {!places && (
                <div className="tabs days">
                  {dayList(t).map((name, i) => (
                    <button
                      key={i}
                      data-drop={"day:" + (i + 1)}
                      ref={(el) => {
                        if (el && d === i + 1)
                          el.parentElement!.scrollLeft =
                            el.offsetLeft - el.parentElement!.clientWidth / 2;
                      }}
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
              )}
              {!places && (
                <Link className="blue" to={base + "/today"}>
                  Travel day <ArrowRight />
                </Link>
              )}
              <h2>{places ? "All places" : title}</h2>
              {!places && <small>{[t.pace, ...t.interests].join(" · ")}</small>}
              {(places
                ? [...ordered(t, 0), ...t.items.filter((i) => i.day)]
                : list
              ).map((i) => (
                <div
                  key={i.id}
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
                      onPointerUp={(e) => drop(target(e.clientX, e.clientY))}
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
                    aria-label={i.done ? "Restore" : "Complete"}
                    onClick={() => item({ ...i, done: !i.done })}
                    className={i.done ? "tick checked" : "tick"}
                  >
                    <Check />
                  </button>
                  <button className="what" onClick={() => change(i)}>
                    <b>{i.title}</b>
                    <small>
                      {places && i.day ? "Day " + i.day + " · " : ""}
                      {i.locked && "Booked · "}
                      {clock(i.time)} {i.address}
                    </small>
                  </button>
                  <a
                    aria-label="Directions"
                    href={link(i)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <ArrowRight />
                  </a>
                </div>
              ))}
              <button className="blue" onClick={add}>
                <Plus />
                Add {places ? "place" : "stop"}
              </button>
            </>
          )}
          {undo && (
            <button
              onClick={() => {
                // Reverse only that change; anything newer stays.
                store(mergeTrip(undo.after, undo.before, t));
                remember(undefined);
              }}
            >
              <Undo2 />
              Undo
            </button>
          )}
        </section>
        <RouteMap
          r={t}
          selected={selected}
          select={(i) => {
            select(i);
            if (!sample)
              set(1 + t.stops.slice(0, i).reduce((n, s) => n + s.nights, 0));
          }}
          walk={sample && active && next?.title === "Inca Rail"}
        />
      </div>
      {edit && (
        <Sheet
          title={edit.title ? "Edit stop" : "Add stop"}
          close={() => change(undefined)}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              let f = new FormData(e.currentTarget);
              item({
                ...edit,
                title: String(f.get("title")),
                address: String(f.get("address")),
                day: Number(f.get("day")),
                time: String(f.get("time")),
                note: String(f.get("note")),
                locked: f.has("locked") || undefined,
              });
            }}
          >
            <label>
              Title
              <input
                name="title"
                defaultValue={edit.title}
                required
                maxLength={160}
              />
            </label>
            <label>
              Address or link
              <input name="address" defaultValue={edit.address} />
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
                title: String(f.get("title")),
                date: String(f.get("date")),
                zone: String(f.get("zone")),
              });
              show(false);
            }}
          >
            <label>
              Trip name
              <input required name="title" defaultValue={t.title} />
            </label>
            <label>
              Start date
              <input type="date" name="date" defaultValue={t.date} />
            </label>
            <Zone zone={t.zone} />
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
              save(v);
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
          <button
            type="button"
            className="primary"
            onClick={() => apply(next.trip)}
          >
            Apply new length
          </button>
        </>
      )}
    </section>
  );
}
