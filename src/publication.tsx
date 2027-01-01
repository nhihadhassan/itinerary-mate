import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useAuth, useClerk, useUser } from "@clerk/react";
import {
  ArrowRight,
  Globe,
  Lock,
  Users,
  Share2,
  Copy,
  History,
} from "lucide-react";
import { Art } from "./art";
import { Sheet, useAtlas } from "./context";
import { same } from "./merge";
import { withOwnerTraveller } from "./traveller-model";
import {
  dateLabel,
  uid,
  type Entry,
  type Trip,
} from "./domain";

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

export async function request<T>(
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
  const { cloudBase, syncNow, cloudBusy, status, account, update } = useAtlas();
  const acknowledged = cloudBase?.trips.find((item) => item.id === trip.id);
  const currentCopy = Boolean(acknowledged && same(acknowledged, trip));

  const { getToken, isSignedIn, userId } = useAuth();
  const { user } = useUser();
  const { openSignIn } = useClerk();
  const [open, show] = useState(false);
  const [ownerName, setOwnerName] = useState("");
  const ownerTraveller = userId ? trip.travellers?.find((person) => person.subject === userId) : undefined;
  const canNameOwner = Boolean(userId && account === userId && (ownerTraveller || (trip.travellers?.length ?? 0) < 50));
  useEffect(() => {
    if (open) setOwnerName(ownerTraveller?.name ?? user?.firstName ?? user?.fullName ?? "");
  }, [open, trip.id, ownerTraveller?.name, user?.firstName, user?.fullName]);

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
              <div className="overview-note publication-freshness">
                <span role="status">{currentCopy ? "Your trip is synced." : "Your latest changes have not reached the shared itinerary yet."}</span>
                {!currentCopy && (
                  <button
                    className="blue"
                    disabled={cloudBusy || status !== "On this device" || !syncNow}
                    onClick={async () => {
                      const synced = await syncNow?.();
                      if (synced) void change("settings");
                    }}
                  >
                    {cloudBusy ? "Syncing…" : "Sync now"}
                  </button>
                )}
              </div>
              {!settings && (
                <p>
                  {busy
                    ? "Checking visibility…"
                    : "Connect and sync your trip to check its visibility."}
                </p>
              )}
              {settings && (
                <>
                  {canNameOwner && settings.visibility !== "private" && (
                    <form className="publication-owner-name" onSubmit={(event) => {
                      event.preventDefault();
                      const name = ownerName.trim();
                      if (!userId || !canNameOwner || !name || name.length > 100) return;
                      const id = uid();
                      update((latest) => ({
                        trips: latest.trips.map((item) => item.id === trip.id ? {
                          ...item,
                          travellers: withOwnerTraveller(item.travellers ?? [], userId, name, id),
                        } : item),
                      }));
                      say("Your name is saved. Sync to update the shared itinerary.");
                    }}>
                      <label>My name in the shared group
                        <input value={ownerName} maxLength={100} required onChange={(event) => setOwnerName(event.target.value)} placeholder="Name friends will see" />
                      </label>
                      <small>Your friends will see this name alongside the other travellers.</small>
                      <button className="primary" type="submit" disabled={!ownerName.trim() || ownerName.trim() === ownerTraveller?.name || status !== "On this device" || cloudBusy || busy}>
                        {ownerTraveller ? "Update shared name" : "Include me in the shared group"}
                      </button>
                    </form>
                  )}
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
                    planning area. Downloaded offline copies cannot be recalled.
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
