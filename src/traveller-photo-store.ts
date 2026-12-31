import { useEffect, useRef, useState } from "react";
import { useAtlas } from "./context";
import { db } from "./store";
import {
  putPhoto,
  readPhotos,
  reconcilePhotos,
  validPhoto,
  validRemotePhoto,
  type PhotoRecord,
  type RemotePhoto,
} from "./traveller-photo-model";

export function useTravellerPhotos(tripId: string) {
  const { account, personalCall } = useAtlas();
  const key = "traveller-photos:" + account + ":" + tripId;
  const enabled = Boolean(personalCall && tripId !== "sample");
  const [state, setState] = useState<{ key: string; records: PhotoRecord[] }>();
  const [status, setStatus] = useState("Loading photos…");
  const [failed, setFailed] = useState(false);
  const [readAttempt, setReadAttempt] = useState(0);
  const active = useRef(key);
  active.current = key;
  const call = useRef(personalCall);
  call.current = personalCall;
  const running = useRef(false);
  const requested = useRef(false);
  const refresh = useRef<() => void>(() => {});
  const channel = useRef<BroadcastChannel | undefined>(undefined);
  const timer = useRef<number | undefined>(undefined);

  async function change(transform: (records: PhotoRecord[]) => PhotoRecord[]) {
    const tx = (await db).transaction("data", "readwrite");
    const records = transform(readPhotos(await tx.store.get(key)));
    await tx.store.put(records, key);
    await tx.done;
    if (active.current === key) setState({ key, records });
    channel.current?.postMessage(key);
    return records;
  }

  async function sync() {
    const rpc = call.current;
    if (!enabled || !rpc || !navigator.onLine || active.current !== key) return;
    if (running.current) {
      requested.current = true;
      return;
    }
    running.current = true;
    requested.current = false;
    setStatus("Syncing profile photos…");
    try {
      const task = async () => {
        if (active.current !== key) return;
        const reply = await rpc("photo_read", { tripId });
        if (active.current !== key) return;
        if (
          !Array.isArray(reply.rows) ||
          !reply.rows.every(validRemotePhoto) ||
          new Set(reply.rows.map((row: RemotePhoto) => row.id)).size !==
            reply.rows.length
        )
          throw Error("Invalid photo response");
        const records = await change((local) =>
          reconcilePhotos(local, reply.rows),
        );
        for (const record of records) {
          if (!record.pending || record.conflict || active.current !== key)
            continue;
          const response = await rpc("photo_save", {
            tripId,
            personId: record.id,
            base: record.revision,
            photo: record.photo,
          });
          if (active.current !== key) return;
          const remote: RemotePhoto = {
            id: record.id,
            photo: response.photo,
            revision: response.revision,
          };
          if (
            typeof response.accepted !== "boolean" ||
            !validRemotePhoto(remote)
          )
            throw Error("Invalid photo response");
          await change((local) => {
            const newest = local.find((entry) => entry.id === record.id);
            if (!newest) return local;
            if (response.accepted || newest.photo === remote.photo) {
              // An upload made during the request is kept pending on the new revision.
              return putPhoto(
                local,
                newest.photo === remote.photo
                  ? remote
                  : {
                      ...newest,
                      revision: remote.revision,
                      pending: true,
                      conflict: undefined,
                    },
              );
            }
            return putPhoto(local, {
              ...newest,
              pending: true,
              conflict: remote,
            });
          });
        }
        const latest = readPhotos(
          await db.then((database) => database.get("data", key)),
        );
        if (active.current !== key) return;
        if (latest.some((p) => p.conflict))
          setStatus("Profile photos need review");
        else if (latest.some((p) => p.pending)) {
          setStatus("Profile photos pending");
          requested.current = true;
        } else setStatus("Profile photos synced");
      };
      if (navigator.locks) await navigator.locks.request(key, task);
      else await task();
    } catch {
      if (active.current === key)
        setStatus("Photos saved here · sync unavailable");
    } finally {
      running.current = false;
      if (requested.current) {
        requested.current = false;
        refresh.current();
      }
    }
  }
  refresh.current = () => {
    if (timer.current !== undefined) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void sync(), 350);
  };

  useEffect(() => {
    let alive = true;
    setFailed(false);
    setStatus("Loading photos…");
    const load = async () => {
      try {
        const records = readPhotos(
          await db.then((database) => database.get("data", key)),
        );
        if (alive) {
          setState({ key, records });
          setFailed(false);
          setStatus(
            records.some((p) => p.conflict)
              ? "Profile photos need review"
              : "Photos saved on this device",
          );
        }
      } catch {
        if (alive) setFailed(true);
      }
    };
    void load().then(() => {
      if (alive) refresh.current();
    });
    const broadcast =
      typeof BroadcastChannel === "undefined"
        ? undefined
        : new BroadcastChannel("atlas-traveller-photos");
    channel.current = broadcast;
    if (broadcast)
      broadcast.onmessage = (event) => {
        if (event.data === key) void load();
      };
    const wake = () => {
      if (document.visibilityState === "visible") refresh.current();
    };
    window.addEventListener("online", wake);
    window.addEventListener("focus", wake);
    document.addEventListener("visibilitychange", wake);
    return () => {
      alive = false;
      broadcast?.close();
      channel.current = undefined;
      window.removeEventListener("online", wake);
      window.removeEventListener("focus", wake);
      document.removeEventListener("visibilitychange", wake);
      if (timer.current !== undefined) window.clearTimeout(timer.current);
    };
  }, [key, enabled, readAttempt]);

  async function save(id: string, photo: string | null) {
    if (
      active.current !== key ||
      !validPhoto(photo) ||
      failed ||
      state?.key !== key
    )
      return false;
    try {
      await change((records) => {
        const old = records.find((entry) => entry.id === id);
        if (!old && records.length >= 128) throw Error("Photo limit");
        return putPhoto(records, {
          id,
          photo,
          revision: old?.conflict?.revision ?? old?.revision ?? 0,
          pending: true,
        });
      });
      if (active.current === key)
        setStatus(
          enabled ? "Profile photos pending" : "Photos saved on this device",
        );
      refresh.current();
      return true;
    } catch {
      return false;
    }
  }

  async function resolve(id: string, useLocal: boolean) {
    const entry =
      state?.key === key ? state.records.find((p) => p.id === id) : undefined;
    if (!entry?.conflict) return false;
    try {
      await change((records) => {
        const current = records.find((p) => p.id === id);
        if (!current?.conflict) return records;
        return putPhoto(
          records,
          useLocal
            ? {
                id,
                photo: current.photo,
                revision: current.conflict.revision,
                pending: true,
              }
            : current.conflict,
        );
      });
      refresh.current();
      return true;
    } catch {
      return false;
    }
  }

  return {
    records: state?.key === key && !failed ? state.records : [],
    ready: state?.key === key && !failed,
    failed,
    retryRead: () => setReadAttempt((n) => n + 1),
    status,
    save,
    resolve,
    retry: () => refresh.current(),
  };
}
