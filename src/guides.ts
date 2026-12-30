import {
  dayAt,
  dayList,
  days,
  fixed,
  normalize,
  uid,
  type Entry,
  type Trip,
} from "./domain.ts";

export type Point = [longitude: number, latitude: number];
export type Experience = {
  id: string;
  city: string;
  kind?: string;
  title: string;
  category: string;
  cluster: string;
  address: string;
  reason: string;
  duration: string;
  source?: string;
  point?: Point;
  weekday?: number;
  weather?: boolean;
  review?: boolean;
};
type Guide = {
  country: string;
  zone: string;
  city: string;
  intro: string;
  experiences: Experience[];
};
const rioSource = "https://www.riotur.rio/colecoes/rio-em-8-dias";
const sambaSource = "https://www.riotur.rio/colecoes/pequena-africa";
const foodSource = "https://visitrio.com.br/pastel-rio-de-janeiro/";
const tripIdeas = (
  rows: [
    string,
    string,
    string,
    string,
    string,
    string,
    string?,
    Point?,
    number?,
    boolean?,
    boolean?,
  ][],
): Experience[] =>
  rows.map(
    ([
      id,
      title,
      category,
      cluster,
      address,
      reason,
      source,
      point,
      weekday,
      weather,
      review,
    ]) => ({
      id,
      city: ["abraao", "lopes", "boat"].includes(id)
        ? "Ilha Grande"
        : ["jemaa", "bahia", "souks", "majorelle", "tea"].includes(id)
          ? "Marrakech"
          : id === "essaouira"
            ? "Essaouira"
            : id === "atlas"
              ? "Atlas Mountains"
              : "Rio de Janeiro",
      kind: (
        {
          "parque-lage": "Garden",
          urca: "Restaurant",
          ipanema: "Beach",
          arpoador: "Viewpoint",
          copacabana: "Beach",
          christ: "Landmark",
          sugarloaf: "Viewpoint",
          samba: "Live music",
          selaron: "Landmark",
          colombo: "Café",
          library: "Library",
          lapa: "Nightlife",
          tijuca: "Forest",
          dois: "Hike",
          hang: "Adventure",
          heli: "Adventure",
          havaianas: "Shopping",
          swimwear: "Shopping",
          hippie: "Market",
          hair: "Appointment",
          garota: "Restaurant",
          bb: "Café",
          belmonte: "Restaurant",
          abraao: "Village",
          lopes: "Beach",
          boat: "Boat trip",
          jemaa: "Square",
          bahia: "Palace",
          souks: "Market",
          majorelle: "Garden",
          tea: "Café",
          essaouira: "Landmark",
          atlas: "Hike",
        } as Record<string, string>
      )[id],
      title,
      category,
      cluster,
      address,
      reason,
      duration:
        category === "Adventure"
          ? "Half day"
          : category === "Food & cafés"
            ? "1–2 hours"
            : "Flexible",
      source,
      point,
      weekday,
      weather,
      review,
    }),
  );
