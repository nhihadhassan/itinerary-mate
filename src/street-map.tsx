import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Minus, Plus, RotateCcw } from "lucide-react";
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
    },
  );
}

export function StreetMap({
  pins,
  active,
  focusRequest = 0,
  choose,
}: {
  pins: Pin[];
  active: string;
  focusRequest?: number;
  choose: (pin: Pin) => void;
}) {
  const canvas = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const [street, setStreet] = useState(() => navigator.onLine);
  const [tileFailure, setTileFailure] = useState(false);
  const [ready, setReady] = useState(false);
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
    setReady(true);
    return () => {
      observer.disconnect();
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
    if (!ready || !mapRef.current || !street) return;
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
  }, [street, ready]);

  useEffect(() => {
    const map = mapRef.current;
    const chosen = pinsRef.current.find((p) => p.id === active);
    if (!map || !ready || !chosen) return;
    map.setView(latLng(chosen.point), Math.max(map.getZoom(), 14), {
      animate: false,
    });
  }, [active, pinKey, ready, focusRequest]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const layer = L.layerGroup().addTo(map);
    const groups: { pins: Pin[]; position: L.Point }[] = [];
    for (const pin of pins) {
      const position = map.latLngToContainerPoint(latLng(pin.point));
      const group = groups.find((g) => g.position.distanceTo(position) < 38);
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
            ? String(group.pins.length)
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
  }, [pins, active, ready, view]);

  return (
    <>
      <div className="geo-canvas">
        <div
          ref={canvas}
          className="leaflet-canvas"
          role="region"
          aria-label="Interactive trip map"
        />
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
        <small className="geo-credit">
          Approximate locations · Natural Earth{street ? " · " : ""}
          {street ? (
            <a
              href="https://www.openstreetmap.org/copyright"
              target="_blank"
              rel="noreferrer"
            >
              © OpenStreetMap contributors
            </a>
          ) : null}
        </small>
      </div>
      <div className="geo-map-options">
        <button className="outline" onClick={() => setStreet((v) => !v)}>
          {street ? "Offline overview" : "Show street map"}
        </button>
        {street && tileFailure && (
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
          },
        ]
      : [];
  });
  return (
    <>
      <StreetMap
        pins={pins}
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
