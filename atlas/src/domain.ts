export type Stop = { name: string; nights: number; locked?: boolean };
export type Entry = {
  id: string;
  day: number;
  title: string;
  time: string;
  address: string;
  done?: boolean;
  note?: string;
  locked?: boolean;
  zone?: string;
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
export type Trip = Route & {
  date: string;
  pace: string;
  interests: string[];
  items: Entry[];
  source?: string;
  deleted?: number;
  sync?: { user: string; revision: number };
};
export const countries = ["Japan", "Peru", "Portugal", "Vietnam", "Slovenia"];
const zones = [
  "Asia/Tokyo",
  "America/Lima",
  "Europe/Lisbon",
  "Asia/Ho_Chi_Minh",
  "Europe/Ljubljana",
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
];
export const days = (r: Route) => r.stops.reduce((n, s) => n + s.nights, 1);
export const uid = () => crypto.randomUUID();
export const dayAt = (date: string, offset: number) =>
  new Date(Date.parse(date + "T12:00:00Z") + offset * 86400000)
    .toISOString()
    .slice(0, 10);
export function today(zone: string, now = new Date()) {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}
export function current(t: Trip, now?: Date) {
  return t.date
    ? 1 + (Date.parse(today(t.zone, now)) - Date.parse(t.date)) / 86400000
    : 0;
}
export function dateLabel(d: string) {
  return new Date(d + "T12:00Z").toLocaleDateString("en-US", {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}
export function adjust(r: Route, length: number) {
  const stops = r.stops.map((s) => ({ ...s }));
  let delta = length - days(r);
  if (!Number.isInteger(length) || length < 1 || length > 366) return null;
  const touched = new Set<Stop>();
  while (delta) {
    const eligible = stops.filter(
      (s) =>
        !s.locked && (delta > 0 || s.nights > (stops.length === 1 ? 0 : 1)),
    );
    if (!eligible.length) return null;
    if (eligible.every((s) => touched.has(s))) touched.clear();
    const target = eligible
      .filter((s) => !touched.has(s))
      .sort((a, b) => Math.sign(delta) * (a.nights - b.nights))[0];
    touched.add(target);
    target.nights += Math.sign(delta);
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
  return t.items
    .filter((i) => i.day === d)
    .sort((a, b) => (a.time || "99").localeCompare(b.time || "99"));
}
