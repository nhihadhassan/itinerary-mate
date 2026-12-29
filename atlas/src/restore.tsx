import { useAtlas } from "./context";
import { useState } from "react";
import { parseImport } from "./transfer";
export function Import() {
  const { data, update, toast } = useAtlas(),
    [result, set] = useState<ReturnType<typeof parseImport>>();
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
            set(undefined);
            try {
              if (file.size > 12000000) throw Error();
              set(parseImport(await file.text()));
            } catch {
              toast("Invalid or unsupported backup");
            }
          }}
        />
      </label>
      {result && (
        <>
          <p>
            {result.trips.length} plans ·{" "}
            {result.trips.reduce((n, t) => n + t.items.length, 0)} entries.
            Existing plans will be kept.
          </p>
          <button
            className="primary"
            onClick={() => {
              if (
                result.archive &&
                data.archive &&
                result.archive !== data.archive
              ) {
                toast(
                  "Different archive already present. Export before reconciling.",
                );
                return;
              }
              const added = result.trips.filter(
                (t) => !data.trips.some((v) => v.id === t.id),
              );
              update({
                trips: [...data.trips, ...added],
                saved: [...new Set([...data.saved, ...result.saved])],
                archive: result.archive || data.archive,
              });
              set(undefined);
              toast(added.length + " plans added");
            }}
          >
            Import missing trips
          </button>
        </>
      )}
    </>
  );
}
