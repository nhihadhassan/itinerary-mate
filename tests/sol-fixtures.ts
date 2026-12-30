import { dayAt, today, type Trip } from "../src/domain.ts";
import { emptyDetails, type TravelDetails } from "../src/overview-model.ts";

export function overviewFixtures() {
  const now = today("America/Sao_Paulo");
  const dates = [dayAt(now, 5), dayAt(now, -3), "", dayAt(now, -30)];
  const labels = ["upcoming", "active", "undated", "past"];
  const trip: Trip = {
    id: "sol",
    title: "Brazil · Rio & Ilha Grande",
    country: "Brazil",
    style: "Custom",
    season: "",
    zone: "America/Sao_Paulo",
    date: "",
    pace: "Balanced",
    interests: [],
    ideas: [],
    stops: [
      { name: "Rio de Janeiro", nights: 6 },
      { name: "Ilha Grande", nights: 4 },
      { name: "Rio de Janeiro", nights: 1 },
    ],
    items: [
      {
        id: "flight",
        day: 1,
        title: "Flight to Rio",
        address: "",
        time: "18:10",
        locked: true,
      },
      {
        id: "beach",
        day: 2,
        title: "Copacabana Beach",
        address: "Praia de Copacabana, Rio de Janeiro",
        time: "",
      },
      {
        id: "christ",
        day: 3,
        title: "Christ the Redeemer",
        address: "Cristo Redentor, Corcovado, Rio de Janeiro",
        time: "09:00",
        idea: { guideId: "christ", category: "Landmarks", priority: "Must do" },
      },
      {
        id: "parque",
        day: 3,
        title: "Parque Lage",
        address: "Parque Lage, Jardim Botânico, Rio de Janeiro",
        time: "",
      },
      {
        id: "sugarloaf",
        day: 4,
        title: "Sugarloaf Mountain",
        address: "Pão de Açúcar, Urca, Rio de Janeiro",
        time: "16:00",
        idea: {
          guideId: "sugarloaf",
          category: "Landmarks",
          priority: "Must do",
        },
      },
      {
        id: "selaron",
        day: 5,
        title: "Selarón Steps",
        address: "Escadaria Selarón, Rio de Janeiro",
        time: "",
      },
      {
        id: "ipanema",
        day: 6,
        title: "Ipanema Beach",
        address: "Praia de Ipanema, Rio de Janeiro",
        time: "",
      },
      {
        id: "island",
        day: 8,
        title: "Lopes Mendes Beach",
        address: "Praia de Lopes Mendes, Ilha Grande",
        time: "",
        idea: { guideId: "lopes", category: "Beaches", priority: "Must do" },
      },
      {
        id: "return",
        day: 12,
        title: "Return flight",
        address: "",
        time: "08:30",
        locked: true,
      },
    ],
  };
  const trips = labels.map((label, i) => ({
    ...trip,
    id: "sol-" + label,
    date: dates[i],
    items: trip.items.map((e) => ({
      ...e,
      done: label === "past" || (label === "active" && e.day < 4),
    })),
  }));
  const details = trips.map((t, i): TravelDetails => ({
    ...emptyDetails(),
    budget: 3200,
    scope: "Per traveller",
    costs: [
      {
        id: "1",
        label: "Flights",
        category: "Flights",
        currency: "CAD",
        planned: 1080,
        actual: 1080,
        paid: true,
        booking: "flight",
      },
      {
        id: "2",
        label: "Stays",
        category: "Accommodation",
        currency: "CAD",
        planned: 990,
        actual: i === 3 ? 990 : 650,
        paid: true,
      },
      {
        id: "3",
        label: "Transfers",
        category: "Transfers & tours",
        currency: "CAD",
        planned: 330,
        actual: i === 3 ? 420 : 120,
        paid: false,
      },
      {
        id: "4",
        label: "Meals",
        category: "Food & other",
        currency: "CAD",
        planned: 250,
        actual: i === 3 ? 380 : 90,
        paid: false,
      },
    ],
    flights: [
      {
        id: "f1",
        carrier: "Air Transat",
        from: "Montréal YUL",
        to: "Rio GIG",
        departure: t.date ? t.date + "T18:10" : "",
        arrival: t.date ? dayAt(t.date, 1) + "T06:05" : "",
        departureZone: "America/Toronto",
        arrivalZone: "America/Sao_Paulo",
        booking: "flight",
        leg: "Outbound",
      },
    ],
    packing: [
      { id: "p1", name: "Travel documents", packed: true },
      { id: "p2", name: "Power adapter", packed: true },
      { id: "p3", name: "Sunscreen", packed: false },
      { id: "p4", name: "Swimwear", packed: false },
    ],
  }));
  return { trips, details };
}
