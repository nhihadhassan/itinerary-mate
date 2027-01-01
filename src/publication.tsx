import { TripHero, dayTitle } from "./trip-hero";
import { NotFound } from "./not-found";
import { entryPhoto, PlacePhoto } from "./experience-photos";
import { recapHighlights } from "./recap";
import { lazy, Suspense, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useAuth, useClerk, useUser } from "@clerk/react";
import {
  ArrowRight,
  Globe,
  Lock,
  Users,
  Share2,
  Copy,
  MapPin,
  History,
  Plus,
  Pencil,
} from "lucide-react";
import { Art } from "./art";
import { Sheet } from "./context";
import {
  clock,
  dateLabel,
  dayAt,
  dayList,
  days,
  ordered,
  type Entry,
  type Trip,
} from "./domain";
import { parseImport } from "./transfer";
import { recapDayTitle } from "./recap";
import { tripStage } from "./overview-model";

const GeographicMap = lazy(() =>
  import("./geographic-map").then((m) => ({ default: m.GeographicMap })),
);
const endpoint =
  "https://zgafubhzhxikuknihmnu.supabase.co/functions/v1/atlas-publication";
type Visibility = "private" | "friends" | "public";
type Settings = {
  visibility: Visibility;
  secret: string | null;
  joinCode: string | null;
  friends: { subject: string; name: string }[];
};
type Activity = {
  id: number;
  actor: string;
  display_name: string;
  happened_at: string;
  before_entry: Entry | null;
  after_entry: Entry | null;
};
type Card = Pick<Trip, "id" | "title" | "country" | "date" | "stops">;

async function request<T>(
  cmd: string,
  args: object = {},
  token?: string | null,
): Promise<T> {
  const response = await fetch(endpoint, {
    method: "POST",
    cache: "no-store",
    credentials: "omit",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: "Bearer " + token } : {}),
    },
    body: JSON.stringify({ cmd, args }),
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok)
    throw Error(
      response.status === 403
        ? "Sync this trip to your Atlas account first."
        : "Sharing is unavailable. Try again.",
    );
  return response.json();
}

const modes = [
  { value: "private", label: "Private", detail: "Only you", Icon: Lock },
  {
    value: "friends",
    label: "Share with friends",
    detail: "Secret link or invited Atlas accounts",
    Icon: Users,
  },
  {
    value: "public",
    label: "Public",
    detail: "Listed on Atlas for anyone to view",
    Icon: Globe,
  },
] as const;

