import { lazy, Suspense, useState } from "react";
import type { Route } from "./domain";
import { TrainFront, MapPin } from "lucide-react";
const RouteStreetMap = lazy(() =>
  import("./street-map").then((module) => ({ default: module.RouteStreetMap })),
);
export function RouteMap({
  r,
  selected,
  select,
  walk = false,
}: {
  r: Route;
  selected: number;
  select: (i: number) => void;
  walk?: boolean;
}) {
  const [geographic, setGeographic] = useState(true);
  if (geographic && !walk)
    return (
      <section className="geographic-map route-geographic">
        <Suspense fallback={<p>Loading map…</p>}>
          <RouteStreetMap route={r} selected={selected} select={select} />
        </Suspense>
        <button className="outline" onClick={() => setGeographic(false)}>
          Route diagram
        </button>
      </section>
    );
  const japan =
    (r.id === "japan-rail" || ("source" in r && r.source === "japan-rail")) &&
    r.stops.length === 5;
  const points = walk
    ? [
        [19, 66],
        [75, 31],
      ]
    : japan
      ? [
          [85, 35],
          [75, 42],
          [45, 51],
          [36, 55],
          [12, 60],
        ]
      : r.stops.map((s, i) => [
          r.stops.length === 1 ? 50 : 12 + (i * 76) / (r.stops.length - 1),
          50 + Math.sin(i * 2) * 18,
        ]);
  const path = walk
    ? "M19 66L26 62 25 48 33 47 32 38 49 38 53 28 66 30 75 31"
    : "M" + points.map((p) => p.join(" ")).join(" L");
  return (
    <div
      className={
        "map " + (walk ? "walk illustrated" : japan ? "illustrated" : "")
      }
    >
      <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none">
        <path d={path} stroke="white" fill="none" strokeWidth="2.2" />
        <path
          className="trace"
          pathLength="100"
          d={path}
          stroke="#182bff"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="1.1"
          fill="none"
          strokeDasharray={walk ? "0.2 3" : "100"}
        />
      </svg>
      {points.map(([x, y], i) => (
        <button
          key={i}
          style={{ left: x + "%", top: y + "%" }}
          className={"pin " + (i === selected ? "here" : "")}
          onClick={() => select(i)}
          aria-label={walk ? (i ? "Station" : "Start") : r.stops[i].name}
        >
          {walk ? i ? <TrainFront /> : "•" : i + 1}
        </button>
      ))}
      {!walk && (
        <button
          type="button"
          className="route-map-toggle outline"
          onClick={() => setGeographic(true)}
        >
          <MapPin /> Illustrated map
        </button>
      )}
      <small>
        {walk ? "Illustrative walk" : "Route diagram"}
        {selected >= 0 && !walk ? " · " + r.stops[selected]?.name : ""}
      </small>
    </div>
  );
}