export const guides: Guide[] = [
  {
    country: "Brazil",
    zone: "America/Sao_Paulo",
    city: "Rio de Janeiro",
    intro: "City views, beach days, samba after dark and a little island time.",
    experiences: tripIdeas([
      [
        "christ",
        "Christ the Redeemer",
        "Landmarks",
        "Corcovado & gardens",
        "Cristo Redentor, Corcovado, Rio de Janeiro",
        "See the Art Deco statue above Rio and the city panorama. Look for clear skies.",
        rioSource,
        [-43.2105, -22.9519],
        undefined,
        true,
      ],
      [
        "parque-lage",
        "Parque Lage",
        "Photography",
        "Corcovado & gardens",
        "Parque Lage, Jardim Botânico, Rio de Janeiro",
        "A historic mansion with mountain views and lush gardens.",
        rioSource,
        [-43.2112, -22.9609],
      ],
      [
        "sugarloaf",
        "Sugarloaf Mountain",
        "Landmarks",
        "Urca",
        "Pão de Açúcar, Urca, Rio de Janeiro",
        "Cable cars and a sweeping view of Rio's bay. Reserve a clear-weather window.",
        rioSource,
        [-43.1575, -22.9486],
        undefined,
        true,
      ],
      [
        "urca",
        "Bar Urca",
        "Food & cafés",
        "Urca",
        "Bar Urca, Rua Cândido Gaffrée 205, Rio de Janeiro",
        "Try a crab pastel on the waterfront wall as the afternoon light changes.",
        foodSource,
        [-43.1634, -22.9425],
      ],
      [
        "ipanema",
        "Ipanema Beach",
        "Beaches",
        "Ipanema & Leblon",
        "Praia de Ipanema, Rio de Janeiro",
        "Carioca beach culture, people watching and a cold coconut.",
        rioSource,
        [-43.2066, -22.9865],
      ],
      [
        "arpoador",
        "Arpoador sunset",
        "Photography",
        "Ipanema & Leblon",
        "Pedra do Arpoador, Rio de Janeiro",
        "Watch the sun sink behind the mountains from the rocky headland.",
        rioSource,
        [-43.1913, -22.9905],
        undefined,
        true,
      ],
      [
        "copacabana",
        "Copacabana Beach",
        "Beaches",
        "Copacabana",
        "Praia de Copacabana, Rio de Janeiro",
        "Walk the iconic wave-pattern promenade and stop for beach snacks.",
        rioSource,
        [-43.1797, -22.9716],
      ],
      [
        "samba",
        "Pedra do Sal Monday samba",
        "Nightlife",
        "Centro & samba",
        "Pedra do Sal, Saúde, Rio de Janeiro",
        "Join the traditional Monday samba gathering in the historic port area. Confirm the event before going.",
        sambaSource,
        [-43.1876, -22.8975],
        1,
      ],
      [
        "selaron",
        "Escadaria Selarón",
        "Landmarks",
        "Centro & samba",
        "Escadaria Selarón, Lapa, Rio de Janeiro",
        "The colourful ceramic-tiled stairway is a distinctive photo stop.",
        rioSource,
        [-43.1794, -22.9152],
      ],
      [
        "colombo",
        "Confeitaria Colombo",
        "Food & cafés",
        "Centro & samba",
        "Confeitaria Colombo, Rua Gonçalves Dias 32, Rio de Janeiro",
        "Historic mirrored coffee and pastry salon with ornate interiors.",
        "https://visitrio.com.br/onde-comer-no-rio/restaurantes/confeitaria-colombo/",
        [-43.1784, -22.9068],
      ],
      [
        "library",
        "Real Gabinete Português de Leitura",
        "Photography",
        "Centro & samba",
        "Real Gabinete Português de Leitura, Rua Luís de Camões 30, Rio de Janeiro",
        "A dramatic historic reading room. Check weekday opening before visiting.",
        "https://www.riotur.rio/o-que-fazer/realgabineteportuguesdeleitura",
        [-43.1831, -22.9057],
      ],
      [
        "lapa",
        "Lapa live music",
        "Nightlife",
        "Centro & samba",
        "Lapa, Rio de Janeiro",
        "Look for an established venue with live samba or dancing. Choose and confirm a specific event.",
        rioSource,
        [-43.1815, -22.9133],
      ],
      [
        "tijuca",
        "Tijuca Forest",
        "Adventure",
        "Tijuca",
        "Parque Nacional da Tijuca, Rio de Janeiro",
        "Rainforest trails and viewpoints within the city. Choose a suitable open trail.",
        "https://www.riotur.rio/",
        [-43.2817, -22.9581],
        undefined,
        true,
      ],
      [
        "dois",
        "Morro Dois Irmãos",
        "Adventure",
        "São Conrado & views",
        "Morro Dois Irmãos, Rio de Janeiro",
        "A dramatic southwest-facing ridge. Access and security require a local assessment before planning.",
        "https://travel.gc.ca/destinations/brazil",
        [-43.2375, -22.9957],
        undefined,
        true,
        true,
      ],
      [
        "hang",
        "São Conrado hang gliding",
        "Adventure",
        "São Conrado & views",
        "Praia de São Conrado, Rio de Janeiro",
        "A flight over the coastal mountains. Confirm operator, weather and launch conditions.",
        undefined,
        [-43.267, -22.9998],
        undefined,
        true,
      ],
      [
        "heli",
        "Helicopter sightseeing",
        "Adventure",
        "São Conrado & views",
        "Rio de Janeiro helicopter sightseeing",
        "Aerial perspective of the coastline. Choose a reputable operator and confirm its departure location.",
        undefined,
        undefined,
        undefined,
        true,
      ],
      [
        "havaianas",
        "Havaianas shopping",
        "Shopping",
        "Ipanema & Leblon",
        "Havaianas, Ipanema, Rio de Janeiro",
        "Pick out Brazilian sandals and colours to bring home.",
        undefined,
      ],
      [
        "swimwear",
        "Brazilian swimwear shopping",
        "Shopping",
        "Ipanema & Leblon",
        "Ipanema boutiques, Rio de Janeiro",
        "Explore local swimwear designers and beachwear shops.",
        undefined,
      ],
      [
        "hippie",
        "Feira Hippie de Ipanema",
        "Shopping",
        "Ipanema & Leblon",
        "Praça General Osório, Ipanema, Rio de Janeiro",
        "Sunday artisan market with local art, accessories and souvenirs.",
        rioSource,
        [-43.197, -22.9842],
        0,
      ],
      [
        "hair",
        "Hair colouring appointment",
        "Shopping",
        "Ipanema & Leblon",
        "Salon in a suitable Rio commercial neighborhood",
        "Find a salon that offers the colour service you want and confirm the appointment.",
        undefined,
      ],
      [
        "garota",
        "Garota de Ipanema",
        "Food & cafés",
        "Ipanema & Leblon",
        "Garota de Ipanema, Rio de Janeiro",
        "A local bossa nova connection to the famous song.",
        rioSource,
        [-43.2014, -22.9859],
      ],
      [
        "bb",
        "BB Lanches",
        "Food & cafés",
        "Ipanema & Leblon",
        "BB Lanches, Rua Aristides Espínola 64, Leblon, Rio de Janeiro",
        "Long-running snack bar. Try a baked pastel with shrimp and catupiry.",
        foodSource,
        [-43.2245, -22.9847],
      ],
      [
        "belmonte",
        "Belmonte Ipanema",
        "Food & cafés",
        "Ipanema & Leblon",
        "Belmonte, Ipanema, Rio de Janeiro",
        "Unusual pastel fillings and a rooftop view of the sea.",
        foodSource,
      ],
      [
        "abraao",
        "Ilha Grande · Vila do Abraão",
        "Island escape",
        "Ilha Grande",
        "Vila do Abraão, Ilha Grande, Rio de Janeiro",
        "Base yourself near the ferry village; allow time for mainland transfer and boat crossing.",
        undefined,
        [-44.1659, -23.1417],
      ],
      [
        "lopes",
        "Lopes Mendes Beach",
        "Island escape",
        "Ilha Grande",
        "Praia de Lopes Mendes, Ilha Grande",
        "A long beach backed by forest. Check boat and trail conditions.",
        undefined,
        [-44.1277, -23.1907],
        undefined,
        true,
      ],
      [
        "boat",
        "Ilha Grande boat outing",
        "Island escape",
        "Ilha Grande",
        "Ilha Grande, Rio de Janeiro",
        "Explore the coves by boat. Compare operators, route and sea conditions.",
        undefined,
        undefined,
        undefined,
        true,
      ],
    ]),
  },
  {
    country: "Morocco",
    zone: "Africa/Casablanca",
    city: "Marrakech",
    intro:
      "Medina lanes, courtyard architecture, mountains and Atlantic sunsets.",
    experiences: tripIdeas([
      [
        "jemaa",
        "Jemaa el-Fnaa",
        "Landmarks",
        "Marrakech medina",
        "Jemaa el-Fnaa, Marrakech, Morocco",
        "The central square comes alive with food and music.",
        "https://www.visitmorocco.com/en/travel/marrakech",
        [-7.989, 31.625],
      ],
      [
        "bahia",
        "Bahia Palace",
        "Landmarks",
        "Marrakech medina",
        "Bahia Palace, Marrakech, Morocco",
        "Decorative courtyards, carved wood and colourful tiles.",
        "https://www.visitmorocco.com/en/travel/marrakech",
        [-7.982, 31.621],
      ],
      [
        "souks",
        "Medina souks",
        "Shopping",
        "Marrakech medina",
        "Marrakech Medina, Morocco",
        "Look for craft workshops, rugs, ceramics and spices.",
        "https://www.visitmorocco.com/en/travel/marrakech",
        [-7.988, 31.631],
      ],
      [
        "majorelle",
        "Jardin Majorelle",
        "Photography",
        "Gueliz",
        "Jardin Majorelle, Marrakech, Morocco",
        "Cobalt buildings and a botanical garden. Confirm admission.",
        "https://www.jardinmajorelle.com/",
        [-8.003, 31.642],
      ],
      [
        "tea",
        "Mint tea on a medina rooftop",
        "Food & cafés",
        "Marrakech medina",
        "Marrakech Medina, Morocco",
        "Take a break over tea and watch the medina from above.",
      ],
      [
        "essaouira",
        "Essaouira ramparts",
        "Photography",
        "Essaouira",
        "Essaouira, Morocco",
        "Whitewashed lanes and Atlantic sea walls; plan a separate transfer.",
        "https://www.visitmorocco.com/en/travel/essaouira",
        [-9.77, 31.513],
      ],
      [
        "atlas",
        "Atlas Mountains day trip",
        "Adventure",
        "Atlas Mountains",
        "High Atlas, Morocco",
        "Choose a route and driver after checking weather and journey time.",
      ],
    ]),
  },
];