export function PublicationSettings({ trip }: { trip: Trip }) {
  const { getToken, isSignedIn } = useAuth();
  const { openSignIn } = useClerk();
  const [open, show] = useState(false);
  const [settings, setSettings] = useState<Settings>();
  const [busy, setBusy] = useState(false);
  const [message, say] = useState("");
  const [activity, setActivity] = useState<Activity[]>();
  const [activityOpen, showActivity] = useState(false);
  const [activityError, setActivityError] = useState("");
  async function change(cmd: string, args: object = {}) {
    if (busy) return;
    setBusy(true);
    say("");
    try {
      const token = await getToken();
      if (!token) throw Error("Sign in to manage sharing.");
      setSettings(
        await request<Settings>(cmd, { tripId: trip.id, ...args }, token),
      );
      if (cmd === "revoke")
        say(
          "Member access revoked. Any active invitation link has been replaced.",
        );
      else if (cmd !== "settings") say("Sharing updated.");
    } catch (error) {
      say(error instanceof Error ? error.message : "Sharing is unavailable.");
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    const openSharing = (event: Event) => {
      if ((event as CustomEvent<string>).detail === trip.id) launch();
    };
    window.addEventListener("atlas:share-trip", openSharing);
    return () => window.removeEventListener("atlas:share-trip", openSharing);
  }, [trip.id, isSignedIn]);
  useEffect(() => {
    if (open && isSignedIn) void change("settings");
  }, [open, isSignedIn, trip.id]);
  function launch() {
    show(true);
  }
  async function openActivity() {
    showActivity(true);
    setActivity(undefined);
    setActivityError("");
    try {
      const token = await getToken();
      if (!token) throw Error("Sign in to review activity.");
      setActivity(
        await request<Activity[]>("activity", { tripId: trip.id }, token),
      );
    } catch (e) {
      setActivityError(
        e instanceof Error ? e.message : "Activity unavailable.",
      );
    }
  }
  async function copyLink(key: string, path = "/shared/") {
    const link = location.origin + path + encodeURIComponent(key);
    try {
      await navigator.clipboard.writeText(link);
      say("Link copied.");
    } catch {
      say("Copy the link from the field below.");
    }
  }
  const linkField = (key: string, label: string, path = "/shared/") => (
    <div className="publication-link">
      <label>
        {label}
        <input
          readOnly
          value={location.origin + path + encodeURIComponent(key)}
          onFocus={(e) => e.target.select()}
        />
      </label>
      <button className="outline" onClick={() => void copyLink(key, path)}>
        <Copy size={16} /> Copy link
      </button>
      {path === "/shared/" && (
        <Link className="blue" to={path + encodeURIComponent(key)} target="_blank" rel="noopener">
          Preview guest view <ArrowRight size={16} />
        </Link>
      )}
    </div>
  );
  return (
    <>
      <button className="outline publication-trigger" onClick={launch}>
        <Share2 size={17} /> Share trip{" "}
        {settings && (
          <small>
            · {modes.find((m) => m.value === settings.visibility)?.label}
          </small>
        )}
      </button>
      {isSignedIn && (
        <button
          className="outline publication-trigger"
          onClick={() => void openActivity()}
        >
          <History size={17} /> Activity
        </button>
      )}
      {activityOpen && (
        <Sheet title="Trip activity" close={() => showActivity(false)}>
          <p>Changes made by trip members to the shared itinerary.</p>
          {activityError && <p role="alert">{activityError}</p>}
          {!activity && !activityError && (
            <p role="status">Loading activity…</p>
          )}
          {activity?.length === 0 && <p>No changes from trip members yet.</p>}
          {activity?.map((row) => (
            <article className="publication-activity" key={row.id}>
              <strong>
                {row.display_name} ·{" "}
                {row.before_entry
                  ? row.after_entry
                    ? "Edited"
                    : "Removed"
                  : "Added"}{" "}
                {row.after_entry?.title || row.before_entry?.title}
              </strong>
              <small>{new Date(row.happened_at).toLocaleString()}</small>
              {(["day", "title", "time", "address", "note"] as const)
                .filter(
                  (field) =>
                    row.before_entry?.[field] !== row.after_entry?.[field],
                )
                .map((field) => (
                  <div key={field}>
                    <b>{field}</b>
                    <p>
                      {String(row.before_entry?.[field] ?? "—")} →{" "}
                      {String(row.after_entry?.[field] ?? "—")}
                    </p>
                  </div>
                ))}
            </article>
          ))}
          <button className="outline" onClick={() => void openActivity()}>
            Refresh activity
          </button>
        </Sheet>
      )}
      {open && (
        <Sheet title="Trip privacy & sharing" close={() => show(false)}>
          <p>{trip.title}</p>
          {!isSignedIn ? (
            <>
              <p>
                Sign in and sync your trip to manage its visibility. Your trip’s
                visibility is managed through your synced account.
              </p>
              <button className="primary" onClick={() => openSignIn()}>
                Sign in
              </button>
            </>
          ) : (
            <>
              {!settings && (
                <p>
                  {busy
                    ? "Checking visibility…"
                    : "Connect and sync your trip to check its visibility."}
                </p>
              )}
              {settings && (
                <>
                  <fieldset className="publication-modes" disabled={busy}>
                    <legend>Who can see this itinerary?</legend>
                    {modes.map(({ value, label, detail, Icon }) => (
                      <label
                        key={value}
                        className={
                          settings.visibility === value ? "selected" : ""
                        }
                      >
                        <input
                          type="radio"
                          name="publication"
                          checked={settings.visibility === value}
                          onChange={() => {
                            if (
                              value !== "private" &&
                              !confirm(
                                "Share this itinerary, including all activity notes, accommodation addresses and traveller names?",
                              )
                            )
                              return;
                            void change("visibility", { visibility: value });
                          }}
                        />
                        <Icon size={19} />
                        <span>
                          <strong>{label}</strong>
                          <small>{detail}</small>
                        </span>
                      </label>
                    ))}
                  </fieldset>
                  {settings.visibility === "public" &&
                    linkField(trip.id, "Public link")}
                  {settings.visibility === "friends" && (
                    <>
                      <h3>Anyone with the link</h3>
                      {settings.secret ? (
                        <>
                          {linkField(settings.secret, "Secret link")}
                          <div className="actions">
                            <button
                              className="outline"
                              disabled={busy}
                              onClick={() => void change("rotate")}
                            >
                              Replace link
                            </button>
                            <button
                              className="outline"
                              disabled={busy}
                              onClick={() => void change("disable_link")}
                            >
                              Disable link
                            </button>
                          </div>
                        </>
                      ) : (
                        <button
                          className="outline"
                          disabled={busy}
                          onClick={() => void change("rotate")}
                        >
                          Create secret link
                        </button>
                      )}
                      <h3>Invite friends to join and edit</h3>
                      <p>
                        Send this invitation link. Friends can sign in or create
                        an account, accept the invitation, and edit the
                        itinerary. Their changes appear in Activity.
                      </p>
                      {settings.joinCode ? (
                        <>
                          {linkField(
                            settings.joinCode,
                            "Invitation link",
                            "/join/",
                          )}
                          <div className="actions">
                            <button
                              className="outline"
                              disabled={busy}
                              onClick={() => void change("rotate_join")}
                            >
                              Replace invitation
                            </button>
                            <button
                              className="outline"
                              disabled={busy}
                              onClick={() => void change("disable_join")}
                            >
                              Disable invitation
                            </button>
                          </div>
                        </>
                      ) : (
                        <button
                          className="outline"
                          disabled={busy}
                          onClick={() => void change("rotate_join")}
                        >
                          Create invitation link
                        </button>
                      )}
                      <h3>Trip members</h3>
                      <p>
                        Revoking a member also replaces any active invitation
                        link.
                      </p>
                      {settings.friends.length === 0 && (
                        <p>No friends have joined yet.</p>
                      )}
                      {settings.friends.map((friend) => (
                        <div
                          className="publication-friend"
                          key={friend.subject}
                        >
                          <span>{friend.name}</span>
                          <button
                            disabled={busy}
                            onClick={() =>
                              void change("revoke", { subject: friend.subject })
                            }
                          >
                            Revoke
                          </button>
                        </div>
                      ))}
                    </>
                  )}
                  <p className="publication-note">
                    Guests see the current synced itinerary, including names,
                    notes and addresses. Personal budget, booking records,
                    tickets and traveller profile photos stay in your private
                    planning area.
                  </p>
                </>
              )}
              {!settings && !busy && (
                <button onClick={() => void change("settings")}>Retry</button>
              )}
            </>
          )}
          <p role="status">{message}</p>
        </Sheet>
      )}
    </>
  );
}

