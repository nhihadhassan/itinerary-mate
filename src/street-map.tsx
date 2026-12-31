import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Minus, Plus, RotateCcw, Layers } from "lucide-react";
import type { Point } from "./guides";
import type { Route } from "./domain";
import { routeStopPoint, isJapanRailRoute } from "./map-locations";
import {
  travelModeLabels,
  travelModes,
  type LocationPrecision,
} from "./map-paths";
import { distanceMeters, illustrativeConnection } from "./route-math";
import {
  inferMode,
  routeLegs,
  routeKey,
  useNetworkRoutes,
  type RouteLeg,
  type TravelMode,
} from "./network-routes";
import land from "./land.json";
import { addTourOverlay } from "./tour-map-overlay";
import type { TourPanel } from "./tour-map-model";

export type Pin = {
  id: string;
  title: string;
  point: Point;
  address: string;
  day?: number;
  number?: number;
  done?: boolean;
  city?: boolean;
  accuracy?: LocationPrecision;
  matchLabel?: string;
  precision?: "address" | "street" | "area";
};

const latLng = ([lon, lat]: Point): L.LatLngExpression => [lat, lon];
const tileUrl = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";

function outline(polygons: number[][][][]) {
  return L.polygon(
    polygons.map((p) =>
      p.map((r) => r.map(([lon, lat]) => [lat, lon] as L.LatLngTuple)),
    ),
    {
      color: "#a9a691",
      weight: 0.8,
      fillColor: "#e9e5d1",
      fillOpacity: 1,
      interactive: false,
      className: "atlas-offline-land",
    },
  );
}

