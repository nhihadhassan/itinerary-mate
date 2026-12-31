import { entryKind, normalize, type Entry, type Trip } from "./domain.ts";
import airportNames from "./airport-codes.json";

// OurAirports public-domain dataset, snapshot 13cebaa9724c14e46885eaf6892fc8e81e8fde2d.
// Only non-closed, unambiguous airport names with IATA codes are retained.
// https://ourairports.com/data/
const airportLookup: Record<string, string> = airportNames;

const airports: [RegExp, string][] = [
  [/toronto pearson|pearson international airport/, "YYZ"],
  [/cancun international airport/, "CUN"],
  [/jorge chavez/, "LIM"],
  [/alejandro velasco astete/, "CUZ"],
  [/alfredo rodriguez ballon/, "AQP"],
  [/lisbon.*airport|humberto delgado/, "LIS"],
  [/porto.*airport|francisco sa carneiro/, "OPO"],
  [/narita.*airport/, "NRT"],
  [/haneda.*airport/, "HND"],
  [/kansai.*airport/, "KIX"],
];

export function airportCode(entry: Entry) {
  const title = entry.title.trim();
  if (/^[A-Z]{3}$/.test(title)) return title;
  const name = normalize(title);
  const known = Object.hasOwn(airportLookup, name)
    ? airportLookup[name]
    : undefined;
  if (!/airport|aeropuerto|aeroporto|空港/i.test(title)) return known;
  return (
    title.match(/\(([A-Z]{3})\)/)?.[1] ||
    entry.address
      .match(/\bIATA\s*[:=-]?\s*([A-Z]{3})\b/i)?.[1]
      ?.toUpperCase() ||
    known ||
    airports.find(([pattern]) => pattern.test(name))?.[1]
  );
}

// Editorial selections from the imported itineraries. Match the current entries so
// removed or rescheduled stops are reflected immediately in the recap.
const peruHighlights = [
  {
    match: /historic sanctuary of machu picchu|^machu picchu$/,
    title: "Machu Picchu",
    dayTitle: "Machu Picchu",
  },
  {
    match: /huacachina oasis|^huacachina$/,
    title: "Huacachina Oasis",
    dayTitle: "Ballestas Islands & Huacachina",
  },
  {
    match: /colca canyon|canon del colca|cruz del condor/,
    title: "Colca Canyon",
    dayTitle: "Colca Canyon",
  },
  {
    match: /vinicunca|rainbow mountain/,
    title: "Rainbow Mountain",
    dayTitle: "Rainbow Mountain",
  },
  {
    match: /ausangate.*laguna|ausangate.*lake/,
    title: "Ausangate Seven Lakes",
    dayTitle: "Ausangate Seven Lakes",
  },
  {
    match: /islas ballestas|ballestas islands/,
    title: "Ballestas Islands",
    dayTitle: "Ballestas Islands & Huacachina",
  },
  {
    match: /zona arqueologica moray|^moray$|ollantaytambo archeological site/,
    title: "Sacred Valley",
    dayTitle: "Moray, Maras & Ollantaytambo",
  },
  {
    match: /saqsaywaman|sacsayhuaman|qorikancha/,
    title: "Cusco’s Inca sites",
    dayTitle: "Cusco’s Inca sites",
  },
  {
    match: /santa catalina monastery/,
    title: "Santa Catalina Monastery",
    dayTitle: "Arequipa & Santa Catalina",
  },
  {
    match: /parque arqueologico pisac|pisac archaeological/,
    title: "Pisac",
    dayTitle: "Pisac & Awana Kancha",
  },
  {
    match: /plaza san blas|mercado central de san pedro/,
    title: "San Blas & San Pedro Market",
    dayTitle: "San Blas & San Pedro Market",
  },
  {
    match: /mundo alpaca|museo santuarios andinos/,
    title: "Arequipa museums",
    dayTitle: "Arequipa museums & alpacas",
  },
];

const portugalHighlights = [
  { match: /pena palace|palacio da pena/, title: "Pena Palace" },
  { match: /quinta da regaleira/, title: "Quinta da Regaleira" },
  { match: /ponta da piedade/, title: "Ponta da Piedade" },
  { match: /douro valley/, title: "Douro Valley" },
  { match: /belem tower|torre de belem/, title: "Belém Tower" },
  { match: /dom luis i bridge|ponte dom luis/, title: "Dom Luís I Bridge" },
  {
    match: /jeronimos monastery|mosteiro dos jeronimos/,
    title: "Jerónimos Monastery",
  },
  { match: /seven hanging valleys/, title: "Seven Hanging Valleys" },
];
const japanHighlights = [
  { match: /lake kawaguchiko fuji|chureito pagoda/, title: "Mount Fuji" },
  { match: /fushimi inari/, title: "Fushimi Inari Shrine" },
  { match: /shibuya crossing/, title: "Shibuya Crossing" },
  { match: /arashiyama bamboo/, title: "Arashiyama Bamboo Grove" },
  { match: /kiyomizu-dera/, title: "Kiyomizu-dera" },
  { match: /miyajima.*itsukushima/, title: "Miyajima & Itsukushima Shrine" },
  { match: /peace memorial park/, title: "Hiroshima Peace Memorial" },
  { match: /nara park/, title: "Nara Park" },
];