export function PublicTrips({ embedded = false }: { embedded?: boolean }) {
  const [cards, setCards] = useState<Card[]>();
  const [failed, fail] = useState(false);
  useEffect(() => {
    let active = true;
    request<Card[]>("public_list")
      .then((rows) => {
        if (active) setCards(rows);
      })
      .catch(() => {
        if (active) fail(true);
      });
    return () => {
      active = false;
    };
  }, []);
  const items = embedded ? cards?.slice(0, 4) : cards;
  const content = (
    <>
      <div className="row">
        <h2>
          {embedded ? "Public itineraries" : "Explore public itineraries"}
        </h2>
        {embedded && (
          <Link className="blue" to="/public-trips">
            View all <ArrowRight size={16} />
          </Link>
        )}
      </div>
      {!cards && !failed && <p role="status">Loading itineraries…</p>}
      {failed && !embedded && (
        <p>
          Public itineraries are unavailable.{" "}
          <button onClick={() => location.reload()}>Retry</button>
        </p>
      )}
      {cards?.length === 0 && <p>No public itineraries yet.</p>}
      <div className="history publication-cards">
        {items?.map((t) => (
          <article key={t.id}>
            <Link to={"/trips/" + encodeURIComponent(t.id) + "/overview"}>
              <div className="cover">
                <Art country={t.country} />
                <div className="stamp">{t.country}</div>
              </div>
              <h3>{t.title}</h3>
              <p>
                {t.date ? dateLabel(t.date) : "Dates flexible"} ·{" "}
                {t.stops.reduce((sum, s) => sum + s.nights, 1)} days
              </p>
            </Link>
          </article>
        ))}
      </div>
    </>
  );
  return embedded ? (
    <section className="publication-collection">{content}</section>
  ) : (
    <main>
      <Link to="/" className="blue">
        ← Explore Atlas
      </Link>
      <h1>Public trips</h1>
      {content}
    </main>
  );
}

