import {
  fixed,
  entryKind,
  dayList,
  ordered,
  current,
  type Trip,
  type Entry,
} from "./domain.ts";

export type StartChoice = "flexible" | "planned";
export function startTrip(trip: Trip, choice: StartChoice): Trip {
  return choice === "planned"
    ? trip
    : {
        ...trip,
        items: trip.items.map((i) =>
          fixed(i) ? i : { ...i, day: 0, anchorId: undefined },
        ),
      };
}
export function stayIndex(trip: Trip, day: number) {
  let end = 0;
  return trip.stops.findIndex((stop, index) => {
    end += stop.nights + Number(index === trip.stops.length - 1);
    return day <= end;
  });
}
export function areaFor(trip: Trip, day: number) {
  const stay = trip.stops[stayIndex(trip, day)];
  const first = ordered(trip, day)[0];
  const arrival =
    first && entryKind(first) === "flight" && /^arriv/i.test(first.title)
      ? first.address
      : undefined;
  return (
    trip.dayOrigins?.[day] ||
    arrival ||
    stay?.origin ||
    stay?.name ||
    dayList(trip)[day - 1] ||
    trip.title
  );
}
export function minutes(time: string) {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}
export type Estimate = {
  minutes: number;
  bufferMinutes?: number;
  mode: "walk" | "drive" | "boat";
  source: string;
};
export type EstimateSource = (from: string, to: string) => Estimate | undefined;
export function fitRoute(
  origin: string,
  start: number,
  visits: Entry[],
  anchor: Entry | undefined,
  estimate: EstimateSource,
) {
  let total = 0,
    from = origin;
  let arrivalKnown = true;
  const unknown: string[] = [];
  const legs: {
    entryId: string;
    from: string;
    to: string;
    estimate?: Estimate;
    arrival?: number;
  }[] = [];
  for (const i of [
    ...visits.filter((i) => !i.done),
    ...(anchor ? [anchor] : []),
  ]) {
    const leg = estimate(from, i.title);
    if (leg) total += leg.minutes + (leg.bufferMinutes || 0);
    else {
      unknown.push("Journey to " + i.title);
      arrivalKnown = false;
    }
    legs.push({
      entryId: i.id,
      from,
      to: i.title,
      estimate: leg,
      arrival: arrivalKnown ? start + total : undefined,
    });
    if (i !== anchor) {
      if (i.durationMinutes !== undefined) total += i.durationMinutes;
      else {
        unknown.push("Visit duration for " + i.title);
        arrivalKnown = false;
      }
    }
    from = i.title;
  }
  const end = anchor?.time ? minutes(anchor.time) : undefined;
  const remaining =
    end === undefined || unknown.length ? undefined : end - start - total;
  const knownConflict = end !== undefined && start + total > end;
  return {
    legs,
    total,
    remaining,
    unknown,
    status: knownConflict
      ? "conflict"
      : unknown.length || end === undefined
        ? "unknown"
        : "fits",
  };
}
export function moveFlexible(
  trip: Trip,
  id: string,
  day: number,
  anchorId?: string,
): Trip {
  return {
    ...trip,
    items: trip.items.map((i) =>
      i.id === id && !fixed(i)
        ? {
            ...i,
            day,
            anchorId: day ? anchorId : undefined,
            idea: i.idea ? { ...i.idea, bookmarked: true } : undefined,
          }
        : i,
    ),
  };
}
export function clearInvalidAnchors(trip: Trip): Trip {
  return {
    ...trip,
    items: trip.items.map((i) =>
      i.anchorId &&
      (!i.day ||
        i.time ||
        i.locked ||
        !trip.items.some(
          (a) => a.id === i.anchorId && a.day === i.day && !!a.time,
        ))
        ? { ...i, anchorId: undefined }
        : i,
    ),
  };
}
export function estimateFrom(trip: Trip): EstimateSource {
  return (from, to) =>
    trip.journeyEstimates?.find((e) => e.from === from && e.to === to)
      ?.estimate;
}
export function previewStart(trip: Trip, day: number, now = new Date()) {
  const explicit = trip.dayStarts?.[day];
  const date = new Intl.DateTimeFormat("sv-SE", {
    timeZone: trip.zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  const dayDate =
    trip.date &&
    new Date(Date.parse(trip.date) + (day - 1) * 86400000)
      .toISOString()
      .slice(0, 10);
  if (dayDate === date) {
    const local = new Intl.DateTimeFormat("en-GB", {
      timeZone: trip.zone,
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).format(now);
    return Math.max(minutes(local), explicit ? minutes(explicit) : 0);
  }
  return explicit ? minutes(explicit) : undefined;
}

export function intervalFit(
  trip: Trip,
  day: number,
  anchorId: string,
  candidate?: Entry,
  now?: Date,
) {
  const sequence = ordered(trip, day);
  const anchor = sequence.find((i) => i.id === anchorId && i.time && !i.done);
  if (!anchor || (anchor.zone && anchor.zone !== trip.zone)) return undefined;
  const earlier = sequence.slice(0, sequence.indexOf(anchor));
  const previous = earlier.filter((i) => i.time || i.done).at(-1);
  let start = previewStart(trip, day, now);
  let origin = areaFor(trip, day);
  if (previous) {
    if (previous.zone && previous.zone !== trip.zone) return undefined;
    origin = previous.title;
    if (previous.time && previous.durationMinutes !== undefined) {
      const end = minutes(previous.time) + previous.durationMinutes;
      start = start === undefined ? end : Math.max(start, end);
    } else if (!previous.done || current(trip, now) !== day) start = undefined;
  }
  if (start === undefined) return undefined;
  const visits = sequence.filter(
    (i) => i.anchorId === anchor.id && !i.done && i.id !== candidate?.id,
  );
  if (candidate) visits.push(candidate);
  const result = fitRoute(origin, start, visits, anchor, estimateFrom(trip));
  return { ...result, origin, start, anchor, visits };
}
export function dayMatch(trip: Trip, day: number, city: string) {
  return (
    dayList(trip)[day - 1]?.toLocaleLowerCase() === city.toLocaleLowerCase()
  );
}
