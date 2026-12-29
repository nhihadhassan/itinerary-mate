import { uid, type Trip } from "./domain.ts";
import { parseImport } from "./transfer.ts";
import type { State } from "./store.ts";
export type Library = { trips: Trip[]; saved: string[] };
export function library({ trips, saved }: Library): Library {
  const checked = parseImport(JSON.stringify({ version: 1, trips, saved }));
  return { trips: checked.trips, saved: checked.saved };
}
function stable(x: unknown): string {
  return JSON.stringify(x, (_, v) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(
          Object.keys(v)
            .sort()
            .map((k) => [k, v[k]]),
        )
      : v,
  );
}
export const same = (a: unknown, b: unknown) => stable(a) === stable(b);
type Row = { id: string };
// Field by field: keep theirs unless this side changed it.
function fields<T extends object>(base: any, mine: any, theirs: any): T {
  const out: any = {};
  for (const k of new Set([...Object.keys(mine), ...Object.keys(theirs)]))
    out[k] = same(mine[k], base[k]) ? theirs[k] : mine[k];
  return out;
}
// Merges by ID. A removal only wins over a row the other side left alone.
function rows<T extends Row>(
  base: T[],
  mine: T[],
  theirs: T[],
  both: (b: T | undefined, m: T, t: T) => T,
): T[] {
  const index = (list: T[]) => new Map(list.map((v) => [v.id, v]));
  const b = index(base),
    m = index(mine),
    t = index(theirs);
  const shared = (list: T[], other: Map<string, T>) =>
    list.filter((v) => other.has(v.id)).map((v) => v.id);
  const moved = !same(shared(base, m), shared(mine, b));
  const [first, second] = moved ? [mine, theirs] : [theirs, mine];
  const order = first.map((v) => v.id);
  second.forEach((v, i) => {
    if (!order.includes(v.id))
      order.splice(i ? order.indexOf(second[i - 1].id) + 1 : 0, 0, v.id);
  });
  return order.flatMap((id) => {
    const before = b.get(id),
      x = m.get(id),
      y = t.get(id);
    if (x && y)
      return same(x, before)
        ? [y]
        : same(y, before) || same(x, y)
          ? [x]
          : [both(before, x, y)];
    const only = (x ?? y)!;
    return before && same(only, before) ? [] : [only];
  });
}
export function mergeTrip(
  base: Trip | undefined,
  mine: Trip,
  theirs: Trip,
): Trip {
  return {
    ...fields<Trip>(base ?? {}, mine, theirs),
    items: rows(base?.items ?? [], mine.items, theirs.items, (b, m, t) =>
      fields(b ?? {}, m, t),
    ),
  };
}
// Replays one tab's change (base to mine) on top of what is now on disk.
export function rebase(base: State, mine: State, theirs: State): State {
  const saved = [...new Set([...theirs.saved, ...mine.saved])].filter(
    (id) =>
      !base.saved.includes(id) ||
      (mine.saved.includes(id) && theirs.saved.includes(id)),
  );
  return {
    ...fields<State>(base, mine, theirs),
    saved,
    trips: rows(base.trips, mine.trips, theirs.trips, mergeTrip),
  };
}
export function reconcile(base: Library, local: Library, remote: Library) {
  const saved = [...new Set([...local.saved, ...remote.saved])].filter(
    (id) =>
      !base.saved.includes(id) ||
      (local.saved.includes(id) && remote.saved.includes(id)),
  );
  const trips: Trip[] = [];
  let conflicts = 0;
  for (const t of local.trips) {
    const before = base.trips.find((v) => v.id === t.id),
      other = remote.trips.find((v) => v.id === t.id);
    if (!other || same(before, other) || same(t, other)) trips.push(t);
    else if (same(t, before)) trips.push(other);
    else {
      conflicts++;
      trips.push(
        {
          ...t,
          id: uid(),
          deleted: undefined,
          sync: undefined,
          title: t.title + " (offline copy)",
        },
        other,
      );
    }
  }
  for (const t of remote.trips)
    if (!local.trips.some((v) => v.id === t.id)) trips.push(t);
  return { snapshot: { saved, trips }, conflicts };
}