export function recapEntryTitle(entry: Entry) {
  return airportCode(entry) || entry.title;
}

function meaningful(entry: Entry) {
  return (
    entryKind(entry) === "place" &&
    !airportCode(entry) &&
    !/\b(airport|aeropuerto|aeroporto|hostels?|hotels?|backpackers?|transportation|ticket office|rail|transfer|buffer|rest day|laundry|car rental|check in|check out)\b/i.test(
      entry.title,
    )
  );
}

function highlightScore(entry: Entry) {
  return (
    Number(Boolean(entry.done)) * 4 +
    Number(entry.idea?.priority === "Must do") * 3 +
    Number(
      /mountain|shrine|temple|palace|monastery|museum|park|castle|beach|island|canyon|oasis|waterfall|hike|valley|landmark|historic|viewpoint|glacier|lagoon|geyser/i.test(
        entry.title + " " + (entry.idea?.category || ""),
      ),
    ) *
      2
  );
}

export function recapDayTitle(trip: Trip, entries: Entry[], fallback: string) {
  const codes = [...new Set(entries.map(airportCode).filter(Boolean))];
  const places = entries.filter(meaningful);
  if (normalize(trip.country).includes("peru")) {
    const condor = places.some((e) =>
      /cruz del condor/.test(normalize(e.title)),
    );
    if (condor)
      return places.some((e) => /ruta del sillar/.test(normalize(e.title)))
        ? "Colca Canyon & Ruta del Sillar"
        : "Colca Canyon";
    const landmark = peruHighlights.find(({ match }) =>
      entries.some((e) => match.test(normalize(e.title))),
    );
    if (landmark) {
      if (/huacachina|ballestas/.test(normalize(landmark.title))) {
        const ballestas = entries.some((e) =>
          /islas ballestas|ballestas islands/.test(normalize(e.title)),
        );
        const oasis = entries.some((e) =>
          /huacachina oasis|^huacachina$/.test(normalize(e.title)),
        );
        return ballestas && oasis
          ? "Ballestas Islands & Huacachina"
          : landmark.title;
      }
      return landmark.dayTitle;
    }
  }
  if (codes.length > 1) {
    const route = codes.join(" → ");
    return places.length ? `${route} · ${places[0].title}` : route;
  }
  if (places.length) {
    const primary = [...places].sort(
      (a, b) => highlightScore(b) - highlightScore(a),
    )[0];
    return primary.title;
  }
  if (codes.length || entries.some((e) => entryKind(e) === "flight"))
    return codes.length ? codes.join(" → ") : "Flight day";
  return normalize(fallback) === normalize(trip.title)
    ? entries.length
      ? "Travel & accommodation"
      : "Open day"
    : fallback;
}

export type RecapHighlight = { entry: Entry; title: string };
export function recapHighlights(trip: Trip): RecapHighlight[] {
  const entries = trip.items.filter((e) => e.day > 0);
  const country = normalize(trip.country);
  const editorial = country.includes("peru")
    ? peruHighlights
    : country.includes("portugal")
      ? portugalHighlights
      : country.includes("japan")
        ? japanHighlights
        : [];
  const featured = editorial.flatMap(({ match, title }) => {
    const matches = entries.filter((e) => match.test(normalize(e.title)));
    const entry = matches.find(meaningful) || matches[0];
    return entry ? [{ entry, title }] : [];
  });
  if (featured.length >= 8) return featured.slice(0, 8);
  const candidates = entries
    .filter(meaningful)
    .sort((a, b) => highlightScore(b) - highlightScore(a) || a.day - b.day);
  const seen = new Set(featured.map(({ entry }) => normalize(entry.title)));
  const chosen = [...featured];
  // Spread the first selections across the itinerary, then fill available slots
  // with other distinct activities (including multiple highlights on a short trip).
  for (const diversify of [true, false]) {
    for (const entry of candidates) {
      if (chosen.length >= 8) return chosen;
      const key = normalize(entry.title);
      if (
        seen.has(key) ||
        (diversify && chosen.some((h) => h.entry.day === entry.day))
      )
        continue;
      seen.add(key);
      chosen.push({ entry, title: entry.title });
    }
  }
  return chosen;
}
