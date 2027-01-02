import type { PlacePhotoRef } from "./place-photo.ts";
import type { StopPrice } from "./stop-price.ts";
import type { TourMap } from "./tour-map-model";
import type { LocationPrecision, SavedMapPath } from "./map-paths";
export type Stop = {
  name: string;
  origin?: string;
  nights: number;
  locked?: boolean;
  min?: number;
  want?: number;
};
export const ideaPriorities = ["Must do", "Interested", "Maybe"] as const;
export type IdeaDetails = {
  guideId?: string;
  bookmarked?: boolean;
  category: string;
  priority: (typeof ideaPriorities)[number];
  source?: string;
};
export type Entry = {
  id: string;
  day: number;
  durationMinutes?: number;
  anchorId?: string;
  title: string;
  time: string;
  address: string;
  locationPrecision?: LocationPrecision;
  coordinates?: [number, number];
  price?: StopPrice;
  photoRef?: PlacePhotoRef;
  incomingMode?: "walk" | "drive";
  done?: boolean;
  note?: string;
  locked?: boolean;
  zone?: string;
  idea?: IdeaDetails;
};
export type Route = {
  id: string;
  title: string;
  country: string;
  style: string;
  season: string;
  stops: Stop[];
  photo?: number;
  zone: string;
  ideas: string[];
};
export type Traveller = { id: string; name: string; subject?: string };
export type Trip = Route & {
  date: string;
  travellers?: Traveller[];
  mapPaths?: SavedMapPath[];
  tourMap?: TourMap;
  dayOrigins?: Record<number, string>;
  dayStarts?: Record<number, string>;
  journeyEstimates?: {
    from: string;
    to: string;
    estimate: {
      minutes: number;
      bufferMinutes?: number;
      mode: "walk" | "drive" | "boat";
      source: string;
    };
  }[];
  pace: string;
  interests: string[];
  items: Entry[];
  source?: string;
  deleted?: number;
  sync?: { user: string; revision: number };
};
export const countries = [
  "Japan",
  "Peru",
  "Portugal",
  "Vietnam",
  "Slovenia",
  "Italy",
  "Morocco",
  "Iceland",
  "Thailand",
  "Canada",
  "Brazil",
  "Spain",
  "Mexico",
  "Greece",
  "Colombia",
  "South Korea",
  "Indonesia",
];
const zones = [
  "Asia/Tokyo",
  "America/Lima",
  "Europe/Lisbon",
  "Asia/Ho_Chi_Minh",
  "Europe/Ljubljana",
  "Europe/Rome",
  "Africa/Casablanca",
  "Atlantic/Reykjavik",
  "Asia/Bangkok",
  "America/Edmonton",
  "America/Sao_Paulo",
  "Europe/Madrid",
  "America/Mexico_City",
  "Europe/Athens",
  "America/Bogota",
  "Asia/Seoul",
  "Asia/Jakarta",
];
function route(
  id: string,
  title: string,
  c: number,
  style: string,
  season: string,
  places: string,
  nights: number[],
  ideas: string,
  photo?: number,
): Route {
  return {
    id,
    title,
    country: countries[c],
    style,
    season,
    zone: zones[c],
    stops: places.split("|").map((name, i) => ({ name, nights: nights[i] })),
    ideas: ideas.split("|"),
    ...(photo === undefined ? {} : { photo }),
  };
}
export const routes = [
  route(
    "japan-rail",
    "Japan by Rail",
    0,
    "Classic",
    "Spring",
    "Tokyo|Hakone|Kyoto|Osaka|Hiroshima",
    [4, 1, 4, 2, 2],
    "Asakusa & the Sumida River|Meiji Shrine & Harajuku|Ueno Park|Shibuya at dusk|Lake Ashi|Gion lanes|Fushimi Inari|Arashiyama|Nishiki Market|Osaka Castle|Dotonbori|Peace Memorial Park|Miyajima|Shukkeien Garden",
    0,
  ),
  route(
    "tokyo",
    "Tokyo after dark",
    0,
    "Food",
    "Autumn",
    "Tokyo",
    [4],
    "Shinjuku alleys|Tsukiji markets|Shibuya lights|Kichijoji cafés|Asakusa river walk",
    1,
  ),
  route(
    "alps",
    "Japanese Alps",
    0,
    "Hiking",
    "Summer",
    "Matsumoto|Kamikochi|Takayama",
    [2, 3, 3],
    "Castle grounds|Nawate Street|Kappa Bridge|Myojin Pond|Taisho Pond|Old town|Morning market|Hida Folk Village|Higashiyama walk",
    2,
  ),
  route(
    "kyoto",
    "Kyoto in focus",
    0,
    "Photography",
    "Spring",
    "Kyoto",
    [5],
    "Higashiyama|Kiyomizu-dera|Kamo River|Arashiyama|Gion at blue hour|Philosopher’s Path",
    3,
  ),
  route(
    "snow",
    "Hokkaido in winter",
    0,
    "Scenic",
    "Winter",
    "Sapporo|Otaru|Asahikawa",
    [4, 2, 3],
    "Odori Park|Clock Tower|Snow walk|Mt. Moiwa|Otaru Canal|Glass workshops|Local ramen|Riverside walk|Winter photography|Station markets",
    4,
  ),
  route(
    "islands",
    "Okinawa island hopping",
    0,
    "Beaches",
    "Summer",
    "Naha|Zamami|Naha",
    [2, 4, 1],
    "Kokusai Street|Shuri|Ferry to Zamami|Furuzamami Beach|Ama Beach|Island viewpoints|Return to Naha|Makishi market",
    5,
  ),
  route(
    "peru",
    "Peru beyond Cusco",
    1,
    "Adventure",
    "Summer",
    "Cusco|Sacred Valley|Aguas Calientes|Cusco|Arequipa|Lima",
    [2, 1, 1, 2, 3, 4],
    "Plaza de Armas|San Blas|Pisac|Ollantaytambo|Machu Picchu|Cusco markets|Historic centre|Santa Catalina|Yanahuara|Barranco|Miraflores|Lima centre|Pacific coast|Coffee in Barranco",
  ),
  route(
    "portugal",
    "Portugal by train",
    2,
    "Cultural",
    "Autumn",
    "Lisbon|Coimbra|Porto|Aveiro|Lisbon",
    [4, 2, 4, 2, 2],
    "Alfama|Belém|Sintra|Baixa|University hill|Botanical garden|Ribeira|Gaia|Bolhão|Foz|Canals|Costa Nova|Chiado|Graça|Rossio",
  ),
  route(
    "vietnam",
    "Vietnam north to south",
    3,
    "Scenic",
    "Spring",
    "Hanoi|Ha Long|Hue|Hoi An|Ho Chi Minh City",
    [3, 2, 2, 3, 3],
    "Old Quarter|Hoan Kiem Lake|Temple of Literature|Bay cruise|Island views|Citadel|Perfume River|Ancient Town|Market walk|An Bang Beach|City centre|Cho Lon|Café walk|Saigon river",
  ),
  route(
    "slovenia",
    "Lakes & the Alps",
    4,
    "Nature",
    "Summer",
    "Ljubljana|Lake Bled|Soča Valley",
    [2, 3, 2],
    "Riverside walk|Castle hill|Bled island|Lake Bohinj|Bled Castle|Kobarid|Soča river walk|Valley viewpoints",
  ),
  route(
    "porto",
    "A weekend in Porto",
    2,
    "Food",
    "Autumn",
    "Porto",
    [2],
    "Ribeira|Bolhão market|Foz",
  ),
  route(
    "lisbon",
    "Portugal by rail",
    2,
    "Photography",
    "Spring",
    "Lisbon|Coimbra|Porto",
    [3, 1, 2],
    "Alfama street photography|Belém bakeries|Graça sunset|University hill|Ribeira at dusk|Bolhão market|Foz coastline",
  ),
  route(
    "italy",
    "Italy by rail",
    5,
    "Cultural",
    "Spring",
    "Rome|Florence|Venice",
    [4, 3, 3],
    "Forum and Palatine|Pantheon walk|Vatican Museums|Trastevere evening|Duomo and Baptistery|Uffizi Gallery|Oltrarno workshops|Rialto market|Grand Canal by boat|Dorsoduro wander|Cannaregio at dusk",
  ),
  route(
    "adriatic",
    "Ljubljana to Venice",
    4,
    "Slow",
    "Autumn",
    "Ljubljana|Trieste|Venice",
    [3, 2, 3],
    "Riverside walk|Central market|Castle hill|Piazza Unità|Miramare Castle|Old cafés|Cannaregio at dusk|Rialto market|Dorsoduro wander",
  ),
  route(
    "morocco",
    "Medinas and desert",
    6,
    "Adventure",
    "Autumn",
    "Marrakech|Merzouga|Fes",
    [3, 2, 3],
    "Jemaa el-Fnaa|Majorelle Garden|Medina souks|Erg Chebbi dunes|Desert camp|Fes el-Bali|Tanneries viewpoint|Madrasa visit|Panorama walk",
  ),
  route(
    "iceland",
    "Iceland south coast",
    7,
    "Scenic",
    "Summer",
    "Reykjavík|Vík|Höfn|Reykjavík",
    [2, 2, 2, 1],
    "Old harbour|Golden Circle drive|Seljalandsfoss|Black sand beach|Glacier viewpoints|Jökulsárlón lagoon|Diamond Beach|Return along the coast",
  ),
  route(
    "thailand",
    "Three slow weeks in Thailand",
    8,
    "Slow",
    "Winter",
    "Bangkok|Chiang Mai|Koh Lanta",
    [5, 8, 9],
    "Old city temples|Chao Phraya boat|Chinatown food walk|Weekend market|Canal tour|Old city walk|Doi Suthep|Cooking class|Nimman cafés|Night bazaar|Craft villages|Doi Inthanon|Free morning|Long Beach|Old Town pier|Island boat day|Snorkelling|National park walk|Quiet beach day|Sunset swim|Free day|Seafood dinner|Last swim",
  ),
  route(
    "rockies",
    "Canadian Rockies",
    9,
    "Hiking",
    "Summer",
    "Calgary|Banff|Jasper",
    [1, 4, 3],
    "Riverside pathway|Banff townsite|Lake Louise|Moraine Lake|Johnston Canyon|Icefields Parkway|Maligne Lake|Athabasca Falls|Pyramid Lake",
  ),
  route(
    "rio-social",
    "Rio in a week",
    10,
    "Nightlife",
    "Summer",
    "Rio de Janeiro",
    [6],
    "Copacabana|Christ the Redeemer|Pedra do Sal|Sugarloaf Mountain|Ipanema Beach|Tijuca Forest|Arpoador",
  ),
  route(
    "rio-island",
    "Rio and Ilha Grande",
    10,
    "Beaches",
    "Summer",
    "Rio de Janeiro|Ilha Grande",
    [5, 3],
    "Ipanema Beach|Christ the Redeemer|Sugarloaf Mountain|Escadaria Selarón|Tijuca Forest|Vila do Abraão|Lopes Mendes|Island boat day|Return to the mainland",
  ),
  route(
    "rio-weekend",
    "A Rio long weekend",
    10,
    "Photography",
    "Summer",
    "Rio de Janeiro",
    [3],
    "Arpoador|Christ the Redeemer|Sugarloaf Mountain|Escadaria Selarón",
  ),
  route(
    "marrakech",
    "Marrakech in four days",
    6,
    "Food",
    "Spring",
    "Marrakech",
    [3],
    "Jemaa el-Fnaa|Medina souks|Majorelle Garden|Bahia Palace",
  ),
  route(
    "morocco-coast",
    "Morocco Atlantic escape",
    6,
    "Slow",
    "Spring",
    "Marrakech|Essaouira",
    [3, 3],
    "Bahia Palace|Medina souks|Majorelle Garden|Essaouira ramparts|Fishing harbour|Beach walk|Medina cafés",
  ),
  route(
    "barcelona",
    "Barcelona by neighborhood",
    11,
    "Cultural",
    "Spring",
    "Barcelona",
    [4],
    "Gothic Quarter|Sagrada Família|Park Güell|El Born|Barceloneta",
  ),
  route(
    "andalusia",
    "Andalusia by rail",
    11,
    "Cultural",
    "Autumn",
    "Seville|Córdoba|Granada",
    [3, 2, 3],
    "Real Alcázar|Triana|Plaza de España|Mezquita|Jewish Quarter|Alhambra|Albaicín|Sacromonte|Granada tapas",
  ),
  route(
    "mexico-city",
    "Mexico City food and art",
    12,
    "Food",
    "Winter",
    "Mexico City",
    [4],
    "Centro Histórico|Chapultepec|Coyoacán|Roma and Condesa|Mercado de Jamaica",
  ),
  route(
    "yucatan",
    "Yucatán towns and cenotes",
    12,
    "Adventure",
    "Winter",
    "Mérida|Valladolid|Tulum",
    [3, 2, 3],
    "Plaza Grande|Local markets|Uxmal|Valladolid centre|Cenote day|Tulum ruins|Beach day|Nature reserve|Free morning",
  ),
  route(
    "athens",
    "Athens long weekend",
    13,
    "Cultural",
    "Spring",
    "Athens",
    [3],
    "Acropolis|Plaka|National Archaeological Museum|Central Market",
  ),
  route(
    "cyclades",
    "Athens and the Cyclades",
    13,
    "Beaches",
    "Summer",
    "Athens|Naxos|Paros",
    [2, 4, 3],
    "Acropolis|Plaka|Naxos old town|Portara sunset|Village walk|Beach day|Parikia|Naoussa|Coastal walk|Last swim",
  ),
  route(
    "medellin",
    "Medellín and coffee country",
    14,
    "Scenic",
    "Winter",
    "Medellín|Salento",
    [4, 3],
    "Botanical garden|Museum of Antioquia|Laureles cafés|Parque Arví|Salento town|Coffee farm|Cocora Valley|Free morning",
  ),
  route(
    "cartagena",
    "Cartagena coastal days",
    14,
    "Beaches",
    "Winter",
    "Cartagena",
    [4],
    "Walled city|Getsemaní|Castillo San Felipe|Rosario Islands|Sunset walk",
  ),
  route(
    "seoul",
    "Seoul after dark",
    15,
    "Nightlife",
    "Autumn",
    "Seoul",
    [4],
    "Gyeongbokgung|Hongdae|Gwangjang Market|Euljiro|Hangang Park",
  ),
  route(
    "korea",
    "Seoul to Busan",
    15,
    "Cultural",
    "Autumn",
    "Seoul|Gyeongju|Busan",
    [4, 2, 3],
    "Gyeongbokgung|Bukchon|Gwangjang Market|Hongdae|Daereungwon|Woljeonggyo|Gamcheon|Haeundae|Jagalchi|Coastal walk",
  ),
  route(
    "bali",
    "Bali rice fields and coast",
    16,
    "Slow",
    "Summer",
    "Ubud|Sanur",
    [4, 3],
    "Campuhan walk|Ubud market|Rice terraces|Art museums|Sanur beachfront|Morning swim|Local cafés|Free day",
  ),
  route(
    "java",
    "Java by rail",
    16,
    "Adventure",
    "Summer",
    "Yogyakarta|Malang|Surabaya",
    [4, 3, 2],
    "Prambanan|Kraton|Borobudur|Batik workshops|Malang old town|Bromo viewpoint|Coffee shops|Surabaya heritage walk|Food market|Free day",
  ),
];
export const days = (r: Route) => r.stops.reduce((n, s) => n + s.nights, 1);
export const uid = () => crypto.randomUUID();
// Only a real calendar day written as YYYY-MM-DD. Anything else breaks date math.
export const isDate = (d: unknown): d is string =>
  typeof d === "string" &&
  /^\d{4}-\d{2}-\d{2}$/.test(d) &&
  Number.isFinite(Date.parse(d + "T12:00:00Z")) &&
  new Date(d + "T12:00:00Z").toISOString().startsWith(d);
