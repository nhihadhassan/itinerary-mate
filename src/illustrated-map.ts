import L from "leaflet";
import { maplibreGL } from "@maplibre/maplibre-gl-leaflet";
import * as maplibre from "maplibre-gl";
import type {
  ExpressionSpecification,
  FilterSpecification,
  LayerSpecification,
  StyleSpecification,
} from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import "maplibre-gl/dist/maplibre-gl.css";
import mlcontour from "maplibre-contour";

maplibre.setWorkerUrl(workerUrl);

const demUrl =
  "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png";
const vectorUrl = "https://tiles.openfreemap.org/planet";

const dem = new mlcontour.DemSource({
  url: demUrl,
  encoding: "terrarium",
  maxzoom: 12,
  cacheSize: 80,
  worker: true,
  timeoutMs: 9000,
  id: "atlas-elevation",
});
dem.setupMaplibre(maplibre);

const day = {
  land: "#e9e7c8",
  town: "#f4e3bf",
  industrial: "#eadcc3",
  wood: "#91c457",
  grass: "#bddc82",
  park: "#a4d36c",
  water: "#68cbed",
  stream: "#70c4dd",
  building: "#c8bda9",
  buildingEdge: "#e2c9a6",
  road: "#fffdf5",
  roadEdge: "#d9c6a3",
  mainRoad: "#fff9e7",
  trail: "#e8e2cb",
  rail: "#9c8e7a",
  ink: "#192a26",
  muted: "#52634b",
  halo: "#faf2d7",
  border: "#9caf82",
  contour: "#688c4c",
  contourMajor: "#789a55",
  shadow: "#397846",
  highlight: "#f6f9d2",
};
const night: typeof day = {
  land: "#202c32",
  town: "#26333a",
  industrial: "#2b383e",
  wood: "#28423d",
  grass: "#30473e",
  park: "#314d43",
  water: "#162f43",
  stream: "#62b4dc",
  building: "#354349",
  buildingEdge: "#405057",
  road: "#59666a",
  roadEdge: "#26363e",
  mainRoad: "#738086",
  trail: "#617477",
  rail: "#7c8895",
  ink: "#f2f4ed",
  muted: "#b7ced0",
  halo: "#15262d",
  border: "#566b70",
  contour: "#53666a",
  contourMajor: "#708184",
  shadow: "#0a171e",
  highlight: "#54636a",
};

const zoom = (...stops: (string | number)[]): ExpressionSpecification =>
  ["interpolate", ["linear"], ["zoom"], ...stops] as ExpressionSpecification;
const kind = (...classes: string[]): ExpressionSpecification => [
  "in",
  ["get", "class"],
  ["literal", classes],
];
const name: ExpressionSpecification = [
  "coalesce",
  ["get", "name:en"],
  ["get", "name_en"],
  ["get", "name"],
];
const vector = (layer: string) => ({ source: "osm", "source-layer": layer });
const lineLayout = {
  "line-cap": "round" as const,
  "line-join": "round" as const,
};

