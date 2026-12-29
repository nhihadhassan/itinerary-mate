import type { Trip } from "../tripTypes";

const MAX_TRIP_DAYS = 366;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Returns why a stored or imported trip cannot be rendered safely, or null if it can. */
export function tripProblem(value: unknown): string | null {
  if (!isRecord(value)) return "it is not a trip object";
  for (const key of ["activities", "flights", "hotels", "attachments"]) {
    const list = value[key];
    if (!Array.isArray(list)) return `"${key}" must be a list`;
    if (!list.every(isRecord)) return `"${key}" has an entry that is not an object`;
  }
  for (const [index, activity] of (value.activities as Record<string, unknown>[]).entries()) {
    const at = `card ${index + 1}`;
    for (const key of ["id", "title", "city"]) {
      if (typeof activity[key] !== "string") return `${at} is missing "${key}"`;
    }
    const day = activity.day;
    if (!Number.isInteger(day) || (day as number) < 1 || (day as number) > MAX_TRIP_DAYS) return `${at} has an invalid day`;
    if (activity.attachmentIds !== undefined && !Array.isArray(activity.attachmentIds)) return `${at} has invalid attachments`;
    for (const key of ["estimatedCost", "costLocal", "costCad"]) {
      if (activity[key] !== undefined && !Number.isFinite(activity[key])) return `${at} has an invalid cost`;
    }
  }
  return null;
}

/** Fills the optional collections a hand-written backup may leave out. */
export function normalizeImportedTrip(trip: Trip): Trip {
  return {
    ...trip,
    activities: trip.activities.map((activity) => ({
      ...activity,
      attachmentIds: activity.attachmentIds ?? [],
      notes: activity.notes ?? "",
      description: activity.description ?? "",
      duration: activity.duration ?? "",
      googleMapsQuery: activity.googleMapsQuery ?? "",
      estimatedCost: activity.estimatedCost ?? 0,
      imageUrl: activity.imageUrl ?? "",
    })),
  };
}

/** Repairs values an older build could have saved, before the trip is validated. */
export function repairStoredTrip<T>(value: T): T {
  if (!isRecord(value) || !Array.isArray(value.activities)) return value;
  return {
    ...value,
    activities: value.activities.map((activity: unknown) => {
      if (!isRecord(activity)) return activity;
      const next: Record<string, unknown> = { ...activity };
      next.day = Math.min(MAX_TRIP_DAYS, Math.max(1, Math.round(Number(next.day)) || 1));
      for (const key of ["estimatedCost", "costLocal", "costCad"]) {
        if (next[key] !== undefined && !Number.isFinite(next[key])) next[key] = 0;
      }
      return next;
    }),
  } as T;
}