export const cleanDate = (d: unknown) => {
  const head = typeof d === "string" ? d.slice(0, 10) : "";
  return isDate(head) ? head : "";
};
export const dayAt = (date: string, offset: number) =>
  isDate(date)
    ? new Date(Date.parse(date + "T12:00:00Z") + offset * 86400000)
        .toISOString()
        .slice(0, 10)
    : "";
export function today(zone: string, now = new Date()) {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}
export function current(t: Trip, now?: Date) {
  return isDate(t.date)
    ? 1 + (Date.parse(today(t.zone, now)) - Date.parse(t.date)) / 86400000
    : 0;
}
export function dateLabel(d: string) {
  if (!isDate(d)) return "";
  return new Date(d + "T12:00Z").toLocaleDateString("en-US", {
    timeZone: "UTC",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}
const calendarMonths = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export function parseDateLabel(value: string): string | undefined {
  const match = value.trim().match(/^([a-z]+)\s+(\d{1,2}),\s+(\d{1,4})$/i);
  if (!match) return undefined;
  const [, monthName, day, year] = match;
  const month =
    calendarMonths.findIndex(
      (name) => name.toLowerCase() === monthName.toLowerCase(),
    ) + 1;
  if (!month) return undefined;
  const date =
    year.padStart(4, "0") +
    "-" +
    String(month).padStart(2, "0") +
    "-" +
    day.padStart(2, "0");
  return isDate(date) ? date : undefined;
}
export function adjust(r: Route, length: number) {
  const stops = r.stops.map((s) => ({ ...s }));
  let delta = length - days(r);
  if (!Number.isInteger(length) || length < 1 || length > 366) return null;
  const touched = new Set<Stop>();
  while (delta) {
    let eligible = stops.filter(
      (s) =>
        !s.locked &&
        (delta > 0 ||
          s.nights > Math.max(s.min ?? 0, stops.length === 1 ? 0 : 1)),
    );
    if (!eligible.length) return null;
    // Extra nights go first to stops that have ideas waiting for a day.
    const waiting = eligible.filter((s) => (s.want ?? 0) > 0);
    if (delta > 0 && waiting.length) eligible = waiting;
    if (eligible.every((s) => touched.has(s))) touched.clear();
    const target = eligible
      .filter((s) => !touched.has(s))
      .sort((a, b) => Math.sign(delta) * (a.nights - b.nights))[0];
    touched.add(target);
    target.nights += Math.sign(delta);
    if (delta > 0 && target.want) target.want--;
    delta -= Math.sign(delta);
  }
  return stops;
}
export function dayList(r: Route) {
  return r.stops.flatMap((s, i) =>
    Array.from(
      { length: s.nights + Number(i === r.stops.length - 1) },
      () => s.name,
    ),
  );
}
export function createTrip(
  r: Route,
  stops = r.stops,
  date = "",
  pace = "Balanced",
  interests: string[] = [],
): Trip {
  const items: Entry[] = [];
  let original = 0,
    start = 1;
  stops.forEach((s, i) => {
    const before = r.stops[i].nights,
      last = Number(i === stops.length - 1);
    for (let j = 0; j < before + last; j++) {
      const title = r.ideas[original + j];
      if (title)
        items.push({
          id: uid(),
          day: j < s.nights + last ? start + j : 0,
          title,
          time: "",
          address: s.name,
        });
    }
    start += s.nights;
    original += before;
  });
  if (pace === "Relaxed")
    for (const i of items) if (i.day && i.day % 3 === 0) i.day = 0;
  if (pace === "Packed") {
    let first = 1;
    stops.forEach((s, n) => {
      const length = s.nights + Number(n === stops.length - 1);
      const spare = items.filter((i) => !i.day && i.address === s.name);
      spare.slice(0, length).forEach((i, j) => (i.day = first + j));
      first += s.nights;
    });
  }
  return { ...r, stops, date, pace, interests, source: r.id, id: uid(), items };
}
export function blank(
  title: string,
  length: number,
  date: string,
  zone: string,
): Trip {
  return createTrip(
    {
      id: "",
      title,
      country: title,
      zone,
      style: "Custom",
      season: "",
      ideas: [],
      stops: [{ name: title, nights: length - 1 }],
    },
    undefined,
    date,
  );
}
export function example() {
  const t = createTrip(routes[6], undefined, "2026-07-11");
  t.items = t.items.filter((i) => i.day !== 4);
  for (const [time, title, address] of [
    ["09:00", "Moray", "Moray"],
    ["10:30", "Maras Salt Mines", "Maras"],
    ["13:00", "Ollantaytambo", "Ollantaytambo"],
    ["16:06", "Inca Rail", "Ollantaytambo Station"],
    ["17:45", "Hotel check-in", "Aguas Calientes"],
    ["19:30", "Dinner", "Aguas Calientes"],
  ])
    t.items.push({
      id: uid(),
      time,
      title,
      address,
      day: 4,
      done: time < "16:00",
    });
  return t;
}
export const normalize = (s: string) =>
  s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
export function matches(r: Route, q: string) {
  return normalize(
    [r.title, r.style, r.country, ...r.stops.map((s) => s.name)].join(" "),
  ).includes(normalize(q));
}
export function clock(time: string) {
  if (!time) return "";
  const [h, m] = time.split(":");
  return (+h % 12 || 12) + ":" + m + (+h < 12 ? " AM" : " PM");
}
export function ordered(t: Trip, d: number) {
  const items = t.items.filter((i) => i.day === d);
  const timed = items
    .filter((i) => i.time)
    .sort((a, b) => a.time.localeCompare(b.time));
  const anchored = new Set(timed.map((i) => i.id));
  return [
    ...timed.flatMap((i) => [
      ...items.filter((a) => !a.time && a.anchorId === i.id),
      i,
    ]),
    ...items.filter(
      (i) => !i.time && (!i.anchorId || !anchored.has(i.anchorId)),
    ),
  ];
}
export function entryKind(
  entry: Entry,
): "flight" | "lodging" | "task" | "place" {
  if (
    /booking & planning/i.test(entry.idea?.category || "") ||
    (!entry.address.trim() &&
      /^(ask|book|confirm|buy|reserve|check with)\b/i.test(entry.title))
  )
    return "task";
  if (
    /\b(flight|air transat|porter|air canada|airline|depart.*airport|arrive (at )?[A-Z]{3})\b/i.test(
      entry.title,
    )
  )
    return "flight";
  if (/\b(airbnb|hotel|lodging|check-in|check-out)\b/i.test(entry.title))
    return "lodging";
  return "place";
}
// A booking, a timed stop or a finished stop must not be moved by replanning.
export const fixed = (i: Entry) => Boolean(i.locked || i.done || i.time);
export function move(items: Entry[], id: string, day: number, before?: string) {
  const item = items.find((i) => i.id === id);
  if (!item || before === id) return items;
  const rest = items.filter((i) => i.id !== id);
  const at = rest.findIndex((i) => i.id === before);
  rest.splice(at < 0 ? rest.length : at, 0, {
    ...item,
    day,
    anchorId: day === item.day ? item.anchorId : undefined,
  });
  return rest;
}
export function nudge(t: Trip, id: string, step: -1 | 1) {
  const item = t.items.find((i) => i.id === id);
  if (!item || fixed(item)) return t.items;
  const list = ordered(t, item.day).filter(
    (i) => !fixed(i) && i.anchorId === item.anchorId,
  );
  const other = list[list.findIndex((i) => i.id === id) + step];
  if (!other) return t.items;
  return step < 0
    ? move(t.items, id, item.day, other.id)
    : move(t.items, other.id, item.day, id);
}
function spans(stops: Stop[]) {
  let start = 1;
  return stops.map((s, i) => {
    const span = { start, length: s.nights + Number(i === stops.length - 1) };
    start += s.nights;
    return span;
  });
}
export function replan(t: Trip, length: number) {
  const before = spans(t.stops);
  const place = (day: number) =>
    before.findIndex((s) => day >= s.start && day < s.start + s.length);
  const stops = adjust(
    {
      ...t,
      stops: t.stops.map((s, n) => ({
        ...s,
        // A city visited twice claims its waiting ideas only once.
        want:
          t.stops.findIndex((v) => v.name === s.name) === n
            ? t.items.filter((i) => !i.day && !fixed(i) && i.address === s.name)
                .length
            : 0,
        min: Math.max(
          0,
          ...t.items
            .filter((i) => i.day && fixed(i) && place(i.day) === n)
            .map(
              (i) =>
                i.day - before[n].start + 1 - Number(n === t.stops.length - 1),
            ),
        ),
      })),
    },
    length,
  )?.map(({ min, want, ...s }) => s);
  if (!stops) return null;
  const after = spans(stops);
  const displaced: Entry[] = [];
  const items = t.items.map((i) => {
    if (!i.day) return i;
    const n = place(i.day),
      offset = i.day - before[n].start;
    if (offset < after[n].length) return { ...i, day: after[n].start + offset };
    displaced.push(i);
    return { ...i, day: 0, anchorId: undefined };
  });
  // Added days take back unscheduled ideas saved for the same stop.
  const restored: Entry[] = [];
  after.forEach((s, n) => {
    for (let j = before[n].length; j < s.length; j++) {
      const at = items.findIndex(
        (i) => !i.day && !fixed(i) && i.address === stops[n].name,
      );
      if (at < 0) return;
      items[at] = { ...items[at], day: s.start + j };
      restored.push(items[at]);
    }
  });
  const remap = (values: Record<number, string> | undefined) =>
    values &&
    Object.fromEntries(
      Object.entries(values).flatMap(([key, value]) => {
        const day = Number(key),
          index = place(day),
          offset = day - before[index]?.start;
        return index >= 0 && offset < after[index].length
          ? [[after[index].start + offset, value]]
          : [];
      }),
    );
  return {
    trip: {
      ...t,
      stops,
      items,
      ...(t.dayOrigins ? { dayOrigins: remap(t.dayOrigins) } : {}),
      ...(t.dayStarts ? { dayStarts: remap(t.dayStarts) } : {}),
    },
    displaced,
    restored,
  };
}
