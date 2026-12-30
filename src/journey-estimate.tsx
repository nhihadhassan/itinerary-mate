import { useId, useState } from "react";
import type { Trip } from "./domain";
import { estimateFrom, type Estimate } from "./planning";

export function JourneyEstimateForm({
  trip,
  from: initialFrom,
  to: initialTo = "",
  save,
  close,
}: {
  trip: Trip;
  from: string;
  to?: string;
  save: (trip: Trip, label: string) => void;
  close: () => void;
}) {
  const [from, setFrom] = useState(initialFrom);
  const [to, setTo] = useState(initialTo);
  const selected = estimateFrom(trip)(from, to);
  const list = useId();
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const fields = new FormData(event.currentTarget);
        const origin = from.trim(),
          destination = to.trim();
        if (!origin || !destination) return;
        const estimate: Estimate = {
          minutes: Number(fields.get("minutes")),
          bufferMinutes: Number(fields.get("buffer") || 0) || undefined,
          mode: fields.get("mode") as Estimate["mode"],
          source: "User estimate",
        };
        save(
          {
            ...trip,
            journeyEstimates: [
              ...(trip.journeyEstimates || []).filter(
                (e) => e.from !== origin || e.to !== destination,
              ),
              { from: origin, to: destination, estimate },
            ],
          },
          "Journey estimate saved",
        );
        close();
      }}
    >
      <datalist id={list}>
        {[
          ...new Set([
            ...trip.stops.map((s) => s.origin || s.name),
            ...trip.items.map((i) => i.title),
            ...Object.values(trip.dayOrigins || {}),
          ]),
        ].map((name) => (
          <option key={name} value={name} />
        ))}
      </datalist>
      <label>
        From
        <input
          list={list}
          required
          value={from}
          onChange={(e) => setFrom(e.target.value)}
        />
      </label>
      <label>
        To
        <input
          list={list}
          required
          value={to}
          onChange={(e) => setTo(e.target.value)}
        />
      </label>
      <div key={from + "→" + to}>
        <label>
          Travel minutes
          <input
            name="minutes"
            type="number"
            min={0}
            max={1440}
            required
            defaultValue={selected?.minutes}
          />
        </label>
        <label>
          Extra travel buffer (minutes)
          <input
            name="buffer"
            type="number"
            min={0}
            max={1440}
            defaultValue={selected?.bufferMinutes || 0}
          />
        </label>
        <label>
          Mode
          <select name="mode" defaultValue={selected?.mode || "drive"}>
            <option>walk</option>
            <option>drive</option>
            <option>boat</option>
          </select>
        </label>
      </div>
      <p className="muted">
        This directional estimate is entered by you. Check traffic and transfer
        conditions.
      </p>
      <button className="primary">Save estimate</button>
      {selected && (
        <button
          type="button"
          className="outline"
          onClick={() => {
            save(
              {
                ...trip,
                journeyEstimates: trip.journeyEstimates?.filter(
                  (e) => e.from !== from || e.to !== to,
                ),
              },
              "Journey estimate removed",
            );
            close();
          }}
        >
          Remove estimate
        </button>
      )}
    </form>
  );
}
