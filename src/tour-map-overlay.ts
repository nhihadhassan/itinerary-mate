import L from "leaflet";
import type { Point } from "./guides";
import {
  curveTour,
  smoothTour,
  type TourPanel,
  type TourPlace,
} from "./tour-map-model";
import { tourDashes, tourIconHtml, tourModeLabels } from "./tour-map-icons";

type Box = [number, number, number, number];
const toLatLng = ([longitude, latitude]: Point): L.LatLngTuple => [
  latitude,
  longitude,
];
const intersects = (a: Box, b: Box) =>
  a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
const boxOf = (p: Point, r: number): Box => [
  p[0] - r,
  p[1] - r,
  p[0] + r,
  p[1] + r,
];
const distance = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);
function segmentDistance(p: Point, a: Point, b: Point) {
  const dx = b[0] - a[0],
    dy = b[1] - a[1];
  const t = Math.max(
    0,
    Math.min(
      1,
      ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1),
    ),
  );
  return distance(p, [a[0] + t * dx, a[1] + t * dy]);
}
function routeClearance(p: Point, paths: Point[][]) {
  let clearance = Infinity;
  for (const path of paths)
    for (let i = 1; i < path.length; i++) {
      clearance = Math.min(clearance, segmentDistance(p, path[i - 1], path[i]));
      if (clearance <= 17) return clearance;
    }
  return clearance;
}

