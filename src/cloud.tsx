import { useEffect, useRef, useState } from "react";
import { Cloud, CloudOff, RefreshCw } from "lucide-react";
import { db, empty, repair, type State } from "./store";
import { exchange, type Session, type SyncStore } from "./exchange";
import { same } from "./merge";
import { Sharing } from "./sharing";
const endpoint =
  "https://zgafubhzhxikuknihmnu.supabase.co/functions/v1/atlas-sync";
import { useAuth, useClerk } from "@clerk/react";
// One sync at a time across every open tab.
const exclusive = <T,>(task: () => Promise<T>): Promise<T> =>
  navigator.locks
    ? (navigator.locks.request("atlas-sync", task) as Promise<T>)
    : task();
const deviceStore: SyncStore = {
  session: async () => (await db).get("data", "session"),
  async merge(change) {
    const tx = (await db).transaction("data", "readwrite");
    const disk = repair((await tx.store.get("local")) ?? empty);
    const { local, session, result } = change(disk);
    await tx.store.put({ ...disk, ...local }, "local");
    await tx.store.put(session, "session");
    await tx.done;
    return result;
  },
  keep: async (session) => (await db).put("data", session, "session"),
};
async function rpc(key: string, cmd: string, args: object = {}) {
  const response = await fetch(endpoint, {
    method: "POST",
    cache: "no-store",
    credentials: "omit",
    headers: {
      Authorization: "Bearer " + key,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ cmd, args: {...args, planningVersion: 6} }),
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
  const auth = useAuth();
  const localPreview = ["localhost","127.0.0.1"].includes(location.hostname);
  const { getToken, isLoaded } = auth;
  const userId = localPreview ? undefined : auth.userId;
  const [offlineReady, offline] = useState(false);
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    let active = true;
    const check = async () => {
      try {
        const available =
          !!navigator.serviceWorker.controller &&
          !!(await caches.match("/index.html"));
        if (active) offline(available);
      } catch {
        if (active) offline(false);
      }
    };
    void check();
    navigator.serviceWorker.addEventListener("controllerchange", check);
    void navigator.serviceWorker.ready.then(check);
    return () => {
      active = false;
      navigator.serviceWorker.removeEventListener("controllerchange", check);
    };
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
    db.then((d) => d.get("data", "session"))
      .then((s) => {
        setSession(s);
        setReady(true);
      })
      .catch(() => say("Storage unavailable"));
  }, []);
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
      const done = await exclusive(() =>
        exchange(userId, deviceStore, call, (conflicts) => {
          reload();
          if (conflicts)
            toast("Both versions saved. Compare the offline copy in My trips.");
        }),
      );
      setSession(done.session);
      if (!done.accepted) {
        if (retries.current++ < 2)
          window.setTimeout(() => void run.current(), 1200);
        throw Error("Cloud changed. Retry if needed.");
      }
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
    const remoteRefresh = window.setInterval(refresh, 60000);
    window.addEventListener("online", refresh);
    window.addEventListener("offline", offline);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearTimeout(timer);
      clearInterval(remoteRefresh);
      window.removeEventListener("online", refresh);
      window.removeEventListener("offline", offline);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [session, data, status, ready, userId]);
  return {
    session,
    offlineReady,
    label:
      session && !userId
        ? isLoaded
          ? "Signed out · Saved here"
          : "Offline · Saved here"
        : label,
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
      {["localhost","127.0.0.1"].includes(location.hostname) ? <p>Local preview · cloud sync is disabled.</p> : !isLoaded ? (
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
