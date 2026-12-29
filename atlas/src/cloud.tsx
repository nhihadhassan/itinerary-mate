import { useEffect, useRef, useState } from "react";
import { Cloud, CloudOff, RefreshCw } from "lucide-react";
import { channel, db, empty, type State } from "./store";
import { library, same, reconcile, type Library } from "./merge";
import { Sharing } from "./sharing";
const endpoint =
  "https://zgafubhzhxikuknihmnu.supabase.co/functions/v1/atlas-sync";
import { useAuth, useClerk } from "@clerk/react";
type Session = {
  subject: string;
  base: Library;
  revision: number;
  // Sent but not yet acknowledged, in case the reply never arrives.
  pending?: Library;
};
// One sync at a time across every open tab.
const exclusive = <T,>(task: () => Promise<T>): Promise<T> =>
  navigator.locks
    ? (navigator.locks.request("atlas-sync", task) as Promise<T>)
    : task();
async function rpc(key: string, cmd: string, args: object = {}) {
  const response = await fetch(endpoint, {
    method: "POST",
    cache: "no-store",
    credentials: "omit",
    headers: {
      Authorization: "Bearer " + key,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ cmd, args }),
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok)
    throw Error(
      response.status === 401
        ? "Sign in again to sync."
        : response.status === 403
          ? "This account is not approved for sync."
          : response.status === 429
            ? "Sync limit reached. Changes stay here."
            : response.status === 400 || response.status === 413
              ? "Check plan size or invitation."
              : "Sync unavailable. Retry when online.",
    );
  return response.json();
}
export function useSync(
  data: State | undefined,
  status: string,
  reload: () => void,
  toast: (s: string) => void,
) {
  const { userId, getToken, isLoaded } = useAuth();
  const [offlineReady, offline] = useState(false);
  useEffect(() => {
    if ("serviceWorker" in navigator)
      navigator.serviceWorker.ready
        .then(() => offline(true))
        .catch(() => offline(false));
  }, []);
  const active = useRef(userId);
  active.current = userId;
  async function call(cmd: string, args: object = {}) {
    const key = await getToken();
    if (!key || active.current !== userId)
      throw Error("Sign in again to sync.");
    return rpc(key, cmd, args);
  }
  const [session, setSession] = useState<Session>(),
    [label, say] = useState("On this device"),
    [busy, setBusy] = useState(false),
    [ready, setReady] = useState(false);
  const retries = useRef(0);
  const running = useRef(false),
    latest = useRef(data),
    saveState = useRef(status);
  latest.current = data;
  saveState.current = status;
  useEffect(() => {
    const load = () =>
      db
        .then((d) => d.get("data", "session"))
        .then((s) => {
          setSession(s);
          setReady(true);
        })
        .catch(() => say("Storage unavailable"));
    void load();
    channel?.addEventListener("message", load);
    return () => channel?.removeEventListener("message", load);
  }, []);
  // Each step is stored before the next network call, so an edit or a lost
  // reply at any point never looks like a second, competing change.
  async function exchange(user: string) {
    const d = await db;
    const stored: Session | undefined = await d.get("data", "session");
    if (stored && stored.subject !== user) throw Error("Sign in again.");
    const remote = await call(stored ? "read" : "connect", {
      base: stored?.revision ?? -1,
    });
    if (remote.subject !== user || active.current !== user)
      throw Error("Sign in again.");
    let base = stored?.base || empty;
    const cloud = library(remote.snapshot ?? base);
    if (stored?.pending && remote.snapshot && same(cloud, stored.pending))
      base = stored.pending;
    const tx = d.transaction("data", "readwrite");
    const disk: State = (await tx.store.get("local")) ?? empty;
    const { snapshot, conflicts } = reconcile(base, library(disk), cloud);
    const push = !same(snapshot, cloud);
    let next: Session = {
      subject: user,
      revision: remote.revision,
      base: cloud,
      ...(push ? { pending: snapshot } : {}),
    };
    await tx.store.put({ ...disk, ...snapshot }, "local");
    await tx.store.put(next, "session");
    await tx.done;
    setSession(next);
    reload();
    channel?.postMessage("changed");
    if (conflicts)
      toast("Both versions saved. Compare the offline copy in My trips.");
    if (!push) return;
    const ack = await call("save", { snapshot, base: remote.revision });
    if (!ack.accepted) {
      if (retries.current++ < 2)
        window.setTimeout(() => void run.current(), 1200);
      throw Error("Cloud changed. Retry if needed.");
    }
    next = { subject: user, revision: ack.revision, base: snapshot };
    await d.put("data", next, "session");
    setSession(next);
    channel?.postMessage("changed");
  }
  async function sync() {
    if (
      !userId ||
      (session && session.subject !== userId) ||
      !ready ||
      running.current ||
      !latest.current ||
      saveState.current !== "On this device"
    )
      return;
    running.current = true;
    setBusy(true);
    say("Syncing…");
    try {
      await exclusive(() => exchange(userId));
      retries.current = 0;
      say("Synced");
      return true;
    } catch (error) {
      say(
        navigator.onLine
          ? error instanceof Error
            ? error.message
            : "Sync failed"
          : "Offline · Saved here",
      );
      return false;
    } finally {
      running.current = false;
      setBusy(false);
    }
  }
  const run = useRef(sync);
  run.current = sync;
  useEffect(() => {
    if (
      !ready ||
      !session ||
      userId !== session.subject ||
      !data ||
      status !== "On this device"
    )
      return;
    const dirty = !same(session.base, { trips: data.trips, saved: data.saved });
    if (dirty)
      say(navigator.onLine ? "Changes pending" : "Offline · Saved here");
    const refresh = () => {
      if (document.visibilityState === "visible" && navigator.onLine)
        void run.current();
    };
    const offline = () => say("Offline · Saved here");
    if (!navigator.onLine) offline();
    const timer =
      dirty || label === "On this device"
        ? setTimeout(refresh, 750)
        : undefined;
    window.addEventListener("online", refresh);
    window.addEventListener("offline", offline);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("online", refresh);
      window.removeEventListener("offline", offline);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [session, data, status, ready, userId]);
  return {
    session,
    offlineReady,
    label: session && !userId ? "Signed out · Saved here" : label,
    busy,
    ready,
    sync,
    userId,
    isLoaded,
    call,
  };
}
export function CloudPanel({
  cloud,
  close,
}: {
  cloud: ReturnType<typeof useSync>;
  close: () => void;
}) {
  const { session, label, busy, ready, sync, userId, isLoaded, call } = cloud;
  const { openSignIn, signOut } = useClerk();
  return (
    <div className="syncPanel">
      <h3>{session && userId ? <Cloud /> : <CloudOff />} Cloud sync</h3>
      <p role="status">{label}</p>
      <small>
        {cloud.offlineReady ? "App ready offline" : "Offline app unavailable"} ·
        Ticket files stay here
      </small>
      {!isLoaded ? (
        <small>Sign-in needs a connection. You can still edit offline.</small>
      ) : !userId ? (
        <button
          className="primary"
          onClick={() => {
            sessionStorage.setItem("atlasSigningIn", "1");
            close();
            openSignIn();
          }}
        >
          Sign in to Atlas
        </button>
      ) : (
        <>
          {session && session.subject !== userId ? (
            <p>
              These offline plans belong to another account. Use a separate
              browser profile.
            </p>
          ) : session ? (
            <>
              <button
                className="primary"
                disabled={busy}
                onClick={() => void sync()}
              >
                <RefreshCw size={16} /> Sync now
              </button>
              <Sharing subject={session.subject} call={call} />
            </>
          ) : (
            <>
              <small>
                Use a trusted device. Merge all trips, including deleted plans,
                addresses, notes and bookmarks. Offline copies stay after
                sign-out. Tickets and raw backups stay local.
              </small>
              <small>Your Atlas ID · {userId}</small>
              <button
                className="primary"
                disabled={!ready || busy}
                onClick={() => void sync()}
              >
                Enable sync on this device
              </button>
            </>
          )}
          <button disabled={busy} onClick={() => void signOut()}>
            Sign out
          </button>
        </>
      )}
    </div>
  );
}
