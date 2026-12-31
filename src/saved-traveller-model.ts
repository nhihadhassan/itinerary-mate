import type { Traveller, Trip } from "./domain.ts";
import type { PhotoRecord } from "./traveller-photo-model.ts";

export type SavedTraveller = Traveller & { profile?: PhotoRecord };

export function sameTraveller(a: Traveller, b: Traveller) {
  return (
    a.id === b.id || Boolean(a.subject && b.subject && a.subject === b.subject)
  );
}

// IDs are stable across trips. A linked Atlas ID also identifies the same
// person. Identical display names alone are never treated as a match.
export function reusableTravellers(
  profiles: PhotoRecord[],
  trips: Trip[],
  current: Traveller[],
  account: string,
): SavedTraveller[] {
  const result: SavedTraveller[] = [];
  const eligible = (person: Traveller) =>
    person.id !== "self" &&
    person.subject !== account &&
    !current.some((existing) => sameTraveller(existing, person));
  const add = (person: SavedTraveller) => {
    if (
      eligible(person) &&
      !result.some((existing) => sameTraveller(existing, person))
    )
      result.push(person);
  };
  for (const profile of [...profiles].sort(
    (a, b) => Number(Boolean(b.photo)) - Number(Boolean(a.photo)),
  )) {
    if (profile.name)
      add({
        id: profile.id,
        name: profile.name,
        subject: profile.subject,
        profile,
      });
  }
  for (const trip of [...trips].sort((a, b) => b.date.localeCompare(a.date))) {
    for (const person of trip.travellers ?? []) add(person);
  }
  return result.sort((a, b) => a.name.localeCompare(b.name));
}
