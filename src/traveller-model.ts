import type { Traveller } from "./domain.ts";

export type PlanRole = "owner" | "editor" | "viewer";
export type PlanMember = { subject: string; role: Exclude<PlanRole, "owner"> };
export type SharedGroup = {
  shared: true;
  role: PlanRole;
  owner: string;
  members: PlanMember[];
  pending: PlanMember[];
  travellers: Traveller[];
  revision: number;
  previousRevision: number;
};
export type Group = SharedGroup | { shared: false };
export type GroupPerson = Traveller & {
  self?: boolean;
  access?: PlanRole;
  pending?: boolean;
  listed: boolean;
};

export const sameRoster = (a: Traveller[], b: Traveller[]) =>
  a.length === b.length &&
  a.every((person, index) => {
    const other = b[index];
    return (
      person.id === other.id &&
      person.name === other.name &&
      person.subject === other.subject
    );
  });

// The organiser has an implicit owner row until they choose a shared name.
export function withOwnerTraveller(
  roster: Traveller[],
  subject: string,
  name: string,
  id: string,
): Traveller[] {
  const existing = roster.find((person) => person.subject === subject);
  if (existing)
    return roster.map((person) =>
      person.id === existing.id ? { ...person, name } : person,
    );
  if (roster.length >= 50) return roster;
  return [{ id, name, subject }, ...roster];
}

export function groupPeople(
  roster: Traveller[],
  account: string,
  group?: Group,
): GroupPerson[] {
  const shared = group?.shared ? group : undefined;
  const people: GroupPerson[] = roster.map((person) => ({
    ...person,
    listed: true,
  }));
  function include(
    subject: string,
    access: PlanRole | undefined,
    pending = false,
  ) {
    const existing = people.find((person) => person.subject === subject);
    const self = subject === account;
    if (existing) {
      Object.assign(existing, { access, pending, self });
      return;
    }
    people.push({
      id: "atlas:" + subject,
      name: self
        ? "You"
        : access === "owner"
          ? "Trip owner"
          : "Atlas traveller",
      subject,
      access,
      pending,
      self,
      listed: false,
    });
  }
  if (shared) {
    include(shared.owner, "owner");
    for (const member of shared.members) include(member.subject, member.role);
    for (const member of shared.pending)
      include(member.subject, undefined, true);
  } else {
    const self = people.find(
      (person) => person.subject && person.subject === account,
    );
    if (self) self.self = true;
    else people.unshift({ id: "self", name: "You", self: true, listed: false });
  }
  return people.sort(
    (a, b) =>
      Number(Boolean(b.self)) - Number(Boolean(a.self)) ||
      Number(b.access === "owner") - Number(a.access === "owner"),
  );
}

export function initials(name: string, self = false) {
  if (self) return "Y";
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => Array.from(word)[0] || "")
    .join("")
    .toLocaleUpperCase();
}
