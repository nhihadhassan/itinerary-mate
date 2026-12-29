import { useAtlas } from "./context";
import { useState } from "react";
import { parseImport, reconciliation, type Check } from "./transfer";
type Last = { ids: string[]; saved: string[]; archive?: string };
// Kept outside the component so Undo is still there after Profile closes.
let last: Last | undefined;
export function Import() {
  const { data, update, toast } = useAtlas(),
    [result, set] = useState<ReturnType<typeof parseImport>>();
  const [checks, check] = useState<Check[]>([]);
  const [undo, set_] = useState(last);
  const remember = (v?: Last) => set_((last = v));
  const [error, fail] = useState("");
  return (
    <>
      <label className="outline date">
        Import plans
        <input
          type="file"
          accept=".json"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            e.target.value = "";
            set(undefined);
            check([]);
            fail("");
            try {
              if (file.size > 12000000) throw Error();
              const raw = await file.text();
              set(parseImport(raw));
              check(reconciliation(raw));
            } catch {
              fail("Invalid or unsupported backup");
            }
          }}
        />
      </label>
      {error && <p role="alert">{error}</p>}
      {undo && (
        <button
          onClick={() => {
            update({
              trips: data.trips.map((t) =>
                undo.ids.includes(t.id) ? { ...t, deleted: Date.now() } : t,
              ),
              saved: data.saved.filter((s) => !undo.saved.includes(s)),
              archive: undo.archive,
            });
            remember(undefined);
            toast("Imported trips moved to Recently deleted");
          }}
        >
          Undo import
        </button>
      )}
      {result && (
        <>
          <p>
            {result.trips.length} {result.trips.length === 1 ? "plan" : "plans"}{" "}
            · {result.trips.reduce((n, t) => n + t.items.length, 0)} entries.
            Existing plans will be kept.{" "}
            {
              result.trips.filter((t) => data.trips.some((v) => v.id === t.id))
                .length
            }{" "}
            matching IDs will be skipped.
            {result.trips.map((t) => (
              <small key={t.id} style={{ display: "block" }}>
                {t.title} · {t.items.length} entries
              </small>
            ))}
            If sync is on, imported plans will sync. Original archives stay
            here.
          </p>
          {checks.length > 0 && (
            <section aria-label="Totals to check">
              <h3>Totals to check</h3>
              <p>Compare these with the old app before importing.</p>
              {checks.map((c) => (
                <p key={c.title}>
                  <b>{c.title}</b>
                  {[...c.lines, ...c.warnings].map((line) => (
                    <small key={line} style={{ display: "block" }}>
                      {line}
                    </small>
                  ))}
                </p>
              ))}
            </section>
          )}
          <button
            className="primary"
            onClick={() => {
              if (
                result.archive &&
                data.archive &&
                result.archive !== data.archive
              ) {
                fail(
                  "Different archive already present. Export before reconciling.",
                );
                return;
              }
              const added = result.trips.filter(
                (t) => !data.trips.some((v) => v.id === t.id),
              );
              remember({
                ids: added.map((t) => t.id),
                saved: result.saved.filter((id) => !data.saved.includes(id)),
                archive: data.archive,
              });
              update({
                trips: [...data.trips, ...added],
                saved: [...new Set([...data.saved, ...result.saved])],
                archive: result.archive || data.archive,
              });
              set(undefined);
              toast(
                added.length +
                  (added.length === 1 ? " plan" : " plans") +
                  " added",
              );
            }}
          >
            Import missing trips
          </button>
        </>
      )}
    </>
  );
}
