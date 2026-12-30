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
export const db = openDB("atlas-local", 2, {
  upgrade(d, oldVersion) {
    if(oldVersion===0){d.createObjectStore("data");d.createObjectStore("files");}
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
export function downloadRaw(name: string, raw: string) {
  const url = URL.createObjectURL(
    new Blob([raw], { type: "application/json" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = name + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function download(name: string, value: unknown) {
  downloadRaw(name, JSON.stringify(value));
}

// Safari may abort IndexedDB writes of File objects from its file picker.
// Keep ticket bytes and metadata independently, and continue reading older Blob values.
type TicketRecord = { bytes: ArrayBuffer; name: string; type: string };
export function ticketFile(value: unknown): Blob | undefined {
  if (value instanceof Blob) return value;
  const record = value as TicketRecord | undefined;
  if (
    record?.bytes instanceof ArrayBuffer &&
    typeof record.name === "string" &&
    ["image/jpeg", "image/png", "application/pdf"].includes(record.type)
  )
    return new File([record.bytes], record.name, { type: record.type });
}
export async function saveTicket(key: string, file: File) {
  const record: TicketRecord = {
    bytes: await file.arrayBuffer(),
    name: file.name,
    type: file.type,
  };
  const b = await db;
  const tx = b.transaction("files", "readwrite");
  try {
    const [all, old] = await Promise.all([
      tx.store.getAll(),
      tx.store.get(key),
    ]);
    const size =
      all.reduce((n, v) => n + (ticketFile(v)?.size ?? 0), 0) -
      (ticketFile(old)?.size ?? 0) +
      record.bytes.byteLength;
    if (size > 25000000) {
      await tx.done;
      return false;
    }
    await tx.store.put(record, key);
    await tx.done;
    return true;
  } catch (error) {
    await tx.done.catch(() => {});
    throw error;
  }
}
