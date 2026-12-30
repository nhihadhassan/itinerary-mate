import { useState } from "react";
import type { Trip } from "./domain";
import type { Pin } from "./street-map";
import type { TravelMode } from "./network-routes";
import {
  parsePathCoordinates,
  pathMatchesLeg,
  travelModes,
  travelModeLabels,
} from "./map-paths";

export function MapPathEditor({
  trip,
  pins,
  save,
  day,
}: {
  trip: Trip;
  pins: Pin[];
  day?: number;
  save: (trip: Trip, label?: string) => void;
}) {
  const [error, setError] = useState("");
  const [fromId, setFrom] = useState(pins[0]?.id || "");
  const [toId, setTo] = useState(pins[1]?.id || "");
  const saved = trip.mapPaths?.find(
    (p) => p.fromId === fromId && p.toId === toId,
  );
  const paths =
    trip.mapPaths?.filter(
      (p) =>
        day === undefined ||
        trip.items.some(
          (item) =>
            item.day === day && (item.id === p.fromId || item.id === p.toId),
        ),
    ) || [];
  return (
    <details className="geo-custom-paths">
      <summary>Saved custom paths</summary>
      <small>
        Paste a traced GeoJSON LineString or one latitude, longitude pair per
        line. Include the route source. Use a path you have checked against the
        actual route.
      </small>
      {pins.length < 2 ? (
        <p>Locate at least two stops to add a path.</p>
      ) : (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            setError("");
            const form = new FormData(event.currentTarget);
            try {
              const from = pins.find((p) => p.id === fromId),
                to = pins.find((p) => p.id === toId);
              if (!from || !to || from.id === to.id)
                throw Error("Choose two different located stops.");
              const mode = String(form.get("mode")) as TravelMode;
              const source = String(form.get("source")).trim();
              if (!source) throw Error("Enter the source of the geometry.");
              const path = {
                fromId,
                toId,
                mode,
                source,
                points: parsePathCoordinates(String(form.get("coordinates"))),
              };
              if (
                !pathMatchesLeg(path, {
                  id: fromId + "→" + toId,
                  from,
                  to,
                  mode,
                })
              )
                throw Error(
                  "The first and last points must be within 300 m of their respective stops.",
                );
              const existing = (trip.mapPaths || []).filter(
                (p) => p.fromId !== fromId || p.toId !== toId,
              );
              if (existing.length >= 100)
                throw Error("A trip can have up to 100 saved paths.");
              save(
                { ...trip, mapPaths: [...existing, path] },
                "Saved custom map path",
              );
            } catch (err) {
              setError(
                err instanceof Error ? err.message : "Could not save path.",
              );
            }
          }}
        >
          <label>
            From
            <select
              aria-label="Path start"
              value={fromId}
              onChange={(e) => {
                setFrom(e.target.value);
                setError("");
              }}
            >
              {pins.map((pin) => (
                <option key={pin.id} value={pin.id}>
                  {pin.title}
                </option>
              ))}
            </select>
          </label>
          <label>
            To
            <select
              aria-label="Path end"
              value={toId}
              onChange={(e) => {
                setTo(e.target.value);
                setError("");
              }}
            >
              {pins.map((pin) => (
                <option key={pin.id} value={pin.id}>
                  {pin.title}
                </option>
              ))}
            </select>
          </label>
          <div key={fromId + "→" + toId + ":" + JSON.stringify(saved)}>
            <label>
              Travel mode
              <select
                aria-label="Path travel mode"
                name="mode"
                defaultValue={saved?.mode || "walk"}
              >
                {travelModes.map((mode) => (
                  <option key={mode} value={mode}>
                    {travelModeLabels[mode]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Route source
              <input
                name="source"
                maxLength={500}
                required
                defaultValue={saved?.source || ""}
                placeholder="Map, GPX track, operator or other source"
              />
            </label>
            <label>
              Path coordinates
              <textarea
                name="coordinates"
                rows={4}
                required
                defaultValue={
                  saved?.points
                    .map(([lon, lat]) => lat + ", " + lon)
                    .join("\n") || ""
                }
                placeholder="-22.9557, -43.1669"
              />
            </label>
            <button className="primary" type="submit">
              Save custom path
            </button>
          </div>
          {error && <small role="alert">{error}</small>}
        </form>
      )}
      {paths.map((path) => {
        const from = pins.find((p) => p.id === path.fromId),
          to = pins.find((p) => p.id === path.toId);
        const matches =
          from &&
          to &&
          pathMatchesLeg(path, {
            id: path.fromId + "→" + path.toId,
            from,
            to,
            mode: path.mode,
          });
        return (
          <div className="geo-route-leg" key={path.fromId + "→" + path.toId}>
            <div>
              <strong>
                {from?.title ||
                  trip.items.find((item) => item.id === path.fromId)?.title ||
                  "Removed stop"}{" "}
                →{" "}
                {to?.title ||
                  trip.items.find((item) => item.id === path.toId)?.title ||
                  "Removed stop"}
              </strong>
              <small>
                {matches ? path.source : "Endpoints changed · review the path"}
              </small>
            </div>
            <button
              className="outline"
              type="button"
              onClick={() =>
                save(
                  {
                    ...trip,
                    mapPaths: trip.mapPaths!.filter((p) => p !== path),
                  },
                  "Removed custom map path",
                )
              }
            >
              Remove
            </button>
          </div>
        );
      })}
    </details>
  );
}
