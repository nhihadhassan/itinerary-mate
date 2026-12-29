import { uid, type Trip } from "./domain.ts";
import { parseImport } from "./transfer.ts";
type Stored = Library & { archive?: string };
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
export function rebase<T extends Stored>(base: T, next: T, disk: T): T {
  const byId = (s: Stored) => new globalThis.Map(s.trips.map((t) => [t.id, t]));
  const before = byId(base),
    after = byId(next),
    there = byId(disk);
  const changed = (t: Trip) => !same(before.get(t.id), t);
  const trips = next.trips.filter((t) => !there.has(t.id) && changed(t));
  const conflicts: Trip[] = [];
  for (const t of disk.trips) {
    const original = before.get(t.id),
      mine = after.get(t.id);
    if (!mine && original) continue;
    if (!mine || !changed(mine) || same(mine, t)) {
      trips.push(t);
      continue;
    }
    const keys = new Set([
      ...Object.keys(original ?? {}),
      ...Object.keys(mine),
      ...Object.keys(t),
    ]);
    const merged = { ...t };
    let conflict = false;
    for (const key of keys as Set<keyof Trip>) {
      if (same(mine[key], original?.[key])) continue;
      if (!same(t[key], original?.[key]) && !same(mine[key], t[key]))
        conflict = true;
      Object.assign(merged, { [key]: mine[key] });
    }
    if (conflict) {
      // Retain both versions. The edited trip keeps its ID for local tickets.
      trips.push(mine);
      conflicts.push({
        ...t,
        id: uid(),
        sync: undefined,
        title: t.title + " (other tab copy)",
      });
    } else trips.push(merged);
  }
  trips.push(...conflicts);
  const saved = [
    ...new Set([
      ...disk.saved.filter(
        (id) => !base.saved.includes(id) || next.saved.includes(id),
      ),
      ...next.saved.filter((id) => !base.saved.includes(id)),
    ]),
  ];
  const archive = next.archive !== base.archive ? next.archive : disk.archive;
  const out: T = { ...disk, trips, saved, archive };
  if (!archive) delete out.archive;
  return out;
}