// Draw the travel diagram above the existing Leaflet/MapLibre terrain. Labels,
// arrows and icons use viewport coordinates so they can avoid each other at
// every zoom and viewport size.
export function addTourOverlay(
  map: L.Map,
  panel: TourPanel,
  dark: boolean,
  active: string,
  choose: (id: string) => void,
) {
  const routePane =
    map.getPane("tourRoutePane") || map.createPane("tourRoutePane");
  routePane.style.zIndex = "500";
  const pinsPane =
    map.getPane("tourPinsPane") || map.createPane("tourPinsPane");
  pinsPane.style.zIndex = "650";
  const iconsPane =
    map.getPane("tourIconsPane") || map.createPane("tourIconsPane");
  iconsPane.style.zIndex = "620";
  const layer = L.layerGroup().addTo(map);
  const size = map.getSize(),
    width = size.x,
    height = size.y;
  // Keep the approved layout proportional, with legible text at narrow widths.
  const scale = Math.max(
    0.55,
    Math.min(1, width / panel.width, height / panel.height),
  );
  const blue = dark ? "#a2a8ff" : "#202bff",
    halo = dark ? "#152536" : "#fffdf4";
  const project = (p: Point): Point => {
    const q = map.latLngToContainerPoint(toLatLng(p));
    return [q.x, q.y];
  };
  const unproject = (p: Point) => map.containerPointToLatLng(L.point(...p));
  const places = new Map(panel.places.map((p) => [p.id, p]));
  const projected = new Map(panel.places.map((p) => [p.id, project(p.point)]));
  const paths = panel.legs.flatMap((leg) => {
    const a = places.get(leg.from),
      b = places.get(leg.to);
    if (!a || !b) return [];
    const start = project(a.point),
      finish = project(b.point);
    const points = leg.via?.length
      ? smoothTour([start, ...leg.via.map(project), finish])
      : curveTour(
          start,
          finish,
          leg.bow ?? (leg.mode === "flight" ? 0.32 : 0.18),
        );
    return [{ leg, points }];
  });
  const allPaths = paths.map((p) => p.points);
  const controls: Box[] = [
    [width - 53, 0, width, 185],
    [0, height - 24, width, height],
  ];
  const reserved: Box[] = [...controls];
  const placeBoxes = [...projected.values()].map((p) => boxOf(p, 9));
  const labelBoxes: Box[] = [];
  const labels = panel.places.map((place) => {
    const p = projected.get(place.id)!;
    const font = Math.max(
      place.major ? 16 : 12,
      (place.major ? 23 : 16) * scale,
    );
    const captionFont = Math.max(10, 13 * scale);
    const labelWidth = Math.min(
      width - 12,
      Math.max(
        place.name.length * font * 0.55,
        (place.caption?.length || 0) * captionFont * 0.54,
      ) + 8,
    );
    const labelHeight = font + 5 + (place.caption ? captionFont + 4 : 0);
    const preferred = place.label
      ? ([
          place.label[0] * scale,
          place.label[1] * scale,
          place.label[2],
        ] as const)
      : ([11, -font - 3, "start"] as const);
    const candidates = [
      preferred,
      [12, -font - 8, "start"],
      [-12, -font - 8, "end"],
      [12, 12, "start"],
      [-12, 12, "end"],
      [0, -labelHeight - 16, "middle"],
      [0, 14, "middle"],
      [27, -labelHeight - 14, "start"],
      [-27, -labelHeight - 14, "end"],
      [30, 25, "start"],
      [-30, 25, "end"],
    ] as const;
    const ranked = candidates
      .map(([dx, dy, align], i) => {
        const x =
          p[0] +
          dx -
          (align === "end"
            ? labelWidth
            : align === "middle"
              ? labelWidth / 2
              : 0);
        const left = Math.max(4, Math.min(width - labelWidth - 4, x)),
          top = Math.max(4, Math.min(height - labelHeight - 29, p[1] + dy));
        const box: Box = [left, top, left + labelWidth, top + labelHeight];
        const collisions = [...controls, ...labelBoxes, ...placeBoxes].filter(
          (b) => intersects(box, b),
        ).length;
        const pathCollision = allPaths.some((path) =>
          path.some(
            (q) =>
              q[0] > box[0] + 2 &&
              q[0] < box[2] - 2 &&
              q[1] > box[1] + 2 &&
              q[1] < box[3] - 2,
          ),
        );
        return {
          box,
          align,
          font,
          captionFont,
          score:
            collisions * 100 +
            Number(pathCollision) * 12 +
            i +
            Math.abs(left - x) / 20,
        };
      })
      .sort((a, b) => a.score - b.score);
    const label = ranked[0];
    labelBoxes.push(label.box);
    return { place, p, ...label };
  });
  reserved.push(...labelBoxes, ...placeBoxes);

  for (const { leg, points } of paths) {
    const latlngs = points.map(unproject);
    L.polyline(latlngs, {
      pane: "tourRoutePane",
      color: halo,
      weight: 7,
      opacity: 0.97,
      interactive: false,
      lineCap: "round",
      lineJoin: "round",
    }).addTo(layer);
    L.polyline(latlngs, {
      pane: "tourRoutePane",
      color: blue,
      weight: 4,
      dashArray: tourDashes[leg.mode],
      interactive: false,
      lineCap: "round",
      lineJoin: "round",
      className: "atlas-tour-leg atlas-tour-" + leg.mode,
    }).addTo(layer);
    if (leg.mode === "rail")
      L.polyline(latlngs, {
        pane: "tourRoutePane",
        color: halo,
        weight: 1.7,
        dashArray: "1 8",
        interactive: false,
        lineCap: "round",
      }).addTo(layer);
    const length = points
      .slice(1)
      .reduce((sum, p, i) => sum + distance(p, points[i]), 0);
    if (length > 52)
      for (const [fraction, direction] of [
        [0.7, 1],
        ...(leg.returnTrip ? [[0.3, -1]] : []),
      ]) {
        const i = Math.max(
          1,
          Math.min(
            points.length - 2,
            Math.round((points.length - 1) * fraction),
          ),
        );
        const p = points[i],
          q = points[i + direction],
          angle = (Math.atan2(q[1] - p[1], q[0] - p[0]) * 180) / Math.PI;
        const span = document.createElement("span");
        span.style.transform = "rotate(" + angle + "deg)";
        span.textContent = "›";
        L.marker(unproject(p), {
          pane: "tourIconsPane",
          interactive: false,
          keyboard: false,
          icon: L.divIcon({
            className: "atlas-tour-arrow",
            iconSize: [16, 16],
            html: span,
          }),
        }).addTo(layer);
      }
    if (leg.badge === false || (length < 28 && !leg.badge)) continue;
    const mid = points[Math.floor(points.length / 2)];
    const preferred = leg.badge || [0, -25];
    const candidates: Point[] = [
      [mid[0] + preferred[0] * scale, mid[1] + preferred[1] * scale],
    ];
    for (const f of [0.5, 0.35, 0.65, 0.22, 0.78]) {
      const i = Math.max(
          1,
          Math.min(points.length - 2, Math.round(points.length * f)),
        ),
        p = points[i];
      const a = points[i - 1],
        b = points[i + 1],
        len = distance(a, b) || 1;
      const normal: Point = [-(b[1] - a[1]) / len, (b[0] - a[0]) / len];
      for (const offset of [
        24, -24, 34, -34, 46, -46, 60, -60, 74, -74, 90, -90,
      ])
        candidates.push([p[0] + normal[0] * offset, p[1] + normal[1] * offset]);
    }
    const badge = candidates.find((p) => {
      const box = boxOf(p, 15);
      return (
        box[0] > 2 &&
        box[1] > 2 &&
        box[2] < width - 2 &&
        box[3] < height - 25 &&
        !reserved.some((b) => intersects(b, box)) &&
        routeClearance(p, allPaths) > 17
      );
    });
    if (!badge) continue;
    reserved.push(boxOf(badge, 16));
    const html = document.createElement("span");
    html.setAttribute("title", tourModeLabels[leg.mode]);
    html.innerHTML = tourIconHtml[leg.mode];
    L.marker(unproject(badge), {
      pane: "tourIconsPane",
      title: tourModeLabels[leg.mode],
      interactive: false,
      keyboard: false,
      icon: L.divIcon({
        className: "atlas-tour-mode-icon",
        iconSize: [30, 30],
        html,
      }),
    }).addTo(layer);
  }

  for (const { place, p, box, align, font, captionFont } of labels) {
    const node = document.createElement("span");
    node.className =
      "atlas-tour-dot" +
      (place.major ? " major" : "") +
      (place.approximate ? " approximate" : "") +
      (place.id === active ? " chosen" : "");
    const marker = L.marker(toLatLng(place.point), {
      pane: "tourPinsPane",
      title: place.name,
      alt: place.name,
      icon: L.divIcon({
        className: "atlas-tour-point",
        iconSize: [22, 22],
        html: node,
      }),
    }).addTo(layer);
    marker
      .getElement()
      ?.setAttribute("aria-label", "Map destination: " + place.name);
    marker.on("click", () => choose(place.id));
    const caption = document.createElement("span");
    caption.className = "atlas-tour-label-text";
    caption.style.textAlign =
      align === "start" ? "left" : align === "end" ? "right" : "center";
    const title = document.createElement("strong");
    title.textContent = place.name;
    title.style.fontSize = font + "px";
    caption.append(title);
    if (place.caption) {
      const sub = document.createElement("small");
      sub.textContent = place.caption;
      sub.style.fontSize = captionFont + "px";
      caption.append(sub);
    }
    L.marker(unproject([box[0], box[1]]), {
      pane: "tourPinsPane",
      keyboard: false,
      interactive: false,
      icon: L.divIcon({
        className: "atlas-tour-label",
        iconAnchor: [0, 0],
        iconSize: [box[2] - box[0], box[3] - box[1]],
        html: caption,
      }),
    }).addTo(layer);
  }
  return layer;
}
