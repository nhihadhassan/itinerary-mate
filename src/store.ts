import { openDB } from "idb";
import { cleanDate, isDate, type Trip } from "./domain";
import { rebase } from "./merge";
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
// A date an older version let through must not stop the app from opening.
export const repair = (s: State): State => ({
  ...s,
  trips: s.trips.map((t) =>
    t.date === "" || isDate(t.date) ? t : { ...t, date: cleanDate(t.date) },
  ),
});
export const read = async (key: string): Promise<State> =>
  repair((await (await db).get("data", key)) ?? empty);
// Applies only what changed between base and next, so another tab's work stays.
export async function commit(key: string, base: State, next: State) {
  const tx = (await db).transaction("data", "readwrite");
  const disk = repair((await tx.store.get(key)) ?? empty);
  const merged = rebase(base, next, disk);
  await tx.store.put(merged, key);
  await tx.done;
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