export function StreetMap({
  pins,
  active,
  focusRequest = 0,
  sequence = [],
  legs = [],
  missingLegs = [],
  routeScope = "map",
  focusZoom = 14,
  choose,
  tourPanel,
}: {
  pins: Pin[];
  active: string;
  focusRequest?: number;
  sequence?: Point[];
  legs?: RouteLeg[];
  missingLegs?: { from: string; to: string; missing: string[] }[];
  routeScope?: string;
  focusZoom?: number;
  choose: (pin: Pin) => void;
  tourPanel?: TourPanel;
}) {
  const canvas = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const [mode, setMode] = useState<"illustrated" | "street" | "offline">(() =>
    navigator.onLine ? "illustrated" : "offline",
  );
  const [dark, setDark] = useState(
    () => document.documentElement.dataset.theme === "dark",
  );
  const [layersOpen, showLayers] = useState(false);
  const [vectorReady, setVectorReady] = useState(false);
  const [fallback, setFallback] = useState(false);
  const vectorRef = useRef<L.MaplibreGL | null>(null);
  const darkRef = useRef(dark);
  darkRef.current = dark;
  useEffect(() => {
    const update = () =>
      setDark(document.documentElement.dataset.theme === "dark");
    const observer = new MutationObserver(update);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
    return () => observer.disconnect();
  }, []);
  const [tileFailure, setTileFailure] = useState(false);
  const [ready, setReady] = useState(false);
  const [nearViewport, setNearViewport] = useState(false);
  const [view, setView] = useState(0);
  const pinsRef = useRef(pins);
  pinsRef.current = pins;
  const chooseRef = useRef(choose);
  chooseRef.current = choose;
  const pinKey = JSON.stringify(pins.map((p) => [p.id, p.point]));
  const fit = () => {
    const map = mapRef.current;
    if (!map) return;
    const locations = pinsRef.current.map((p) => latLng(p.point));
    if (tourPanel?.bounds) {
      const [west, south, east, north] = tourPanel.bounds;
      map.fitBounds(L.latLngBounds([south, west], [north, east]), {
        padding: [12, 12],
        maxZoom: 14,
        animate: false,
      });
    } else if (locations.length)
      map.fitBounds(L.latLngBounds(locations), {
        padding: [50, 50],
        maxZoom: 14,
        animate: false,
      });
    else map.setView([15, 0], 2, { animate: false });
  };

  useEffect(() => {
    if (!canvas.current) return;
    const map = L.map(canvas.current, {
      zoomControl: false,
      zoomSnap: tourPanel ? 0.25 : 1,
      minZoom: 1,
      maxZoom: 19,
      scrollWheelZoom: false,
      worldCopyJump: true,
      zoomAnimation: false,
      fadeAnimation: false,
      attributionControl: false,
    }).setView([15, 0], 2);
    mapRef.current = map;
    outline(land.world).addTo(map);
    // The regional outline adds detail to the world map around Rio.
    const rio = outline(land.rio);
    const updateRegion = () => {
      if (
        map.getZoom() >= 8 &&
        map.getBounds().intersects(L.latLngBounds([-24, -45], [-21, -42]))
      )
        rio.addTo(map);
      else rio.remove();
    };
    const update = () => {
      updateRegion();
      setView((v) => v + 1);
    };
    map.on("moveend zoomend", update);
    const observer = new ResizeObserver(() =>
      map.invalidateSize({ pan: false }),
    );
    observer.observe(canvas.current);
    // Start online tiles when the user can see or is about to reach the map.
    // This matters for the day map below a long itinerary on a phone.
    const visibility = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setNearViewport(true);
          visibility.disconnect();
        }
      },
      { rootMargin: "160px" },
    );
    visibility.observe(canvas.current);
    setReady(true);
    return () => {
      observer.disconnect();
      visibility.disconnect();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (ready) {
      fit();
    }
  }, [pinKey, ready]);

  useEffect(() => {
    if (!ready || !nearViewport || !mapRef.current || mode !== "street") return;
    setTileFailure(false);
    const tiles = L.tileLayer(tileUrl, {
      maxZoom: 19,
      referrerPolicy: "origin",
      keepBuffer: 0,
      updateWhenIdle: true,
      updateWhenZooming: false,
    });
    // Keep the local outline beneath loading or unavailable tiles.
    tiles.setZIndex(300);
    tiles.on("tileerror", () => setTileFailure(true));
    tiles.on("loading", () => setTileFailure(false));
    // Leaflet's default tile pane sits beneath vectors. Put the tiles above the
    // geographic outline while leaving itinerary markers on top.
    const map = mapRef.current;
    const pane = map.getPane("tilePane");
    if (pane) pane.style.zIndex = "450";
    tiles.addTo(map);
    return () => {
      tiles.remove();
    };
  }, [mode, ready, nearViewport]);

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !nearViewport || !map || mode !== "illustrated") return;
    let disposed = false;
    let layer: L.MaplibreGL | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let loaded = false;
    setVectorReady(false);
    setFallback(false);
    function useStreets() {
      if (disposed) return;
      setFallback(true);
      setMode("street");
    }
    async function mount() {
      const context = document.createElement("canvas").getContext("webgl2");
      if (!context) {
        useStreets();
        return;
      }
      context.getExtension("WEBGL_lose_context")?.loseContext();
      const { illustratedLayer } = await import("./illustrated-map");
      if (disposed || !map) return;
      const pane = map.getPane("tilePane");
      if (pane) pane.style.zIndex = "450";
      layer = illustratedLayer(darkRef.current, Boolean(tourPanel));
      layer.addTo(map);
      vectorRef.current = layer;
      const gl = layer.getMaplibreMap();
      gl.once("load", () => {
        if (disposed) return;
        loaded = true;
        setVectorReady(true);
        if (timer) clearTimeout(timer);
      });
      gl.on("error", (event) => {
        // A missing elevation tile should leave the vector roads available.
        if (!loaded && "sourceId" in event && event.sourceId === "osm")
          useStreets();
      });
      gl.getCanvas().addEventListener("webglcontextlost", useStreets, {
        once: true,
      });
      timer = setTimeout(() => {
        if (!loaded) useStreets();
      }, 16000);
    }
    mount().catch(useStreets);
    return () => {
      disposed = true;
      if (timer) clearTimeout(timer);
      vectorRef.current = null;
      if (layer && map.hasLayer(layer)) {
        try {
          layer.remove();
        } catch {}
      }
    };
  }, [mode, ready, nearViewport]);

  useEffect(() => {
    const layer = vectorRef.current;
    if (!layer) return;
    let disposed = false;
    import("./illustrated-map")
      .then(({ atlasMapStyle }) => {
        if (!disposed && vectorRef.current === layer)
          layer
            .getMaplibreMap()
            .setStyle(atlasMapStyle(dark, Boolean(tourPanel)));
      })
      .catch(() => {});
    return () => {
      disposed = true;
    };
  }, [dark]);

  const [routeModes, setRouteModes] = useState<Record<string, TravelMode>>(
    () => {
      try {
        return JSON.parse(localStorage.getItem("atlas-route-modes") || "{}");
      } catch {
        return {};
      }
    },
  );
  const [routeEnabled, setRouteEnabled] = useState(() => {
    try {
      return localStorage.getItem("atlas-network-routes") !== "off";
    } catch {
      return true;
    }
  });
  const [routeRetry, retryRoutes] = useState(0);
  function setLegMode(id: string, value: string) {
    setRouteModes((previous) => {
      const next = { ...previous };
      const key = routeScope + ":" + id;
      if (value === "auto") delete next[key];
      else if (travelModes.includes(value as TravelMode))
        next[key] = value as TravelMode;
      try {
        localStorage.setItem("atlas-route-modes", JSON.stringify(next));
      } catch {}
      return next;
    });
  }
  const routedLegs = legs.map((leg) => ({
    ...leg,
    mode:
      leg.savedPath?.mode || routeModes[routeScope + ":" + leg.id] || leg.mode,
  }));
  const networkResults = useNetworkRoutes(
    routedLegs,
    routeEnabled && nearViewport && mode !== "offline",
    routeRetry,
  );
  function resultFor(leg: RouteLeg) {
    return leg.savedPath
      ? { status: "ready" as const, points: leg.savedPath.points }
      : networkResults[routeKey(leg)];
  }
  const routeCount = routedLegs.filter(
    (leg) => resultFor(leg)?.status === "ready",
  ).length;
  const roadRouted = routedLegs.some(
    (leg) =>
      (leg.mode === "walk" || leg.mode === "drive") &&
      resultFor(leg)?.status === "ready",
  );
  const pendingRoutes = routedLegs.some(
    (leg) => resultFor(leg)?.status === "pending",
  );
  const pausedRoutes = routedLegs.some(
    (leg) => resultFor(leg)?.status === "paused",
  );
  const sequenceKey = JSON.stringify(sequence);
  const routeSignature = JSON.stringify(
    routedLegs.map((leg) => [leg.id, routeKey(leg), resultFor(leg)]),
  );
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready || !routedLegs.length) return;
    const pane = map.getPane("routePane") || map.createPane("routePane");
    pane.style.zIndex = "500";
    const layers: L.Layer[] = [];
    const blue = dark ? "#8d92ff" : "#202bff";
    const gray = dark ? "#8a9aa6" : "#89949b";
    function line(
      points: Point[],
      color: string,
      dashed?: string,
      routed = false,
      illustrative = false,
    ) {
      if (points.length < 2) return;
      layers.push(
        L.polyline(points.map(latLng), {
          pane: "routePane",
          color: dark ? "#111d32" : "#fffcf0",
          weight: routed ? 9 : illustrative ? 8 : 6,
          opacity: 0.95,
          interactive: false,
        }),
        L.polyline(points.map(latLng), {
          pane: "routePane",
          color,
          weight: routed ? 5 : illustrative ? 4 : 3,
          dashArray: dashed,
          lineCap: "round",
          lineJoin: "round",
          opacity: routed || illustrative ? 1 : 0.85,
          interactive: false,
          className: routed
            ? "atlas-sequence-line atlas-routed-line"
            : "atlas-sequence-line atlas-unrouted-line" +
              (illustrative ? " atlas-illustrative-line" : ""),
        }),
      );
    }
    for (const leg of routedLegs) {
      const result = resultFor(leg);
      if (result?.points?.length && result.status === "ready") {
        const points = result.points;
        line(
          points,
          blue,
          leg.mode === "walk"
            ? "1 8"
            : leg.mode === "boat"
              ? "10 4"
              : leg.mode === "cable"
                ? "3 3"
                : undefined,
          true,
        );
        if (distanceMeters(leg.from.point, points[0]) > 25)
          line([leg.from.point, points[0]], gray, "4 7");
        if (distanceMeters(leg.to.point, points.at(-1)!) > 25)
          line([points.at(-1)!, leg.to.point], gray, "4 7");
      } else {
        const points = illustrativeConnection(leg.from.point, leg.to.point);
        line(points, blue, leg.mode === "walk" ? "2 7" : "9 7", false, true);
        const start = map.latLngToLayerPoint(latLng(points[0]));
        const end = map.latLngToLayerPoint(latLng(points.at(-1)!));
        if (start.distanceTo(end) > 100) {
          const mid = Math.floor(points.length / 2);
          const before = map.latLngToLayerPoint(latLng(points[mid - 1]));
          const after = map.latLngToLayerPoint(latLng(points[mid + 1]));
          const angle =
            (Math.atan2(after.y - before.y, after.x - before.x) * 180) /
            Math.PI;
          layers.push(
            L.marker(latLng(points[mid]), {
              pane: "routePane",
              keyboard: false,
              interactive: false,
              icon: L.divIcon({
                className: "atlas-journey-direction",
                iconSize: [19, 19],
                html:
                  '<span style="transform:rotate(' +
                  angle +
                  "deg);color:" +
                  blue +
                  '">›</span>',
              }),
            }),
          );
        }
      }
    }
    const layer = L.layerGroup(layers).addTo(map);
    return () => {
      layer.remove();
    };
  }, [routeSignature, ready, dark, view]);

  useEffect(() => {
    const map = mapRef.current;
    const chosen = pinsRef.current.find((p) => p.id === active);
    if (!map || !ready || !chosen || tourPanel) return;
    map.setView(latLng(chosen.point), Math.max(map.getZoom(), focusZoom), {
      animate: false,
    });
  }, [active, pinKey, ready, focusRequest, focusZoom]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    if (tourPanel) {
      const tourLayer = addTourOverlay(map, tourPanel, dark, active, (id) => {
        const pin = pinsRef.current.find((p) => p.id === id);
        if (pin) chooseRef.current(pin);
      });
      return () => {
        tourLayer.remove();
      };
    }
    const layer = L.layerGroup().addTo(map);
    const groups: { pins: Pin[]; position: L.Point }[] = [];
    for (const pin of pins) {
      const position = map.latLngToContainerPoint(latLng(pin.point));
      const group = groups.find(
        (g) =>
          g.position.distanceTo(position) < (sequence.length > 1 ? 17 : 38),
      );
      if (group) group.pins.push(pin);
      else groups.push({ pins: [pin], position });
    }
    const labelled: L.Bounds[] = [];
    const orderedGroups = [...groups].sort(
      (a, b) =>
        Number(b.pins.some((p) => p.id === active)) -
          Number(a.pins.some((p) => p.id === active)) ||
        Number(b.pins.some((p) => p.city)) - Number(a.pins.some((p) => p.city)),
    );
    for (const group of orderedGroups) {
      const pin = group.pins.find((p) => p.id === active) || group.pins[0];
      const cluster = group.pins.length > 1;
      const selected = pin.id === active;
      const names = group.pins.map((p) => p.title).join(", ");
      const marker = L.marker(latLng(pin.point), {
        title: names,
        alt: (cluster ? "Map locations: " : "Map marker: ") + names,
        icon: L.divIcon({
          className:
            "geo-pin leaflet-pin" +
            (selected ? " selected" : "") +
            (cluster ? " cluster" : "") +
            (group.pins.some((p) => p.accuracy === "approximate" || p.city)
              ? " approximate"
              : ""),
          html: cluster
            ? String(group.pins.length) + "×"
            : pin.number !== undefined
              ? String(pin.number)
              : pin.done
                ? "✓"
                : pin.day
                  ? String(pins.indexOf(pin) + 1)
                  : "☆",
          iconSize: cluster ? [38, 38] : [32, 32],
        }),
        zIndexOffset: selected ? 1000 : 0,
      }).addTo(layer);
      marker
        .getElement()
        ?.setAttribute(
          "aria-label",
          (cluster ? "Map locations: " : "Map marker: ") + names,
        );
      marker.getElement()?.setAttribute("aria-pressed", String(selected));
      const pos = group.position;
      const width = Math.min(150, Math.max(48, pin.title.length * 7));
      const labelBounds = L.bounds(
        L.point(pos.x - width / 2 - 6, pos.y - 48),
        L.point(pos.x + width / 2 + 6, pos.y - 16),
      );
      const clear =
        !labelled.some((rect) => rect.intersects(labelBounds)) &&
        !groups.some(
          (other) =>
            other !== group &&
            labelBounds.intersects(
              L.bounds(
                other.position.subtract(L.point(20, 20)),
                other.position.add(L.point(20, 20)),
              ),
            ),
        );
      if (
        !cluster &&
        (selected || (clear && (pin.city || map.getZoom() >= 9)))
      ) {
        labelled.push(labelBounds);
        const label = document.createElement("span");
        label.textContent = pin.title;
        marker.bindTooltip(label, {
          permanent: true,
          direction: "top",
          offset: L.point(0, -17),
          className: "atlas-map-label",
          opacity: 1,
        });
      }
      marker.on("click", () => {
        chooseRef.current(pin);
        if (cluster)
          map.setView(
            latLng(pin.point),
            Math.min(19, Math.max(14, map.getZoom() + 2)),
          );
      });
    }
    return () => {
      layer.remove();
    };
  }, [pins, active, ready, view, sequenceKey, tourPanel, dark]);

  return (
    <>
      <div
        className={"geo-canvas" + (tourPanel ? " tour-canvas" : "")}
        data-map-mode={mode}
        data-map-theme={dark ? "dark" : "light"}
        data-map-zoom={mapRef.current?.getZoom() ?? 2}
        data-illustrated-ready={vectorReady && mode === "illustrated"}
      >
        <div
          ref={canvas}
          className="leaflet-canvas"
          role="region"
          aria-label="Interactive trip map"
        />
        <div className="geo-layer-control">
          <button
            type="button"
            aria-label="Map layers"
            aria-expanded={layersOpen}
            onClick={() => showLayers((v) => !v)}
          >
            <Layers />
          </button>
          {layersOpen && (
            <div className="geo-layer-menu">
              {(
                [
                  ["illustrated", "Illustrated terrain"],
                  ["street", "Street map"],
                  ["offline", "Offline overview"],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={mode === value}
                  onClick={() => {
                    setFallback(false);
                    setMode(value);
                    showLayers(false);
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="geo-zoom">
          <button
            type="button"
            aria-label="Zoom in"
            onClick={() => mapRef.current?.zoomIn()}
          >
            <Plus />
          </button>
          <button
            type="button"
            aria-label="Zoom out"
            onClick={() => mapRef.current?.zoomOut()}
          >
            <Minus />
          </button>
          <button type="button" aria-label="Fit all locations" onClick={fit}>
            <RotateCcw />
          </button>
        </div>
        {!tourPanel &&
          (!!routedLegs.length ||
            !!missingLegs.length ||
            pins.some((p) => p.accuracy === "approximate" || p.city)) && (
            <small className="geo-sequence-key">
              {routeCount > 0 && (
                <>
                  <span className="routed" /> Mapped route
                </>
              )}
              {routeCount < routedLegs.length && (
                <>
                  <span className="unrouted" /> Illustrative route
                </>
              )}
              {missingLegs.length > 0 && (
                <span className="geo-missing-key">
                  {missingLegs.length} missing connections
                </span>
              )}
              {pins.some((p) => p.accuracy === "approximate" || p.city) && (
                <>
                  <span className="approximate-key" /> Approximate pin
                </>
              )}
            </small>
          )}
        <small className="geo-credit">
          {mode === "offline" ? (
            "Natural Earth"
          ) : (
            <>
              {mode === "illustrated" && (
                <>
                  <a
                    href="https://openfreemap.org/"
                    target="_blank"
                    rel="noreferrer"
                  >
                    OpenFreeMap
                  </a>{" "}
                  ·{" "}
                  <a
                    href="https://www.openmaptiles.org/"
                    target="_blank"
                    rel="noreferrer"
                  >
                    OpenMapTiles
                  </a>{" "}
                  ·{" "}
                  <a
                    href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md"
                    target="_blank"
                    rel="noreferrer"
                  >
                    Mapzen terrain
                  </a>{" "}
                  ·{" "}
                </>
              )}
              <a
                href="https://www.openstreetmap.org/copyright"
                target="_blank"
                rel="noreferrer"
              >
                © OpenStreetMap
              </a>
            </>
          )}
          {roadRouted && (
            <>
              {" "}
              ·{" "}
              <a
                href="https://routing.openstreetmap.de/about.html"
                target="_blank"
                rel="noreferrer"
              >
                FOSSGIS/OSRM
              </a>{" "}
              ·{" "}
              <a
                href="https://www.openstreetmap.org/fixthemap"
                target="_blank"
                rel="noreferrer"
              >
                Fix map
              </a>
            </>
          )}
        </small>
      </div>
      <div className="geo-map-options">
        <button
          className="outline"
          onClick={() => {
            setFallback(false);
            setMode(mode === "offline" ? "illustrated" : "offline");
          }}
        >
          {mode === "offline" ? "Show illustrated map" : "Offline overview"}
        </button>
        {mode === "illustrated" && !vectorReady && (
          <small role="status">Loading illustrated terrain…</small>
        )}
        {fallback && (
          <small role="status">
            Illustrated terrain is unavailable. Showing the street map.
          </small>
        )}
        {mode === "street" && tileFailure && (
          <small role="status">
            Some streets are unavailable. The offline outline and pins are still
            available.
          </small>
        )}
      </div>
      {(!!routedLegs.length || !!missingLegs.length) && (
        <details className="geo-route-details">
          <summary>
            Route details · {routeCount}/
            {routedLegs.length + missingLegs.length} mapped
            {missingLegs.length > 0
              ? " · " + missingLegs.length + " missing endpoints"
              : ""}
            {pendingRoutes ? " · Calculating…" : ""}
          </summary>
          <label className="geo-auto-lookup">
            <input
              type="checkbox"
              checked={routeEnabled}
              onChange={(event) => {
                const enabled = event.target.checked;
                setRouteEnabled(enabled);
                try {
                  localStorage.setItem(
                    "atlas-network-routes",
                    enabled ? "on" : "off",
                  );
                } catch {}
              }}
            />
            Automatically calculate routes
          </label>
          <small>
            Road and walking requests use{" "}
            <a
              href="https://routing.openstreetmap.de/about.html"
              target="_blank"
              rel="noreferrer"
            >
              FOSSGIS routing
            </a>
            . Rail, ferry and cable car traces use mapped OpenStreetMap network
            geometry.{" "}
            <a
              href="https://www.openstreetmap.org/fixthemap"
              target="_blank"
              rel="noreferrer"
            >
              Fix the map
            </a>
            . Dashed illustrative routes show the general journey direction when
            geometry is unavailable. Network estimates do not confirm services,
            operators or schedules.
          </small>
          {routedLegs.map((leg, index) => {
            const result = resultFor(leg);
            const inferred = legs[index].mode;
            return (
              <div className="geo-route-leg" key={leg.id}>
                <div>
                  <strong>
                    {leg.from.title} → {leg.to.title}
                  </strong>
                  <small>
                    {leg.savedPath
                      ? "Saved path · " + leg.savedPath.source
                      : result?.status === "ready"
                        ? ["rail", "boat", "cable"].includes(leg.mode)
                          ? travelModeLabels[leg.mode] + " network estimate"
                          : "Mapped route"
                        : result?.status === "pending"
                          ? "Calculating…"
                          : result?.status === "paused"
                            ? "Lookup paused"
                            : leg.mode === "boat" || leg.mode === "cable"
                              ? "No mapped " +
                                travelModeLabels[leg.mode].toLowerCase() +
                                " route found"
                              : "No network route found"}
                  </small>
                </div>
                {!leg.savedPath && (
                  <select
                    aria-label={
                      "Travel mode from " +
                      leg.from.title +
                      " to " +
                      leg.to.title
                    }
                    value={routeModes[routeScope + ":" + leg.id] || "auto"}
                    onChange={(event) => setLegMode(leg.id, event.target.value)}
                  >
                    <option value="auto">
                      Auto ({travelModeLabels[inferred].toLowerCase()})
                    </option>
                    <option value="walk">Walk</option>
                    <option value="drive">Drive</option>
                    <option value="rail">Train</option>
                    <option value="boat">Boat / ferry</option>
                    <option value="cable">Cable car</option>
                  </select>
                )}
              </div>
            );
          })}
          {missingLegs.map((gap, i) => (
            <div className="geo-route-leg missing" key={i}>
              <div>
                <strong>
                  {gap.from} → {gap.to}
                </strong>
                <small>Missing location: {gap.missing.join(", ")}</small>
              </div>
            </div>
          ))}
          {pausedRoutes && routeEnabled && (
            <button
              type="button"
              className="outline"
              onClick={() => retryRoutes((n) => n + 1)}
            >
              Retry routes
            </button>
          )}
        </details>
      )}
    </>
  );
}

export function RouteStreetMap({
  route,
  selected,
  select,
}: {
  route: Route;
  selected: number;
  select: (index: number) => void;
}) {
  const firstSelection = useRef(selected);
  const [focused, setFocused] = useState(false);
  const pins = route.stops.flatMap((stop, i) => {
    const point = routeStopPoint(route, stop.name);
    return point
      ? [
          {
            id: String(i),
            title: stop.name,
            address: stop.name,
            point,
            city: true,
            day: i + 1,
            number: i + 1,
          },
        ]
      : [];
  });
  const stops = route.stops.map((stop, i) => ({
    id: String(i),
    title: stop.name,
    point: routeStopPoint(route, stop.name),
  }));
  return (
    <>
      <StreetMap
        pins={pins}
        sequence={pins.map((p) => p.point)}
        legs={routeLegs(stops, (from, to) =>
          inferMode(
            from,
            to,
            isJapanRailRoute(route) ? "by train" : route.title,
          ),
        )}
        routeScope={"route:" + route.id}
        active={
          focused || selected !== firstSelection.current ? String(selected) : ""
        }
        choose={(pin) => {
          setFocused(true);
          select(Number(pin.id));
        }}
      />
      {pins.length < route.stops.length && (
        <p>Some stops do not have known coordinates.</p>
      )}
    </>
  );
}
