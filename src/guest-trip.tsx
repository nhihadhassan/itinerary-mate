import { TripHero, dayTitle } from "./trip-hero";
import { NotFound } from "./not-found";
import { entryPhoto, PlacePhoto, PhotoCredit } from "./experience-photos";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams, useLocation } from "react-router-dom";
import { useAuth, useClerk } from "@clerk/react";
import {
  ArrowRight,
  MapPin,
  Plus,
  Pencil,
  Download,
  RefreshCw,
} from "lucide-react";
import { Sheet } from "./context";
import { download } from "./store";
import { same } from "./merge";
import {
  ItineraryGrid,
  TripHighlights,
  OverviewMap,
} from "./trip-overview-content";
import {
  clock,
  current,
  days,
  ordered,
  entryKind,
  type Entry,
  type Trip,
} from "./domain";
import { parseImport } from "./transfer";
import { recapDayTitle } from "./recap";
import { tripStage } from "./overview-model";
import { request } from "./publication";

export function GuestTrip({ tripKey }: { tripKey?: string }) {
  const params = useParams();
  const key = tripKey ?? params.key;
  const { isSignedIn, userId } = useAuth();
  const viewer = isSignedIn === true ? (userId ?? "signed-in") : "guest";
  return <GuestTripView key={JSON.stringify([key, viewer])} shareKey={key} />;
}

