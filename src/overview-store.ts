import { useEffect, useRef, useState } from "react";
import { useAtlas } from "./context";
import { db, download } from "./store";
import {
  emptyDetails,
  mergeDetails,
  validateDetails,
  type TravelDetails,
} from "./overview-model";
type Record = {
  data: TravelDetails;
  base: TravelDetails;
  revision: number;
  conflict?: TravelDetails;
  conflictSource?: "remote" | "local";
};
function stored(raw: unknown): Record {
  if (validateDetails(raw))
    return { data: raw, base: emptyDetails(), revision: 0 };
  if (raw === undefined)
    return { data: emptyDetails(), base: emptyDetails(), revision: 0 };
  const value = raw as Record | undefined;
  if (
    value &&
    validateDetails(value.data) &&
    validateDetails(value.base) &&
    Number.isSafeInteger(value.revision) &&
    value.revision >= 0 &&
    (value.conflict === undefined || validateDetails(value.conflict))
  )
    return value;
  throw Error("Personal details need recovery");
}
import { same as equal } from "./merge";
let pendingPersonalWrites = 0;
export function useTravelDetails(id: string) {
  const { account, personalCall: accountCall, toast } = useAtlas();
  const personalCall = id === "sample" ? undefined : accountCall;
  const key = "overview:" + account + ":" + id;
  const [record, set] = useState<{ key: string; value: Record }>();
  const [status, report] = useState("On this device");
  const [failed, setFailed] = useState<string>();
  const [readAttempt, reload] = useState(0);
  const active = useRef(key);
  active.current = key;
  const call = useRef(personalCall);
  call.current = personalCall;
  const running = useRef(false);
  const requested = useRef(false);
  const timer = useRef<number | undefined>(undefined);
  const refresh = useRef<() => void>(() => {});
  const broadcast = useRef<BroadcastChannel | undefined>(undefined);
  async function mutate(change: (old: Record) => Record) {
    pendingPersonalWrites++;
    document.documentElement.dataset.personalSaving = "true";
    try {
      const tx = (await db).transaction("data", "readwrite");
      const old = stored(await tx.store.get(key));
      const value = change(old);
      await tx.store.put(value, key);
      await tx.done;
      if (active.current === key) set({ key, value });
      broadcast.current?.postMessage(key);
      return value;
    } finally {
      pendingPersonalWrites--;
      if (!pendingPersonalWrites)
        delete document.documentElement.dataset.personalSaving;
    }
  }
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (!pendingPersonalWrites) return;
      event.preventDefault();
      event.returnValue = true;
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);
  useEffect(() => {
    let alive = true;
    setFailed(undefined);
    db.then((b) => b.get("data", key))
      .then((raw) => {
        if (alive) {
          set({ key, value: stored(raw) });
          refresh.current();
        }
      })
      .catch(() => {
        if (alive) {
          setFailed(key);
          toast("Travel details could not be opened");
        }
      });
    const channel =
      typeof BroadcastChannel !== "undefined"
        ? new BroadcastChannel("atlas-personal-overview")
        : undefined;
    broadcast.current = channel;
    if (channel)
      channel.onmessage = (event) => {
        if (event.data !== key) return;
        void db
          .then((b) => b.get("data", key))
          .then((raw) => {
            if (alive) set({ key, value: stored(raw) });
          })
          .catch(() => {
            if (alive) setFailed(key);
          });
      };
    return () => {
      alive = false;
      channel?.close();
      broadcast.current = undefined;
      if (timer.current !== undefined) window.clearTimeout(timer.current);
    };
  }, [key, readAttempt]);
  async function sync() {
    if (!call.current || !navigator.onLine || active.current !== key) return;
    if (running.current) {
      requested.current = true;
      return;
    }
    requested.current = false;
    const rpc = call.current;
    running.current = true;
    try {
      report("Syncing personal details…");
      const run = async () => {
        if (active.current !== key) return;
        const reply = await rpc("overview_read", { tripId: id });
        if (active.current !== key) return;
        const remote = reply.details === null ? emptyDetails() : reply.details;
        if (!validateDetails(remote) || !Number.isInteger(reply.revision))
          throw Error("Invalid sync response");
        const merged = await mutate((old) => {
          if (old.conflict) return old;
          const result = mergeDetails(old.base, old.data, remote);
          return result.conflict
            ? {
                ...old,
                conflict: remote,
                conflictSource: "remote",
                revision: reply.revision,
              }
            : { data: result.data, base: remote, revision: reply.revision };
        });
        if (merged.conflict) {
          report("Personal details need review");
          return;
        }
        if (!equal(merged.data, merged.base)) {
          if (active.current !== key) return;
          const ack = await rpc("overview_save", {
            tripId: id,
            base: merged.revision,
            details: merged.data,
          });
          if (active.current !== key) return;
          if (!ack.accepted) {
            report("Personal details pending · retry");
            window.setTimeout(() => refresh.current(), 1000);
            return;
          }
          const confirmed = await mutate((old) => ({
            ...old,
            base: merged.data,
            revision: ack.revision,
          }));
          if (!equal(confirmed.data, confirmed.base))
            window.setTimeout(() => refresh.current(), 1000);
        }
        report("Personal details synced");
      };
      if (navigator.locks) await navigator.locks.request(key, run);
      else await run();
    } catch {
      if (active.current === key)
        report("Personal details saved here · sync unavailable");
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
    timer.current = window.setTimeout(() => void sync(), 500);
  };
  useEffect(() => {
    if (!personalCall) return;
    const wake = () => {
      if (document.visibilityState === "visible") refresh.current();
    };
    window.addEventListener("online", wake);
    window.addEventListener("focus", wake);
    document.addEventListener("visibilitychange", wake);
    wake();
    return () => {
      window.removeEventListener("online", wake);
      window.removeEventListener("focus", wake);
      document.removeEventListener("visibilitychange", wake);
    };
  }, [key, Boolean(personalCall)]);
  async function save(change: Partial<TravelDetails>) {
    try {
      const before = record?.key === key ? record.value : undefined;
      if (!before) return false;
      const proposed = { ...before.data, ...change };
      if (!validateDetails(proposed)) throw Error("Invalid travel details");
      set({ key, value: { ...before, data: proposed } });
      report("Saving personal details…");
      const saved = await mutate((old) => {
        const result = mergeDetails(before.data, proposed, old.data);
        if (result.conflict && old.conflict)
          throw Error("Resolve the existing conflict first");
        if (result.conflict)
          return {
            ...old,
            data: proposed,
            conflict: old.data,
            conflictSource: "local",
          };
        return { ...old, data: result.data };
      });
      if (saved.conflict) report("Personal details need review");
      else report(personalCall ? "Personal details pending" : "On this device");
      refresh.current();
      return true;
    } catch {
      try {
        const raw = await db.then((b) => b.get("data", key));
        if (active.current === key) set({ key, value: stored(raw) });
      } catch {
        if (active.current === key) setFailed(key);
      }
      toast("Travel details could not be saved. Check the fields and retry.");
      return false;
    }
  }
  async function resolve(keepLocal: boolean) {
    await mutate((old) =>
      old.conflict
        ? {
            data: keepLocal ? old.data : old.conflict,
            base: old.conflictSource === "remote" ? old.conflict : old.base,
            revision: old.revision,
          }
        : old,
    );
    refresh.current();
  }
  const value = record?.key === key ? record.value : undefined;
  return {
    details: failed === key ? undefined : value?.data,
    failed: failed === key,
    retryRead: () => reload((n) => n + 1),
    exportRecovery: async () => {
      const raw = await db.then((b) => b.get("data", key));
      download("atlas-personal-recovery", raw);
    },
    conflict: value?.conflict,
    status,
    save,
    resolve,
    retry: () => refresh.current(),
  };
}