export function atlasMapStyle(
  dark: boolean,
  journey = false,
): StyleSpecification {
  const p = dark ? night : day;
  const elevation: ExpressionSpecification = dark
    ? [
        "interpolate",
        ["linear"],
        ["elevation"],
        0,
        "#1c292e",
        600,
        "#243238",
        1800,
        "#2b393e",
        3200,
        "#26343b",
        4500,
        "#3b484c",
        6500,
        "#5a686b",
      ]
    : [
        "interpolate",
        ["linear"],
        ["elevation"],
        0,
        "#d9e9b0",
        250,
        "#b3d784",
        950,
        "#87bd65",
        2000,
        "#a9ce84",
        3000,
        "#c5dca2",
        4000,
        "#b1d18c",
        4800,
        "#e5e2bf",
        6000,
        "#f8f5e6",
      ];
  const roadWidths = {
    major: zoom(5, 0.6, 9, 1.6, 12, 3.4, 15, 7, 18, 15),
    secondary: zoom(8, 0.2, 11, 1.2, 13, 2.4, 15, 5, 18, 11),
    minor: zoom(11, 0.2, 13, 1.0, 15, 3.5, 18, 10),
  };
  const layers: LayerSpecification[] = [
    {
      id: "background",
      type: "background",
      paint: { "background-color": p.land },
    },
    {
      id: "elevation",
      type: "color-relief",
      source: "dem",
      minzoom: 2,
      paint: {
        "color-relief-color": elevation,
        "color-relief-opacity": zoom(2, 0.82, 10, 0.94, 14, 0.62, 17, 0.35),
      },
    },
    {
      id: "wood",
      type: "fill",
      ...vector("landcover"),
      filter: kind("wood"),
      paint: {
        "fill-color": p.wood,
        "fill-opacity": zoom(4, 0.72, 10, 0.78, 15, 0.93),
      },
    },
    {
      id: "grass",
      type: "fill",
      ...vector("landcover"),
      filter: kind("grass", "scrub", "wetland"),
      paint: { "fill-color": p.grass, "fill-opacity": 0.72 },
    },
    {
      id: "parks",
      type: "fill",
      ...vector("park"),
      paint: {
        "fill-color": p.park,
        "fill-opacity": zoom(5, 0.3, 13, 0.78, 16, 0.9),
      },
    },
    {
      id: "sand",
      type: "fill",
      ...vector("landcover"),
      filter: kind("sand"),
      paint: {
        "fill-color": dark ? "#3b3932" : "#f0dcad",
        "fill-opacity": 0.85,
      },
    },
    {
      id: "snow",
      type: "fill",
      ...vector("landcover"),
      filter: kind("ice"),
      paint: {
        "fill-color": dark ? "#627277" : "#f5f4e7",
        "fill-opacity": 0.9,
      },
    },
    {
      id: "hillshade",
      type: "hillshade",
      source: "dem",
      minzoom: 2,
      paint: {
        "hillshade-method": "standard",
        "hillshade-illumination-anchor": "map",
        "hillshade-illumination-direction": 315,
        "hillshade-exaggeration": dark
          ? zoom(2, 0.25, 6, 0.35, 9, 0.2, 13, 0.14, 16, 0.08, 18, 0.04)
          : zoom(
              2,
              0.32,
              6,
              0.62,
              9,
              0.38,
              11,
              0.28,
              13,
              0.22,
              16,
              0.1,
              18,
              0.05,
            ),
        "hillshade-shadow-color": p.shadow,
        "hillshade-highlight-color": p.highlight,
        "hillshade-accent-color": dark ? "#101c21" : "#84a86d",
      },
    },
    {
      id: "contours-minor",
      type: "line",
      source: "contours",
      "source-layer": "contours",
      minzoom: 7,
      maxzoom: 17,
      filter: ["==", ["get", "level"], 0],
      paint: {
        "line-color": p.contour,
        "line-width": zoom(7, 0.45, 10, 0.65, 13, 0.9, 15, 1.1),
        "line-opacity": zoom(7, 0.26, 10, 0.46, 13, 0.56, 16, 0.4),
      },
    },
    {
      id: "contours-major",
      type: "line",
      source: "contours",
      "source-layer": "contours",
      minzoom: 7,
      maxzoom: 17,
      filter: [">", ["get", "level"], 0],
      paint: {
        "line-color": p.contourMajor,
        "line-width": zoom(7, 0.65, 10, 0.95, 13, 1.2, 16, 1.35),
        "line-opacity": dark ? 0.65 : 0.64,
      },
    },
    {
      id: "residential",
      type: "fill",
      ...vector("landuse"),
      minzoom: 10,
      filter: kind(
        "residential",
        "suburb",
        "neighbourhood",
        "quarter",
        "commercial",
        "retail",
      ),
      paint: {
        "fill-color": p.town,
        "fill-opacity": zoom(10, 0.3, 13, 0.62, 16, 0.95),
      },
    },
    {
      id: "industrial",
      type: "fill",
      ...vector("landuse"),
      minzoom: 11,
      filter: kind("industrial", "railway"),
      paint: { "fill-color": p.industrial, "fill-opacity": 0.82 },
    },
    {
      id: "recreation",
      type: "fill",
      ...vector("landuse"),
      minzoom: 11,
      filter: kind(
        "pitch",
        "cemetery",
        "recreation_ground",
        "garden",
        "allotments",
      ),
      paint: { "fill-color": p.park, "fill-opacity": 0.82 },
    },
    {
      id: "water",
      type: "fill",
      ...vector("water"),
      paint: { "fill-color": p.water },
    },
    {
      id: "rivers-casing",
      type: "line",
      ...vector("waterway"),
      minzoom: 6,
      filter: kind("river", "canal"),
      layout: lineLayout,
      paint: {
        "line-color": dark ? "#234656" : "#f3fbef",
        "line-width": zoom(6, 1, 10, 2.8, 14, 5, 17, 10),
        "line-opacity": 0.7,
      },
    },
    {
      id: "rivers",
      type: "line",
      ...vector("waterway"),
      minzoom: 6,
      filter: kind("river", "canal"),
      layout: lineLayout,
      paint: {
        "line-color": p.stream,
        "line-width": zoom(6, 0.6, 10, 1.8, 14, 3.6, 17, 7),
      },
    },
    {
      id: "streams",
      type: "line",
      ...vector("waterway"),
      minzoom: 11,
      filter: kind("stream", "ditch", "drain"),
      layout: lineLayout,
      paint: {
        "line-color": p.stream,
        "line-width": zoom(11, 0.5, 15, 1.2, 18, 3),
        "line-opacity": 0.85,
      },
    },
    {
      id: "buildings",
      type: "fill",
      ...vector("building"),
      minzoom: 13.5,
      paint: {
        "fill-color": p.building,
        "fill-outline-color": p.buildingEdge,
        "fill-opacity": zoom(13.5, 0.5, 15, 0.96, 17, 1),
      },
    },
    {
      id: "building-shadows",
      type: "fill-extrusion",
      ...vector("building"),
      minzoom: 15.5,
      filter: ["!", ["has", "hide_3d"]],
      paint: {
        "fill-extrusion-color": p.building,
        "fill-extrusion-base": ["coalesce", ["get", "render_min_height"], 0],
        "fill-extrusion-height": [
          "*",
          ["coalesce", ["get", "render_height"], 0],
          0.25,
        ],
        "fill-extrusion-opacity": 0.6,
      },
    },
    {
      id: "national-boundary",
      type: "line",
      ...vector("boundary"),
      filter: [
        "all",
        ["==", ["get", "admin_level"], 2],
        ["!=", ["get", "maritime"], 1],
      ],
      paint: {
        "line-color": p.border,
        "line-width": zoom(2, 0.55, 7, 1, 12, 1.25),
        "line-dasharray": [2, 2],
        "line-opacity": 0.75,
      },
    },
  ];
  // White roads and their warm casings give the village view the hand-illustrated
  // contrast. Widths reveal smaller streets progressively as you zoom.
  for (const [id, classes, minzoom, width, color] of [
    [
      "minor",
      ["minor", "service", "track", "street", "street_limited"],
      11,
      roadWidths.minor,
      p.road,
    ],
    ["secondary", ["secondary", "tertiary"], 7, roadWidths.secondary, p.road],
    [
      "major",
      ["motorway", "trunk", "primary"],
      4,
      roadWidths.major,
      p.mainRoad,
    ],
  ] as const) {
    const filter: FilterSpecification = [
      "all",
      kind(...classes),
      ["!=", ["geometry-type"], "Polygon"],
      ["!=", ["get", "brunnel"], "tunnel"],
    ];
    const edge: ExpressionSpecification = [
      "interpolate",
      ["linear"],
      ["zoom"],
      minzoom,
      0.8,
      15,
      7,
      18,
      18,
    ];
    layers.push(
      {
        id: "road-" + id + "-edge",
        type: "line",
        ...vector("transportation"),
        minzoom,
        filter,
        layout: lineLayout,
        paint: {
          "line-color": p.roadEdge,
          "line-width": edge,
          "line-opacity": zoom(minzoom, 0.25, 15, 0.78, 18, 0.9),
        },
      },
      {
        id: "road-" + id,
        type: "line",
        ...vector("transportation"),
        minzoom,
        filter,
        layout: lineLayout,
        paint: {
          "line-color": color,
          "line-width": width,
          "line-opacity":
            id === "major" ? zoom(4, 0.25, 7, 0.55, 10, 0.95, 12, 1) : 1,
        },
      },
    );
  }
  layers.push(
    {
      id: "walking-paths",
      type: "line",
      ...vector("transportation"),
      minzoom: 12,
      filter: kind("path", "pedestrian"),
      layout: lineLayout,
      paint: {
        "line-color": p.road,
        "line-width": zoom(12, 0.45, 15, 1.7, 18, 3.5),
        "line-dasharray": [2, 1.2],
      },
    },
    {
      id: "railway",
      type: "line",
      ...vector("transportation"),
      minzoom: 8,
      filter: kind("rail", "transit"),
      layout: lineLayout,
      paint: {
        "line-color": p.rail,
        "line-width": zoom(8, 0.5, 12, 1.2, 16, 2.6),
        "line-opacity": 0.8,
      },
    },
    {
      id: "railway-ticks",
      type: "line",
      ...vector("transportation"),
      minzoom: 13,
      filter: kind("rail", "transit"),
      paint: {
        "line-color": p.halo,
        "line-width": zoom(13, 0.6, 16, 1.1),
        "line-dasharray": [1.5, 3],
      },
    },
    {
      id: "water-labels",
      type: "symbol",
      ...vector("waterway"),
      minzoom: 10,
      layout: {
        "symbol-placement": "line",
        "text-field": name,
        "text-font": ["Noto Sans Italic"],
        "text-size": zoom(10, 10, 15, 13),
      },
      paint: {
        "text-color": dark ? "#8bd5f0" : "#187a9e",
        "text-halo-color": p.halo,
        "text-halo-width": 1.2,
      },
    },
    {
      id: "peaks",
      type: "symbol",
      ...vector("mountain_peak"),
      minzoom: 8,
      filter: [
        "all",
        ["has", "name"],
        ["any", ["!=", ["get", "rank"], null], ["has", "ele"]],
      ],
      layout: {
        "text-field": [
          "format",
          "▲\n",
          { "font-scale": 0.8 },
          name,
          {},
          "\n",
          { "font-scale": 0.8 },
          ["concat", ["to-string", ["get", "ele"]], " m"],
          { "font-scale": 0.78 },
        ],
        "text-font": ["Noto Sans Bold"],
        "text-size": zoom(8, 10, 12, 13, 15, 14),
        "text-max-width": 8,
        "text-anchor": "center",
        "symbol-sort-key": ["coalesce", ["get", "rank"], 100],
      },
      paint: {
        "text-color": p.ink,
        "text-halo-color": p.halo,
        "text-halo-width": 1.5,
      },
    },
    {
      id: "country-labels",
      type: "symbol",
      ...vector("place"),
      minzoom: 2,
      maxzoom: 8,
      filter: kind("country"),
      layout: {
        "text-field": name,
        "text-font": ["Noto Sans Bold"],
        "text-size": zoom(2, 11, 6, 16),
        "text-max-width": 8,
        "symbol-sort-key": ["coalesce", ["get", "rank"], 100],
      },
      paint: {
        "text-color": p.ink,
        "text-halo-color": p.halo,
        "text-halo-width": 1.2,
      },
    },
    {
      id: "city-labels",
      type: "symbol",
      ...vector("place"),
      minzoom: 4,
      filter: kind("city", "town"),
      layout: {
        "text-field": name,
        "text-font": ["Noto Sans Bold"],
        "text-size": zoom(4, 10, 8, 14, 13, 18, 16, 20),
        "text-max-width": 8,
        "symbol-sort-key": ["coalesce", ["get", "rank"], 100],
      },
      paint: {
        "text-color": p.ink,
        "text-halo-color": p.halo,
        "text-halo-width": 1.6,
      },
    },
    {
      id: "village-labels",
      type: "symbol",
      ...vector("place"),
      minzoom: 10,
      filter: kind("village", "hamlet", "suburb", "neighbourhood"),
      layout: {
        "text-field": name,
        "text-font": ["Noto Sans Bold"],
        "text-size": zoom(9, 10, 13, 13, 16, 15),
        "text-max-width": 8,
        "symbol-sort-key": ["coalesce", ["get", "rank"], 100],
      },
      paint: {
        "text-color": p.ink,
        "text-halo-color": p.halo,
        "text-halo-width": 1.3,
      },
    },
    {
      id: "poi-labels",
      type: "symbol",
      ...vector("poi"),
      minzoom: 14,
      filter: kind(
        "attraction",
        "museum",
        "park",
        "monument",
        "castle",
        "place_of_worship",
        "railway",
        "station",
        "viewpoint",
        "hospital",
      ),
      layout: {
        "text-field": name,
        "text-font": ["Noto Sans Bold"],
        "text-size": zoom(14, 10, 17, 13),
        "text-max-width": 7,
        "symbol-sort-key": ["coalesce", ["get", "rank"], 100],
      },
      paint: {
        "text-color": p.ink,
        "text-halo-color": p.halo,
        "text-halo-width": 1.3,
      },
    },
    {
      id: "road-labels",
      type: "symbol",
      ...vector("transportation_name"),
      minzoom: 15.5,
      layout: {
        "symbol-placement": "line",
        "text-field": name,
        "text-font": ["Noto Sans Regular"],
        "text-size": zoom(15.5, 9, 18, 12),
        "text-max-angle": 35,
        "symbol-spacing": 250,
      },
      paint: {
        "text-color": p.muted,
        "text-halo-color": p.road,
        "text-halo-width": 1.0,
      },
    },
  );
  return {
    version: 8,
    name: dark ? "Atlas Night Terrain" : "Atlas Illustrated Terrain",
    glyphs: "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",
    sources: {
      osm: {
        type: "vector",
        url: vectorUrl,
        attribution: "OpenFreeMap © OpenMapTiles © OpenStreetMap contributors",
      },
      dem: {
        type: "raster-dem",
        tiles: [dem.sharedDemProtocolUrl],
        encoding: "terrarium",
        tileSize: 256,
        maxzoom: 12,
        attribution: "Mapzen Terrain Tiles",
      },
      contours: {
        type: "vector",
        tiles: [
          dem.contourProtocolUrl({
            thresholds: {
              7: [800, 2400],
              8: [400, 1200],
              9: [300, 1200],
              10: [200, 1000],
              11: [100, 500],
              12: [50, 250],
              13: [20, 100],
              14: [20, 100],
              15: [10, 50],
            },
            contourLayer: "contours",
            elevationKey: "ele",
            levelKey: "level",
          }),
        ],
        maxzoom: 15,
      },
    },
    layers: journey
      ? layers.filter(
          (layer) =>
            ![
              "city-labels",
              "village-labels",
              "poi-labels",
              "road-labels",
              "peaks",
            ].includes(layer.id),
        )
      : layers,
  };
}

export function illustratedLayer(dark: boolean, journey = false): L.MaplibreGL {
  return maplibreGL({
    style: atlasMapStyle(dark, journey),
    attributionControl: false,
    interactive: false,
    canvasContextAttributes: { antialias: true },
    fadeDuration: 100,
    maxPitch: 0,
  });
}