function GuestTripView({ shareKey: key }: { shareKey?: string }) {
  const { getToken, isSignedIn } = useAuth();
  const authenticated = isSignedIn === true;
  const tokenRef = useRef(getToken);
  tokenRef.current = getToken;
  const { openSignIn } = useClerk();
  const [trip, setTrip] = useState<Trip | null>();
  const [failed, fail] = useState(false);
  const [preview, setPreview] = useState<Entry>();
  const [freshness, setFreshness] = useState<
    "current" | "refreshing" | "offline" | "unavailable"
  >("refreshing");
  const [refreshTick, refresh] = useState(0);
  const location = useLocation();
  const navigate = useNavigate();
  useEffect(() => {
    if (
      [
        "#atlas-main",
        "#itinerary",
        "#trip-map",
        "#guest-details",
        "#guest-ideas",
      ].includes(location.hash)
    ) {
      const target = document.getElementById(location.hash.slice(1));
      target?.scrollIntoView({ block: "start" });
    }
  }, [location.hash, location.search, trip?.id]);
  const [now, setNow] = useState(() => new Date());
  const loaded = useRef(false);
  const [member, setMember] = useState(false);
  const [editing, setEditing] = useState<{ day: number; item?: Entry }>();
  const [editError, setEditError] = useState("");
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    const update = () => {
      if (!editing && !saving && document.visibilityState === "visible") {
        setNow(new Date());
        refresh((value) => value + 1);
      }
    };
    const offline = () => {
      setFreshness("offline");
      setMember(false);
    };
    const interval = window.setInterval(update, 60000);
    const reconnect = () => {
      if (!saving) refresh((value) => value + 1);
    };
    window.addEventListener("online", reconnect);
    window.addEventListener("offline", offline);
    document.addEventListener("visibilitychange", update);
    return () => {
      clearInterval(interval);
      window.removeEventListener("online", reconnect);
      window.removeEventListener("offline", offline);
      document.removeEventListener("visibilitychange", update);
    };
  }, [editing, saving]);
  useEffect(() => {
    let active = true;
    setFreshness("refreshing");
    async function load() {
      try {
        let result = await request<Trip | null>("trip", { key });
        const token = authenticated
          ? await tokenRef.current().catch(() => null)
          : null;
        if (!result && token)
          result = await request<Trip | null>("trip", { key }, token);
        const allowed =
          result && token
            ? await request<boolean>("member", { key: result.id }, token).catch(
                () => false,
              )
            : false;
        if (!active) return;
        if (result)
          result = parseImport(
            JSON.stringify({ version: 1, trips: [result], saved: [] }),
          ).trips[0];
        loaded.current = Boolean(result);
        setMember(Boolean(allowed));
        setTrip((previous) => (same(previous, result) ? previous : result));
        fail(false);
        setFreshness("current");
      } catch {
        if (!active) return;
        setMember(false);
        setFreshness(navigator.onLine ? "unavailable" : "offline");
        if (!loaded.current) fail(true);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [key, authenticated, refreshTick]);
  if (failed)
    return (
      <main>
        <h1>
          {freshness === "offline" ? "You’re offline" : "Could not open trip"}
        </h1>
        <p>
          {freshness === "offline"
            ? "Reconnect to verify access and open this itinerary."
            : "Try refreshing the shared itinerary."}
        </p>
        <button onClick={() => refresh((value) => value + 1)}>Retry</button>
      </main>
    );
  if (trip === undefined)
    return (
      <main>
        <p role="status">Opening itinerary…</p>
      </main>
    );
  if (!trip)
    return (
      <NotFound unavailable>
        {!isSignedIn && (
          <button className="outline" onClick={() => openSignIn()}>
            Sign in if you were invited
          </button>
        )}
      </NotFound>
    );
  async function saveEntry(
    entry: Pick<Entry, "day" | "title" | "time" | "address" | "note"> | null,
  ) {
    if (!editing || saving || !trip || freshness !== "current" || !member)
      return;
    setSaving(true);
    setEditError("");
    try {
      const token = await getToken();
      const result = await request<{ accepted: boolean; trip: Trip }>(
        "edit",
        {
          key: trip.id,
          entryId: editing.item?.id || crypto.randomUUID(),
          before: editing.item || null,
          entry,
        },
        token,
      );
      const updated = parseImport(
        JSON.stringify({ version: 1, trips: [result.trip], saved: [] }),
      ).trips[0];
      setTrip(updated);
      setFreshness("current");
      if (result.accepted) setEditing(undefined);
      else
        setEditError(
          "Someone else changed this stop. Close this editor and open the latest version.",
        );
    } catch {
      setEditError(
        "Could not save this change. Check your access and try again.",
      );
    } finally {
      setSaving(false);
    }
  }
  const duration = days(trip);
  const stage = tripStage(trip, now);
  const paramsView = new URLSearchParams(location.search);
  const selectedDay = Math.max(
    1,
    Math.min(
      duration,
      Math.trunc(Number(paramsView.get("day"))) ||
        (stage === "active" ? current(trip, now) : 1),
    ),
  );
  const dayHref = (day: number) =>
    location.pathname + "?day=" + day + "#guest-details";
  const selectEntry = (entry: Entry) => {
    if (entry.day) navigate(dayHref(entry.day));
    else navigate(location.pathname + "#guest-ideas");
  };
  const canEdit = member && freshness === "current";
  const showEntries = (entries: Entry[]) => (
    <ul className="guest-entries">
      {entries.map((item) => (
        <li key={item.id}>
          <small>
            {clock(item.time)}
            {item.durationMinutes ? " · " + item.durationMinutes + " min" : ""}
          </small>
          <strong>{item.title}</strong>
          {canEdit && (
            <button
              className="outline"
              aria-label={"Edit " + item.title}
              onClick={() => {
                setEditing({ day: item.day, item });
                setEditError("");
              }}
            >
              <Pencil size={14} /> Edit
            </button>
          )}
          {item.address && (
            <p>
              <MapPin size={14} /> {item.address}
            </p>
          )}
          {item.note && <p className="guest-note">{item.note}</p>}
        </li>
      ))}
    </ul>
  );
  return (
    <div className="overview-root">
      <TripHero trip={trip} now={now} />
      <main
        className={
          "overview-content guest-trip" +
          (stage === "past" ? " overview-past" : "")
        }
      >
        <div className="shared-toolbar">
          <small role="status">
            {freshness === "offline"
              ? "Offline · Last viewed itinerary"
              : freshness === "unavailable"
                ? "Refresh unavailable · Last viewed itinerary"
                : freshness === "refreshing"
                  ? "Checking for updates…"
                  : member
                    ? "Shared trip · You can edit"
                    : "Read-only itinerary"}
          </small>
          <button
            className="blue"
            disabled={freshness === "refreshing" || Boolean(editing)}
            onClick={() => {
              setNow(new Date());
              refresh((value) => value + 1);
            }}
          >
            <RefreshCw size={16} /> Refresh
          </button>
          <button
            className="outline"
            title="Save a personal offline backup that can be imported in Profile"
            onClick={() =>
              download("atlas-shared-itinerary", {
                version: 1,
                trips: [trip],
                saved: [],
              })
            }
          >
            <Download size={16} /> Download offline copy
          </button>
        </div>
        {trip.travellers?.length ? (
          <div className="traveller-strip">
            <div className="traveller-label">
              <b>Travellers</b>
              <small>
                {trip.travellers.length}{" "}
                {trip.travellers.length === 1 ? "person" : "people"}
              </small>
            </div>
            <div className="traveller-overview">
              <div className="traveller-faces" aria-hidden="true">
                {trip.travellers.slice(0, 5).map((person, index) => (
                  <span
                    key={person.id}
                    className={"traveller-face face-" + index}
                  >
                    {person.name
                      .trim()
                      .split(/\s+/)
                      .map((part) => part[0])
                      .slice(0, 2)
                      .join("")
                      .toUpperCase()}
                  </span>
                ))}
                {trip.travellers.length > 5 && (
                  <span className="traveller-face traveller-overflow">
                    +{trip.travellers.length - 5}
                  </span>
                )}
              </div>
              <div className="traveller-summary">
                <b>{trip.travellers.map((person) => person.name).join(", ")}</b>
                <small>Travel group</small>
              </div>
            </div>
          </div>
        ) : null}
        <div
          className="overview-jumps"
          role="navigation"
          aria-label="Itinerary sections"
        >
          <div>
            <a href="#itinerary">Itinerary</a>
            <a href="#trip-map">Trip map</a>
            <a href="#guest-details">Daily itinerary</a>
            <a href="#guest-ideas">Places & ideas</a>
          </div>
          <Link to={dayHref(selectedDay)}>
            Open plan <ArrowRight />
          </Link>
        </div>
        {stage === "past" && (
          <TripHighlights
            readOnly
            trip={trip}
            now={now}
            dayHref={dayHref}
            setPreview={setPreview}
          />
        )}
        <ItineraryGrid
          trip={trip}
          now={now}
          dayHref={dayHref}
          mapHref={location.pathname + location.search + "#shared-map-expanded"}
          select={selectEntry}
        />
        {stage !== "past" && (
          <TripHighlights
            readOnly
            trip={trip}
            now={now}
            dayHref={dayHref}
            setPreview={setPreview}
          />
        )}
        {location.hash === "#shared-map-expanded" && (
          <Sheet
            title="Trip map"
            close={() =>
              navigate(location.pathname + location.search, { replace: true })
            }
          >
            <div className="shared-expanded-map">
              <OverviewMap
                expanded
                trip={trip}
                day={selectedDay}
                select={(entry) => {
                  selectEntry(entry);
                }}
              />
            </div>
          </Sheet>
        )}
        <section id="guest-details" className="shared-day-details">
          <div className="overview-heading">
            <h2>Daily itinerary</h2>
            <label className="shared-day-picker">
              Day
              <select
                value={selectedDay}
                onChange={(e) => navigate(dayHref(Number(e.target.value)))}
              >
                {Array.from({ length: duration }, (_, index) => (
                  <option key={index} value={index + 1}>
                    Day {index + 1} · {dayTitle(trip, index + 1)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <h3>
            {stage === "past"
              ? recapDayTitle(
                  trip,
                  ordered(trip, selectedDay),
                  dayTitle(trip, selectedDay),
                )
              : dayTitle(trip, selectedDay)}
          </h3>
          {trip.dayOrigins?.[selectedDay] && (
            <p>Starting area · {trip.dayOrigins[selectedDay]}</p>
          )}
          {trip.dayStarts?.[selectedDay] && (
            <p>Start · {clock(trip.dayStarts[selectedDay])}</p>
          )}
          {ordered(trip, selectedDay).length ? (
            showEntries(ordered(trip, selectedDay))
          ) : (
            <p>No activities scheduled.</p>
          )}
          {canEdit && (
            <button
              className="outline"
              onClick={() => {
                setEditing({ day: selectedDay });
                setEditError("");
              }}
            >
              <Plus size={16} /> Add activity
            </button>
          )}
          <div className="actions shared-day-controls">
            {selectedDay > 1 && (
              <Link className="outline" to={dayHref(selectedDay - 1)}>
                Previous day
              </Link>
            )}
            {selectedDay < duration && (
              <Link className="primary" to={dayHref(selectedDay + 1)}>
                Next day <ArrowRight />
              </Link>
            )}
          </div>
        </section>
        <section id="guest-ideas" className="shared-places">
          <h2>Places & ideas</h2>
          <ul className="shared-places-list">
            {trip.items
              .filter((entry) => entry.day > 0 && entryKind(entry) === "place")
              .map((entry) => (
                <li key={entry.id}>
                  <Link to={dayHref(entry.day)}>
                    <MapPin size={16} />
                    <span>{entry.title}</span>
                    <small>Day {entry.day}</small>
                    <ArrowRight size={16} />
                  </Link>
                </li>
              ))}
          </ul>
          {trip.items.some((i) => i.day === 0) && (
            <>
              <h3>Saved ideas</h3>
              {showEntries(ordered(trip, 0))}
            </>
          )}
          {!trip.items.some(
            (entry) => entry.day === 0 || entryKind(entry) === "place",
          ) && <p>No places or ideas saved yet.</p>}
        </section>
        {preview && (
          <Sheet title={preview.title} close={() => setPreview(undefined)}>
            <PlacePhoto photo={entryPhoto(preview)} title={preview.title} />
            {entryPhoto(preview) && (
              <PhotoCredit photo={entryPhoto(preview)!} />
            )}
            <Link
              className="primary"
              to={dayHref(preview.day)}
              onClick={() => setPreview(undefined)}
            >
              Open day {preview.day} <ArrowRight />
            </Link>
          </Sheet>
        )}
        {editing && (
          <Sheet
            title={editing.item ? "Edit activity" : "Add activity"}
            close={() => {
              if (!saving) setEditing(undefined);
            }}
          >
            {!canEdit && (
              <p role="status">
                Reconnect and refresh access to save this change.
              </p>
            )}
            <form
              onSubmit={(event) => {
                event.preventDefault();
                const form = new FormData(event.currentTarget);
                void saveEntry({
                  day: Number(form.get("day")),
                  title: String(form.get("title")).trim(),
                  time: String(form.get("time")),
                  address: String(form.get("address")),
                  note: String(form.get("note")),
                });
              }}
            >
              <label>
                Day
                <select name="day" defaultValue={editing.day}>
                  <option value={0}>Saved ideas</option>
                  {Array.from({ length: duration }, (_, i) => (
                    <option key={i} value={i + 1}>
                      Day {i + 1}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Title
                <input
                  name="title"
                  required
                  defaultValue={editing.item?.title}
                />
              </label>
              <label>
                Time
                <input
                  name="time"
                  type="time"
                  defaultValue={editing.item?.time}
                />
              </label>
              <label>
                Address
                <input name="address" defaultValue={editing.item?.address} />
              </label>
              <label>
                Notes
                <textarea name="note" defaultValue={editing.item?.note} />
              </label>
              <button className="primary" disabled={saving || !canEdit}>
                {saving ? "Saving…" : "Save activity"}
              </button>
              {editing.item && (
                <button
                  type="button"
                  className="outline"
                  disabled={saving || !canEdit}
                  onClick={() => {
                    if (
                      confirm("Remove this activity from the shared itinerary?")
                    )
                      void saveEntry(null);
                  }}
                >
                  Remove activity
                </button>
              )}
            </form>
            {editError && <p role="alert">{editError}</p>}
          </Sheet>
        )}
      </main>
    </div>
  );
}
