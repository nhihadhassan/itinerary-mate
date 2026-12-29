import { openDB } from "idb";
import { type Trip } from "./domain";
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
export const read = async (key: string): Promise<State> =>
  (await (await db).get("data", key)) ?? empty;
export const write = async (key: string, s: State) =>
  (await db).put("data", s, key);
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