export function guideFor(destination: string) {
  const name = normalize(destination);
  return guides.find((g) =>
    [
      g.country,
      g.city,
      ...g.experiences.map((e) => e.city),
      ...(g.country === "Brazil" ? ["Rio", "Ilha Grande", "Brasil"] : []),
    ].some((alias) =>
      new RegExp("(^|[^a-z])" + normalize(alias) + "([^a-z]|$)").test(name),
    ),
  );
}

export function experienceFor(entry: Entry) {
  return guides
    .flatMap((g) => g.experiences)
    .find((e) =>
      entry.idea?.guideId
        ? e.id === entry.idea.guideId
        : normalize(e.title) === normalize(entry.title) &&
          normalize(entry.address).includes(
            normalize(e.address.split(",").at(-1)!.trim()),
          ),
    );
}
export function ideaEntry(e: Experience): Entry {
  return {
    id: uid(),
    day: 0,
    title: e.title,
    address: e.address,
    time: "",
    note:
      e.reason +
      "\n" +
      e.duration +
      (e.weather ? " · weather dependent" : "") +
      (e.review ? " · safety review required" : ""),
    idea: {
      guideId: e.id,
      category: e.category,
      priority: "Interested",
      bookmarked: true,
      ...(e.source ? { source: e.source } : {}),
    },
  };
}
export function captureIdeas(text: string): Entry[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim().replace(/^[-*•]\s+/, ""))
    .filter(Boolean)
    .slice(0, 100)
    .map((line) => {
      let source: string | undefined;
      try {
        if (
          /^https:\/\/[^\s]+$/i.test(line) &&
          new URL(line).protocol === "https:"
        )
          source = line;
      } catch {}
      return {
        id: uid(),
        day: 0,
        title: source
          ? "Saved link — " + new URL(source).hostname
          : line.slice(0, 180),
        time: "",
        address: "",
        ...(source ? { note: line } : {}),
        idea: {
          category: "Other",
          priority: "Interested",
          ...(source ? { source } : {}),
        },
      };
    });
}
export function suggestDays(t: Trip): { items: Entry[]; leftovers: Entry[] } {
  const length = days(t);
  const transferDays = new Set(
    t.stops
      .slice(0, -1)
      .map(
        (_, index) =>
          1 + t.stops.slice(0, index + 1).reduce((sum, s) => sum + s.nights, 0),
      ),
  );
  const matchesDay = (i: Entry, day: number) => {
    const e = experienceFor(i),
      city = dayList(t)[day - 1];
    return Boolean(
      e &&
      (normalize(e.city) === normalize(city) ||
        (t.stops.length === 1 &&
          normalize(city) === normalize(t.country) &&
          e.city === guideFor(t.country)?.city)) &&
      !transferDays.has(day) &&
      !t.items.some((a) => a.day === day && fixed(a)),
    );
  };
  const candidates = t.items.filter(
    (i) =>
      !i.day &&
      !fixed(i) &&
      i.idea?.priority !== "Maybe" &&
      !experienceFor(i)?.review,
  );
  const ordered = [...candidates].sort(
    (a, b) =>
      Number(b.idea?.priority === "Must do") -
      Number(a.idea?.priority === "Must do"),
  );
  const assignments = new Map<string, number>();
  const loads = Array.from(
    { length: length + 1 },
    (_, day) => t.items.filter((i) => i.day === day).length,
  );
  const clusters = new Map<number, string>();
  for (const i of t.items.filter((i) => i.day)) {
    const c = experienceFor(i)?.cluster;
    if (c) clusters.set(i.day, c);
  }
  function capacity(i: Entry, day: number) {
    const planned = [
      ...t.items.filter((e) => e.day === day || assignments.get(e.id) === day),
      i,
    ];
    return (
      planned.reduce((sum, e) => sum + (e.durationMinutes || 0), 0) <= 1440
    );
  }
  function place(i: Entry, day: number) {
    assignments.set(i.id, day);
    loads[day]++;
    const cluster = experienceFor(i)?.cluster;
    if (cluster) clusters.set(day, cluster);
  }
  for (const i of ordered.filter(
    (i) => experienceFor(i)?.weekday !== undefined,
  )) {
    if (!t.date) continue;
    const weekday = experienceFor(i)!.weekday;
    const day = Array.from({ length }, (_, k) => k + 1).find(
      (d) =>
        new Date(dayAt(t.date, d - 1) + "T12:00Z").getUTCDay() === weekday &&
        matchesDay(i, d) &&
        capacity(i, d) &&
        loads[d] < 3 &&
        (!clusters.has(d) || clusters.get(d) === experienceFor(i)?.cluster),
    );
    if (day) place(i, day);
  }
  for (const i of ordered.filter(
    (i) => experienceFor(i)?.weekday === undefined,
  )) {
    const e = experienceFor(i);
    // Island transport and adventures need confirmation. Keep them in the shortlist.
    if (!e || e.cluster === "Ilha Grande" || ["hang", "heli"].includes(e.id))
      continue;
    const cluster = e?.cluster;
    const available = Array.from({ length }, (_, k) => k + 1).filter(
      (d) =>
        matchesDay(i, d) &&
        capacity(i, d) &&
        loads[d] < 3 &&
        (!clusters.has(d) || clusters.get(d) === cluster),
    );
    const same = available.find((d) => cluster && clusters.get(d) === cluster);
    const day = same ?? available.find((d) => !loads[d]);
    if (day) place(i, day);
  }
  return {
    items: t.items.map((i) =>
      assignments.has(i.id) ? { ...i, day: assignments.get(i.id)! } : i,
    ),
    leftovers: t.items.filter((i) => !i.day && !assignments.has(i.id)),
  };
}
