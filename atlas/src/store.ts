import { openDB } from "idb";
import { validDate, type Trip } from "./domain";
import { rebase, same } from "./merge";
export type State = {
  trips: Trip[];
  saved: string[];
  recent: string[];
  archive?: string;
};
export const empty: State = { trips: [], saved: [], recent: [] };
export const db = openDB("atlas-local", 1, {
  upgrade(d) {
    d.createObjectStore("data");
    d.createObjectStore("files");
  },
});
// Tells other tabs on this device to reload.
export const channel =
  typeof BroadcastChannel === "undefined"
    ? undefined
    : new BroadcastChannel("atlas");
// A date saved by an older version must not stop the app from opening.
const repair = (s: State): State => ({
  ...s,
  trips: s.trips.map((t) => (validDate(t.date) ? t : { ...t, date: "" })),
});
export const read = async (): Promise<State> =>
  repair((await (await db).get("data", "local")) ?? empty);
// Another tab may have written since `base`, so merge instead of overwriting.
export async function commit(base: State, next: State) {
  const tx = (await db).transaction("data", "readwrite");
  const disk: State = (await tx.store.get("local")) ?? empty;
  const merged = same(disk, base) ? next : rebase(base, next, disk);
  await tx.store.put(merged, "local");
  await tx.done;
  channel?.postMessage("changed");
  return merged;
}
export function download(name: string, value: unknown) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(value)], { type: "application/json" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = name + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