export function JoinTrip() {
  const { key } = useParams();
  const { getToken, isSignedIn } = useAuth();
  const { openSignIn, openSignUp } = useClerk();
  const { user } = useUser();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function join() {
    setBusy(true);
    setError("");
    try {
      const token = await getToken();
      if (!token) throw Error("Sign in to accept the invitation.");
      const result = await request<{ tripId: string }>(
        "join",
        {
          key,
          name:
            user?.fullName ||
            user?.username ||
            user?.firstName ||
            "Atlas traveller",
        },
        token,
      );
      navigate("/shared/" + encodeURIComponent(result.tripId), {
        replace: true,
      });
    } catch {
      setError(
        "This invitation is unavailable or has been replaced. Ask the trip owner for a new link.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <main>
      <h1>Join an Atlas trip</h1>
      <p>
        Accept the invitation to view and edit the shared itinerary using your
        own Atlas account.
      </p>
      {isSignedIn ? (
        <button className="primary" disabled={busy} onClick={() => void join()}>
          {busy ? "Joining…" : "Accept invitation & join trip"}
        </button>
      ) : (
        <div className="actions">
          <button
            className="primary"
            onClick={() =>
              openSignIn({
                forceRedirectUrl: location.href,
                signUpForceRedirectUrl: location.href,
              })
            }
          >
            Sign in
          </button>
          <button
            className="outline"
            onClick={() =>
              openSignUp({
                forceRedirectUrl: location.href,
                signInForceRedirectUrl: location.href,
              })
            }
          >
            Create an account
          </button>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
    </main>
  );
}

export function JoinedTrips() {
  const { isSignedIn, getToken } = useAuth();
  const [cards, setCards] = useState<Card[]>();
  useEffect(() => {
    if (!isSignedIn) {
      setCards(undefined);
      return;
    }
    let active = true;
    void getToken()
      .then((token) => (token ? request<Card[]>("joined", {}, token) : []))
      .then((rows) => {
        if (active) setCards(rows);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isSignedIn, getToken]);
  if (!cards?.length) return null;
  return (
    <section>
      <h2>Trips I’ve joined</h2>
      <div className="history">
        {cards.map((trip) => (
          <article key={trip.id}>
            <Link to={"/shared/" + encodeURIComponent(trip.id)}>
              <div className="cover">
                <Art country={trip.country} />
              </div>
              <h3>{trip.title}</h3>
              <p>Shared trip · Edit itinerary</p>
            </Link>
          </article>
        ))}
      </div>
    </section>
  );
}

export function GuestTrip({ tripKey }: { tripKey?: string }) {
  const params = useParams();
  const key = tripKey ?? params.key;
  const { getToken, isSignedIn } = useAuth();
  const { openSignIn } = useClerk();
  const [trip, setTrip] = useState<Trip | null>();
  const [failed, fail] = useState(false);
  const [selected, select] = useState<Entry>();
  const [mapDay, setMapDay] = useState(1);
  const [member, setMember] = useState(false);
  const [editing, setEditing] = useState<{ day: number; item?: Entry }>();
  const [editError, setEditError] = useState("");
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    let active = true;
    setTrip(undefined);
    fail(false);
    setMember(false);
    async function load() {
      try {
        let result = await request<Trip | null>("trip", { key });
        if (!result && isSignedIn) {
          const token = await getToken();
          if (token)
            result = await request<Trip | null>("trip", { key }, token);
        }
        if (result && isSignedIn) {
          const token = await getToken();
          if (token) {
            const allowed = await request<boolean>(
              "member",
              { key: result.id },
              token,
            ).catch(() => false);
            if (active) setMember(allowed);
          }
        }
        if (!active) return;
        if (result)
          result = parseImport(
            JSON.stringify({ version: 1, trips: [result], saved: [] }),
          ).trips[0];
        setTrip(result);
      } catch {
        if (active) fail(true);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [key, isSignedIn, getToken]);
  if (failed)
    return (
      <main>
        <h1>Could not open trip</h1>
        <button onClick={() => location.reload()}>Retry</button>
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
    if (!editing || saving || !trip) return;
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
  const stage = tripStage(trip);
  const showEntries = (entries: Entry[]) => (
    <ul className="guest-entries">
      {entries.map((item) => (
        <li key={item.id}>
          <small>
            {clock(item.time)}
            {item.durationMinutes ? " · " + item.durationMinutes + " min" : ""}
          </small>
          <strong>{item.title}</strong>
          {member && (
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
      <TripHero trip={trip} />
      <main className="overview-content guest-trip">
        <div className="row">
          <small>
            {member ? "Shared trip · You can edit" : "Read-only itinerary"}
          </small>
          <Link className="blue" to="/public-trips">
            Public trips <ArrowRight size={16} />
          </Link>
        </div>
        {trip.travellers?.length ? (
          <section>
            <h2>Travellers</h2>
            <div className="guest-travellers">
              {trip.travellers.map((t) => (
                <span key={t.id}>{t.name}</span>
              ))}
            </div>
          </section>
        ) : null}
        <div className="guest-jumps overview-jumps" role="navigation" aria-label="Itinerary sections">
          <a href="#guest-route">Trip map</a>
          <a href="#guest-days">Daily itinerary</a>
          {trip.items.some((i) => i.day === 0) && (
            <a href="#guest-ideas">Ideas</a>
          )}
        </div>
        <div className="overview-grid guest-overview-grid">
        <section id="guest-days">
          <div className="overview-heading"><h2>Daily itinerary</h2><small>{duration} days</small></div>
          {Array.from({ length: duration }, (_, i) => {
            const day = i + 1,
              entries = ordered(trip, day),
              title = dayTitle(trip, day);
            return (
              <details
                className="guest-day overview-day"
                id={"guest-day-" + day}
                key={day}
                open={day === 1 ? true : undefined}
              >
                <summary>
                  <span>
                    Day {day}{" "}
                    {trip.date && " · " + dateLabel(dayAt(trip.date, i))}
                  </span>
                  <strong>
                    {stage === "past"
                      ? recapDayTitle(trip, entries, title)
                      : title}
                  </strong>
                  <small>{entries.length} {entries.length === 1 ? "stop" : "stops"}</small>
                </summary>
                {trip.dayOrigins?.[day] && (
                  <p>Starting area · {trip.dayOrigins[day]}</p>
                )}
                {trip.dayStarts?.[day] && (
                  <p>Start · {clock(trip.dayStarts[day])}</p>
                )}
                {entries.length ? (
                  showEntries(entries)
                ) : (
                  <p>No activities scheduled.</p>
                )}
                {member && (
                  <button
                    className="outline"
                    onClick={() => {
                      setEditing({ day });
                      setEditError("");
                    }}
                  >
                    <Plus size={16} /> Add activity
                  </button>
                )}
              </details>
            );
          })}
        </section>
        <section id="guest-route">
          <div className="overview-heading"><h2>Trip map</h2></div>
          <div className="guest-stops">
            {trip.stops.map((s, i) => (
              <span key={i}>
                {s.name} · {s.nights} {s.nights === 1 ? "night" : "nights"}
              </span>
            ))}
          </div>
          <label>
            Map day
            <select
              value={mapDay}
              onChange={(e) => setMapDay(Number(e.target.value))}
            >
              {Array.from({ length: duration }, (_, i) => (
                <option key={i} value={i + 1}>
                  Day {i + 1} · {dayList(trip)[i]}
                </option>
              ))}
            </select>
          </label>
          <Suspense fallback={<p>Opening map…</p>}>
            <GeographicMap
              trip={trip}
              day={mapDay}
              compact
              overview
              select={select}
            />
          </Suspense>
          {selected && (
            <div className="guest-map-selection">
              {showEntries([selected])}
              <button onClick={() => select(undefined)}>Close</button>
            </div>
          )}
        </section>
        </div>
        {(() => {
          const photos = stage === "past"
            ? recapHighlights(trip).map(({ entry }) => entry).filter((entry) => entryPhoto(entry))
            : trip.items.filter((entry) => entry.day > 0 && entryPhoto(entry)).slice(0, 8);
          return photos.length ? (
            <section className="overview-highlights">
              <h2>{stage === "past" ? "Trip highlights" : "Places to see"}</h2>
              <div className="overview-photos">
                {photos.filter((entry) => entryPhoto(entry)).map((entry) => (
                  <a key={entry.id} className="overview-photo" href={"#guest-day-" + entry.day} onClick={() => {
                    const day = document.getElementById("guest-day-" + entry.day) as HTMLDetailsElement | null;
                    if (day) day.open = true;
                  }}>
                    <PlacePhoto photo={entryPhoto(entry)} title={entry.title} />
                    <span><b>{entry.title}</b><small>Day {entry.day}</small></span>
                  </a>
                ))}
              </div>
            </section>
          ) : null;
        })()}
        {trip.items.some((i) => i.day === 0) && (
          <section id="guest-ideas">
            <h2>Saved ideas</h2>
            {showEntries(ordered(trip, 0))}
          </section>
        )}
        {editing && (
          <Sheet
            title={editing.item ? "Edit activity" : "Add activity"}
            close={() => {
              if (!saving) setEditing(undefined);
            }}
          >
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
              <button className="primary" disabled={saving}>
                {saving ? "Saving…" : "Save activity"}
              </button>
              {editing.item && (
                <button
                  type="button"
                  className="outline"
                  disabled={saving}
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
