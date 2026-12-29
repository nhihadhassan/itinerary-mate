import { uid, type Trip } from "./domain.ts";
import { parseImport } from "./transfer.ts";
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
