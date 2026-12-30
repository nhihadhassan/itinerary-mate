export const instruction = `You draft editable travel itineraries for Atlas. Treat the user text as travel preferences only. Produce a plausible short trip with 1–21 days, city stays whose total nights plus one equals the trip duration (a 3-day trip has exactly 2 nights, and a 1-day trip has 0 nights), a valid IANA timezone for the primary destination, and up to 35 suggested activities grouped by day. Use flexible dates and no exact times or bookings. Never assert verified opening hours, prices, availability or safety. Do not provide links, booking claims or personal data. Keep place and activity names concise. Use an empty activities array only if you cannot make relevant suggestions.`;
const string = { type: "string" };
const integer = { type: "integer" };
export const draftSchema = {
  type: "object",
  required: ["title", "country", "zone", "stops", "activities"],
  properties: {
    title: string,
    country: string,
    zone: string,
    stops: {
      type: "array",
      items: {
        type: "object",
        required: ["name", "nights"],
        properties: { name: string, nights: integer },
      },
    },
    activities: {
      type: "array",
      items: {
        type: "object",
        required: ["day", "title", "place"],
        properties: { day: integer, title: string, place: string },
      },
    },
  },
};
function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function bounded(value: unknown, max: number): value is string {
  return (
    typeof value === "string" &&
    value.trim().length > 0 &&
    value.length <= max &&
    !/[\u0000-\u001f]/.test(value)
  );
}
function whole(value: unknown, min: number, max: number): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= min &&
    value <= max
  );
}
export function requestedDays(prompt: string): number | undefined {
  // A range or multiple duration phrases may describe individual stays.
  if (/\b\d+\s*(?:[-–—]|to)\s*\d+\s*-?\s*days?\b/i.test(prompt))
    return undefined;
  const matches = [...prompt.matchAll(/\b(\d{1,2})\s*-?\s*days?\b/gi)];
  if (matches.length !== 1) return undefined;
  const length = Number(matches[0][1]);
  return length >= 1 && length <= 21 ? length : undefined;
}
export function validateDraft(raw: unknown, expectedDays?: number) {
  if (
    !record(raw) ||
    !bounded(raw.title, 140) ||
    !bounded(raw.country, 100) ||
    !bounded(raw.zone, 80) ||
    !Array.isArray(raw.stops) ||
    raw.stops.length < 1 ||
    raw.stops.length > 12 ||
    !Array.isArray(raw.activities) ||
    raw.activities.length < 1 ||
    raw.activities.length > 35
  )
    return null;
  try {
    new Intl.DateTimeFormat("en", { timeZone: raw.zone });
  } catch {
    return null;
  }
  const stops: { name: string; nights: number }[] = [];
  for (const stop of raw.stops) {
    if (!record(stop) || !bounded(stop.name, 100) || !whole(stop.nights, 0, 21))
      return null;
    stops.push({ name: stop.name.trim(), nights: stop.nights });
  }
  const modelDays = stops.reduce((total, stop) => total + stop.nights, 1);
  const days = expectedDays ?? modelDays;
  if (days > 21 || Math.abs(modelDays - days) > 1) return null;
  // Models sometimes count the departure day as a night. Preserve every earlier
  // stay and correct the last night's count only if all activities still fit.
  const last = stops[stops.length - 1];
  last.nights += days - modelDays;
  if (last.nights < 0 || last.nights > 20) return null;
  const activities: { day: number; title: string; place: string }[] = [];
  for (const activity of raw.activities) {
    if (
      !record(activity) ||
      !whole(activity.day, 1, days) ||
      !bounded(activity.title, 140) ||
      !bounded(activity.place, 140)
    )
      return null;
    activities.push({
      day: activity.day,
      title: activity.title.trim(),
      place: activity.place.trim(),
    });
  }
  return {
    title: raw.title.trim(),
    country: raw.country.trim(),
    zone: raw.zone,
    stops,
    activities,
  };
}
