import { PublicTrips } from "./publication";
import { tripPath } from "./trip-url";
import { useAuth, useClerk } from "@clerk/react";
import { requestDraft, type AIDraft } from "./ai-draft";
import { DestinationIcon } from "./destination-icon";
import { PlanningChoice } from "./start-choice";
import { startTrip, type StartChoice } from "./planning";
import { useState, useRef, useEffect } from "react";
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import {
  ArrowUpRight,
  ArrowRight,
  ArrowLeft,
  Search,
  Dices,
  Sparkle,
  Bookmark,
  ChevronDown,
  SlidersHorizontal,
  TrainFront,
  Lock,
  LockOpen,
  Check,
  Camera,
  Utensils,
  Leaf,
  Landmark,
  RotateCcw,
  Plus,
  Minus,
  Calendar,
} from "lucide-react";
import { Back, Sheet, useAtlas } from "./context";
import { Art, Scene } from "./art";
import {
  routes,
  countries,
  days,
  matches,
  adjust,
  createTrip,
  dayList,
  dateLabel,
  type Route,
  normalize,
  uid,
  type Trip,
} from "./domain";
import { RouteMap } from "./map";
import { AtlasCalendar } from "./calendar";
function Save({ r, full = false }: { r: Route; full?: boolean }) {
  const { data, update, toast } = useAtlas(),
    on = data.saved.includes(r.id);
  return (
    <button
      className={full ? "outline" : "bookmark"}
      aria-label={(on ? "Unsave " : "Save ") + r.title}
      aria-pressed={on}
      onClick={() => {
        update({
          saved: on
            ? data.saved.filter((id) => id !== r.id)
            : [...data.saved, r.id],
        });
        toast(on ? "Removed from Saved" : "Saved to your collection");
      }}
    >
      <Bookmark fill={on ? "currentColor" : "none"} />
      {full && (on ? "Saved" : "Save")}
    </button>
  );
}
function Cards({
  list,
  title,
  grid = false,
  photos = false,
}: {
  list: Route[];
  title?: string;
  grid?: boolean;
  photos?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  return (
    <section className="collection">
      {title && (
        <div className="row">
          <h2>{title}</h2>
          <div className="arrows">
            {[-1, 1].map((d) => (
              <button
                key={d}
                aria-label={d < 0 ? "Previous" : "Next"}
                onClick={() =>
                  ref.current?.scrollBy({
                    left: d * ref.current.clientWidth * 0.92,
                    behavior: matchMedia("(prefers-reduced-motion:reduce)")
                      .matches
                      ? "instant"
                      : "smooth",
                  })
                }
              >
                {d < 0 ? <ArrowLeft /> : <ArrowRight />}
              </button>
            ))}
          </div>
        </div>
      )}
      <div ref={ref} className={grid ? "gallery" : "rail"}>
        {list.map((r) => (
          <article key={r.id}>
            <Link to={"/routes/" + r.id}>
              <div className="cover">
                <Art country={r.country} photo={photos ? r.photo : undefined} />
              </div>
              <h3>{r.title}</h3>
              <span>
                {days(r)} days · {r.style}
              </span>
            </Link>
            <Save r={r} />
          </article>
        ))}
      </div>
    </section>
  );
}
const durations = ["Under a week", "7–10 days", "Two weeks", "3+ weeks"];
function useFilters() {
  const [p, set] = useSearchParams(),
    [open, show] = useState(false);
  const change = (key: string, v: string) => {
    if (v) p.set(key, v);
    else p.delete(key);
    set(p, { replace: true });
  };
  const value = (k: string) => p.get(k) || "";
  const field = (key: string, title: string, options: string[]) => (
    <label className="drop">
      {value(key) || title}
      <ChevronDown />
      <select
        aria-label={title}
        onChange={(e) => change(key, e.target.value)}
        value={value(key)}
      >
        <option value="">Any {title.toLowerCase()}</option>
        {options.map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
    </label>
  );
  const duration = field("duration", "Duration", durations),
    style = field("style", "Style", [...new Set(routes.map((r) => r.style))]),
    season = field("season", "Season", [
      "Spring",
      "Summer",
      "Autumn",
      "Winter",
    ]);
  const results = routes.filter(
    (r) =>
      matches(r, value("q")) &&
      (!value("style") || r.style === value("style")) &&
      (!value("season") || r.season === value("season")) &&
      days(r) >= Number(value("min")) &&
      days(r) <= Number(value("max") || 366) &&
      ([
        days(r) < 7,
        days(r) >= 7 && days(r) <= 10,
        days(r) >= 12 && days(r) <= 16,
        days(r) >= 21,
      ][durations.indexOf(value("duration"))] ??
        true),
  );
  const clear = (
    <button className="blue" onClick={() => set({})}>
      Clear filters
    </button>
  );
  return {
    results,
    change,
    value,
    clear,
    duration,
    style,
    season,
    active: p.size > 0,
    show,
    dialog: open && (
      <Sheet title="Preferences" close={() => show(false)}>
        {duration}
        {style}
        {season}
        {["min", "max"].map((k) => (
          <label key={k}>
            {k === "min" ? "Minimum" : "Maximum"} days
            <input
              type="number"
              min="1"
              max="366"
              value={value(k)}
              onChange={(e) => change(k, e.target.value)}
            />
          </label>
        ))}
        {clear}
        <button className="primary" onClick={() => show(false)}>
          Show {results.length} trips
        </button>
      </Sheet>
    ),
  };
}
export function Discover({ saved = false }: { saved?: boolean }) {
  const param = useParams().country,
    country = countries.find((c) => c.toLowerCase() === param),
    f = useFilters(),
    nav = useNavigate(),
    { data } = useAtlas();
  const list = f.results.filter(
    (r) =>
      (!country || r.country === country) &&
      (!saved || data.saved.includes(r.id)),
  );
  const query = f.value("q");
  const [q, type] = useState(query);
  useEffect(() => type(query), [query]);
  const dest = (c: string) => "/destinations/" + c.toLowerCase();
  function search() {
    const hit = countries.find((c) => normalize(c) === normalize(q));
    if (hit) nav(dest(hit));
    else {
      f.change("q", q);
      document.getElementById("results")?.scrollIntoView();
    }
  }
  return (
    <>
      {saved ? (
        <main>
          <h1>Saved</h1>
        </main>
      ) : country ? (
        <div className="banner destination">
          <Scene country={country} />
          <Back to="/" label="Explore" />
          <h1>{country}</h1>
        </div>
      ) : (
        <div className="hero">
          <Scene country="Japan" />
          <div className="headline">
            <h1>
              Where to
              <br />
              next?
            </h1>
            <form
              className="search"
              onSubmit={(e) => {
                e.preventDefault();
                search();
              }}
            >
              <Search />
              <input
                aria-label="Search destinations or trips"
                placeholder="Search trips"
                value={q}
                onChange={(e) => type(e.target.value)}
              />
              <button aria-label="Search">
                <ArrowRight />
              </button>
            </form>
            <Link to="/surprise" className="dice">
              <Dices />
              Surprise me
            </Link>
          </div>
          <Link className="feature" to="/routes/japan-rail">
            Japan by Rail <ArrowUpRight />
          </Link>
        </div>
      )}
      <main id="results" className="browse">
        {!saved && !country && <PublicTrips embedded />}
        {!saved &&
          (country ? (
            <div className="row">
              <div className="tabs wide">
                {["All trips", ...durations].map((v, i) => (
                  <button
                    key={v}
                    className={
                      f.value("duration") === (i ? v : "") ? "sel" : ""
                    }
                    aria-pressed={f.value("duration") === (i ? v : "")}
                    onClick={() => f.change("duration", i ? v : "")}
                  >
                    {v}
                  </button>
                ))}
              </div>
              <div className="narrow">{f.duration}</div>
              <button onClick={() => f.show(true)}>
                <SlidersHorizontal /> Filters
              </button>
            </div>
          ) : (
            <div className="row tools">
              <div>
                {f.duration}
                {f.style}
                {f.season}
                <button aria-label="More filters" onClick={() => f.show(true)}>
                  <SlidersHorizontal />
                </button>
              </div>
              <Link className="blue" to="/plan/new">
                <Sparkle />
                Plan with AI
              </Link>
            </div>
          ))}
        {f.dialog}
        {f.active && (
          <div className="row">
            <b>
              {list.length} {list.length === 1 ? "trip" : "trips"}{" "}
              {f.value("q") && "for “" + f.value("q") + "”"}
            </b>
            <span onClick={() => type("")}>{f.clear}</span>
          </div>
        )}
        {!list.length ? (
          <section>
            <h2>{saved ? "No saved trips yet" : "No matches"}</h2>
            <Link className="blue" to="/">
              Browse all trips
            </Link>
          </section>
        ) : country || saved || f.active ? (
          <Cards grid photos list={list} />
        ) : (
          <>
            <Cards
              title="Two weeks away"
              list={routes
                .filter((r) => days(r) >= 12 && days(r) <= 16)
                .sort(
                  (a, b) =>
                    Number(a.country === "Japan") -
                    Number(b.country === "Japan"),
                )}
            />
            <section>
              <h2>By destination</h2>
              <div className="chips destination-chips">
                {countries.map((c) => (
                  <Link className="outline" to={dest(c)} key={c}>
                    {c}
                    <DestinationIcon country={c} />
                  </Link>
                ))}
              </div>
            </section>
            <Cards
              title="Short escapes"
              photos
              list={routes.filter((r) => days(r) < 8)}
            />
            <Cards
              title="The great outdoors"
              photos
              list={[routes[9], routes[2], routes[4], routes[5]]}
            />
          </>
        )}
      </main>
    </>
  );
}
export function Surprise() {
  const f = useFilters(),
    { data, update } = useAtlas(),
    [id, pick] = useState("slovenia");
  const r = f.results.find((r) => r.id === id) || f.results[0];
  function spin() {
    const recent = [r.id, ...data.recent].slice(0, 5);
    let pool = f.results.filter((v) => !recent.includes(v.id));
    if (!pool.length) pool = f.results.filter((v) => v.id !== r.id);
    const random = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
    const c = random([...new Set(pool.map((v) => v.country))]);
    pick(random(pool.filter((v) => v.country === c)).id);
    update({ recent });
  }
  if (!r)
    return (
      <main>
        <h1>No matches</h1>
        {f.clear}
        {f.dialog}
      </main>
    );
  return (
    <>
      <div key={r.id} className="reveal">
        <Scene country={r.country} />
        <b>
          <Dices /> Surprise me
        </b>
        <h1>{r.country}</h1>
        <div className="stamp">
          {r.country}
          <br />✦
        </div>
        <Save r={r} />
      </div>
      <main>
        <h1>{r.title}</h1>
        <p>
          {days(r)} days · {r.style} ·{" "}
          {r.id === "slovenia" ? "By car" : r.style}
        </p>
        <div className="journey">
          {r.stops.map((s, i) => (
            <span key={i}>{s.name}</span>
          ))}
        </div>
        <div className="actions">
          <Link className="primary" to={"/routes/" + r.id}>
            Explore trip <ArrowRight />
          </Link>
          <button
            className="outline"
            disabled={f.results.length < 2}
            onClick={spin}
          >
            <Dices />
            Spin again
          </button>
          <button onClick={() => f.show(true)}>
            <SlidersHorizontal />
            Preferences
          </button>
        </div>
        {f.dialog}
      </main>
    </>
  );
}
function chosen(id?: string) {
  return routes.find((r) => r.id === id);
}
export function Preview() {
  const r = chosen(useParams().id),
    [day, set] = useState(false),
    [index, select] = useState(-1);
  if (!r)
    return (
      <main>
        <Back to="/" label="Explore" />
        <h1>Route not found</h1>
      </main>
    );
  return (
    <>
      <div className="banner">
        <Scene country={r.country} />
        <Back
          to={"/destinations/" + r.country.toLowerCase()}
          label={r.country}
        />
        <h1>{r.title}</h1>
        <strong>
          {days(r)} days · {r.stops.length} stops · Balanced
        </strong>
      </div>
      <div className="split">
        <section>
          <div className="tabs">
            <button
              className={!day ? "sel" : ""}
              aria-pressed={!day}
              onClick={() => set(false)}
            >
              Route
            </button>
            <button
              className={day ? "sel" : ""}
              aria-pressed={day}
              onClick={() => set(true)}
            >
              Day by day
            </button>
          </div>
          {day ? (
            <div className="daylist">
              {dayList(r).map((name, i) => (
                <p key={i}>
                  <b>
                    Day {i + 1} · {name}
                  </b>
                  <br />
                  {r.ideas[i] || "Free time"}
                </p>
              ))}
            </div>
          ) : (
            <div className="line">
              {r.stops.map((s, i) => (
                <button
                  className={index === i ? "selected" : ""}
                  onClick={() => select(i)}
                  key={i}
                >
                  <i>{i + 1}</i>
                  <h3>{s.name}</h3>
                  <span>
                    {s.nights} night{s.nights === 1 ? "" : "s"}
                  </span>
                  {i < r.stops.length - 1 && <TrainFront />}
                </button>
              ))}
            </div>
          )}
          <div className="actions sticky">
            <Link className="primary" to={"/customize/" + r.id}>
              Customize trip <ArrowRight />
            </Link>
            <Save full r={r} />
          </div>
        </section>
        <RouteMap r={r} selected={index} select={select} />
      </div>
    </>
  );
}
const interests = ["Photography", "Food", "Nature", "Art and History"];
export function Customize() {
  const r = chosen(useParams().id)!,
    nav = useNavigate(),
    { data, update } = useAtlas();
  const [length, size] = useState(r ? days(r) : 1),
    [pace, set] = useState("Balanced"),
    [date, when] = useState(""),
    [likes, choose] = useState<string[]>([]),
    [locks, lock] = useState<number[]>([]),
    [review, show] = useState(false),
    [choice, chooseStart] = useState<StartChoice>("planned"),
    [origins, setOrigins] = useState<Record<number, string>>({});
  if (!r)
    return (
      <main>
        <Back to="/" label="Explore" />
        <h1>Route not found</h1>
      </main>
    );
  const stops = adjust(
    {
      ...r,
      stops: r.stops.map((s, i) => ({
        ...s,
        origin: origins[i]?.trim() || undefined,
        locked: locks.includes(i),
      })),
    },
    length,
  );
  const t = stops && startTrip(createTrip(r, stops, date, pace, likes), choice);
  function save() {
    if (!t) return;
    update({ trips: [t, ...data.trips] });
    nav(tripPath(t, [...data.trips, t]) + (choice === "flexible" ? "/places" : "?day=1"));
  }
  const changes = stops?.map((s, i) => (
    <button
      key={i}
      className="row stop"
      aria-pressed={locks.includes(i)}
      aria-label={"Lock " + s.name + ", " + s.nights + " nights"}
      onClick={() =>
        lock(locks.includes(i) ? locks.filter((v) => v !== i) : [...locks, i])
      }
    >
      {s.locked ? <Lock /> : <LockOpen />}
      <b>{s.name}</b>
      <span>
        {s.nights !== r.stops[i].nights && r.stops[i].nights + " → "}
        {s.nights} night{s.nights === 1 ? "" : "s"}
      </span>
    </button>
  )) || <p>Try more days or unlock a stop.</p>;
  const action = (
    <button disabled={!t} className="primary" onClick={() => show(true)}>
      Review changes <ArrowRight />
    </button>
  );
  return (
    <main className="duo custom">
      <section>
        <Back to={"/routes/" + r.id} label={r.title} />
        <h1>Make it yours</h1>
        <h2>When?</h2>
        <AtlasCalendar value={date} onChange={when} />
        <h2>How long?</h2>
        <div className="step">
          <button
            aria-label="Shorten"
            disabled={length <= 1}
            onClick={() => size(length - 1)}
          >
            <Minus />
          </button>
          {length} days
          <button
            aria-label="Extend"
            disabled={length >= 366}
            onClick={() => size(length + 1)}
          >
            <Plus />
          </button>
        </div>
        <h2>Pace</h2>
        <div className="segment">
          {["Relaxed", "Balanced", "Packed"].map((v) => (
            <button
              key={v}
              className={v === pace ? "primary" : ""}
              aria-pressed={v === pace}
              onClick={() => set(v)}
            >
              {v}
            </button>
          ))}
        </div>
        <h2>Starting areas</h2>
        {r.stops.map((s, i) => (
          <label key={i}>
            {s.name}
            <input
              placeholder="Neighbourhood (optional)"
              value={origins[i] || ""}
              onChange={(e) => setOrigins({ ...origins, [i]: e.target.value })}
            />
          </label>
        ))}
        <PlanningChoice value={choice} change={chooseStart} />
        <h2>Interests</h2>
        <div className="chips">
          {interests.map((v, i) => {
            const I = [Camera, Utensils, Leaf, Landmark][i],
              on = likes.includes(v);
            return (
              <button
                key={v}
                aria-pressed={on}
                className={on ? "chosen" : "outline"}
                onClick={() =>
                  choose(on ? likes.filter((a) => a !== v) : [...likes, v])
                }
              >
                <I />
                {v}
                {on && <Check />}
              </button>
            );
          })}
        </div>
      </section>
      <section className="sheet">
        <div className="cover">
          <Art country={r.country} />
        </div>
        <div>
          <h1>{r.title}</h1>
          <b>
            {days(r)} days → {length} days
          </b>
          <h2 className="blue">
            <Sparkle /> Suggested changes
          </h2>
          {changes}
          <p>
            {t
              ? "All " + r.stops.length + " stops kept"
              : "Minimum stay required"}
          </p>
          {action}
        </div>
      </section>
      <div className="mobileReview">{action}</div>
      {review && t && (
        <Sheet title="Review changes" close={() => show(false)}>
          <p>
            {length} days · {pace} · {date ? dateLabel(date) : "Flexible dates"}
          </p>
          {changes}
          <p>
            {t.items.filter((i) => i.day).length} scheduled ·{" "}
            {t.items.filter((i) => !i.day).length} saved for later
          </p>
          {t.items
            .filter((i) => !i.day)
            .map((i) => (
              <div key={i.id}>{i.title}</div>
            ))}
          <button className="primary" onClick={save}>
            Save my trip
          </button>
        </Sheet>
      )}
    </main>
  );
}
export function AI() {
  const auth = useAuth(),
    clerk = useClerk(),
    nav = useNavigate();
  const { data, update } = useAtlas();
  const live = location.hostname === "atlas.nhihadhassan.ca";
  const [draft, setDraft] = useState<AIDraft>();
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [text, set] = useState(
      "A slow week in Portugal by train. Give me time for street photography, bakeries and sunsets.",
    ),
    [id, change] = useState("lisbon"),
    [matched, match] = useState(true);
  const r = chosen(id)!;
  async function generate() {
    if (busy || !consent || !text.trim()) return;
    setBusy(true);
    setError("");
    try {
      const token = await auth.getToken();
      if (!token) throw Error("Sign in to generate a draft.");
      setDraft(await requestDraft(text, token));
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "AI unavailable. Try a curated match.",
      );
    } finally {
      setBusy(false);
    }
  }
  function saveDraft() {
    if (!draft) return;
    const trip: Trip = {
      id: uid(),
      title: draft.title,
      country: draft.country,
      zone: draft.zone,
      style: "Custom",
      season: "",
      stops: draft.stops,
      date: "",
      pace: "Balanced",
      interests: [],
      ideas: draft.activities.map((a) => a.title),
      items: draft.activities.map((a) => ({
        id: uid(),
        day: a.day,
        title: a.title,
        address: a.place,
        time: "",
        note: "AI suggestion. Verify details before travelling.",
      })),
    };
    update({ trips: [trip, ...data.trips] });
    nav(tripPath(trip, [...data.trips, trip]) + "?day=1");
  }
  function suggest(again = false) {
    setDraft(undefined);
    setError("");
    const q = normalize(text),
      hits = routes.filter(
        (r) =>
          q.includes(normalize(r.country)) ||
          r.stops.some((s) => q.includes(normalize(s.name))),
      );
    // "Another" must be able to leave a single match behind.
    const pool = hits.length > (again ? 1 : 0) ? hits : routes;
    const n = Number(q.match(/(\d+) days?/)?.[1] || 7);
    const ranked = [...pool].sort(
      (a, b) => Math.abs(days(a) - n) - Math.abs(days(b) - n),
    );
    match(hits.length > 0);
    change(ranked[again ? (ranked.indexOf(r) + 1) % ranked.length : 0].id);
  }
  return (
    <main className="duo ai">
      <section>
        <Back to="/" label="Explore" />
        <h1>
          Plan with AI <Sparkle className="blue" />
        </h1>
        <h2>Your idea</h2>
        <textarea
          aria-label="Your idea"
          maxLength={800}
          value={text}
          onChange={(e) => set(e.target.value)}
        />
        {live && (
          <>
            <p className="muted">
              Use only general destinations, approximate length and interests.
              Google may use free-tier prompts and responses to improve its
              products. Keep personal information, exact dates and booking
              details out of your prompt.
            </p>
            {auth.isSignedIn ? (
              <>
                <label className="row">
                  <input
                    type="checkbox"
                    checked={consent}
                    onChange={(e) => setConsent(e.target.checked)}
                  />{" "}
                  I am 18 or older and agree to send this non-sensitive prompt
                  to Gemini.
                </label>
                <button
                  className="primary"
                  disabled={busy || !consent || !text.trim()}
                  onClick={() => void generate()}
                >
                  {busy ? "Drafting your trip…" : "Generate AI draft"}{" "}
                  <Sparkle />
                </button>
              </>
            ) : (
              <button className="primary" onClick={() => clerk.openSignIn()}>
                Sign in to generate an AI draft
              </button>
            )}
            {error && <p role="alert">{error}</p>}
          </>
        )}
        <button className="outline" disabled={busy} onClick={() => suggest()}>
          Find a match
        </button>
        <p className="muted">
          {live
            ? "Curated routes are always available."
            : "AI off · Local suggestions only"}
        </p>
        <button className="blue" disabled={busy} onClick={() => suggest(true)}>
          <RotateCcw />
          Try another route
        </button>
      </section>
      <section className="sheet sky">
        <div className="cover">
          <Art country={draft?.country ?? r.country} />
        </div>
        {draft ? (
          <div>
            <b className="blue" role="status">
              AI draft · {draft.stops.reduce((n, s) => n + s.nights, 1)} days
            </b>
            <h1>{draft.title}</h1>
            <p>
              Flexible dates. Review and verify suggestions before you travel.
            </p>
            {draft.stops.map((s, i) => (
              <div key={i} className="row stop">
                <strong>{s.name}</strong>
                {s.nights} night{s.nights === 1 ? "" : "s"}
              </div>
            ))}
            <h2>Suggested activities</h2>
            {draft.activities.map((a, i) => (
              <div key={i} className="row stop">
                <strong>
                  Day {a.day} · {a.title}
                </strong>
                <span>{a.place}</span>
              </div>
            ))}
            <button className="primary" disabled={busy} onClick={saveDraft}>
              Save and edit itinerary <ArrowRight />
            </button>
          </div>
        ) : (
          <div>
            <b className="blue" role="status">
              {matched ? "Curated match" : "No match for that. A suggestion"} ·{" "}
              {days(r)} days
            </b>
            <h1>{r.title}</h1>
            {r.stops.map((s, i) => (
              <div key={i} className="row stop">
                <strong>{s.name}</strong>
                {s.nights} night{s.nights === 1 ? "" : "s"}
              </div>
            ))}
            <Link className="primary" to={"/routes/" + r.id}>
              Review itinerary <ArrowRight />
            </Link>
          </div>
        )}
      </section>
    </main>
  );
}
