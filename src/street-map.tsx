import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Minus, Plus, RotateCcw, Layers } from "lucide-react";
import type { Point } from "./guides";
import type { Route } from "./domain";
import { cityPoint } from "./map-locations";
import land from "./land.json";

export type Pin = {
  id: string;
  title: string;
  point: Point;
  address: string;
  day?: number;
  number?: number;
  done?: boolean;
  city?: boolean;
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
  focusZoom = 14,
  choose,
}: {
  pins: Pin[];
  active: string;
  focusRequest?: number;
  sequence?: Point[];
  focusZoom?: number;
  choose: (pin: Pin) => void;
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
    if (locations.length)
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
      layer = illustratedLayer(darkRef.current);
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
          layer.getMaplibreMap().setStyle(atlasMapStyle(dark));
      })
      .catch(() => {});
    return () => {
      disposed = true;
    };
  }, [dark]);

  const sequenceKey = JSON.stringify(sequence);
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready || sequence.length < 2) return;
    const pane = map.getPane("routePane") || map.createPane("routePane");
    pane.style.zIndex = "500";
    const points = sequence.map(latLng);
    const layer = L.layerGroup([
      L.polyline(points, {
        pane: "routePane",
        color: dark ? "#111d32" : "#fffcf0",
        weight: 8,
        opacity: 0.94,
        interactive: false,
      }),
      L.polyline(points, {
        pane: "routePane",
        color: dark ? "#787dff" : "#202bff",
        weight: 4,
        dashArray: "5 7",
        lineCap: "round",
        lineJoin: "round",
        opacity: 1,
        interactive: false,
        className: "atlas-sequence-line",
      }),
    ]).addTo(map);
    return () => {
      layer.remove();
    };
  }, [sequenceKey, ready, dark]);

  useEffect(() => {
    const map = mapRef.current;
    const chosen = pinsRef.current.find((p) => p.id === active);
    if (!map || !ready || !chosen) return;
    map.setView(latLng(chosen.point), Math.max(map.getZoom(), focusZoom), {
      animate: false,
    });
  }, [active, pinKey, ready, focusRequest, focusZoom]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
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
    for (const group of groups) {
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
            (cluster ? " cluster" : ""),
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
      if (
        !cluster &&
        (selected || (sequence.length > 1 && map.getZoom() >= 8))
      ) {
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
  }, [pins, active, ready, view, sequenceKey]);

  return (
    <>
      <div
        className="geo-canvas"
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
        {sequence.length > 1 && (
          <small className="geo-sequence-key">
            <span /> Stop sequence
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
    const point = cityPoint(stop.name, route.country);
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
  return (
    <>
      <StreetMap
        pins={pins}
        sequence={pins.map((p) => p.point)}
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
