import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  ArrowRight,
  Camera,
  Copy,
  MoreHorizontal,
  Plus,
  UserPlus,
  UsersRound,
} from "lucide-react";
import { Sheet, useAtlas } from "./context";
import { Face } from "./traveller-face";
import { TravellerPhotoEditor } from "./traveller-photo-editor";
import {
  directoryProfile,
  photoId,
  photoRecord,
  readPhotos,
  type PhotoRecord,
} from "./traveller-photo-model";
import { db } from "./store";
import {
  reusableTravellers,
  sameTraveller,
  type SavedTraveller,
} from "./saved-traveller-model";
import { SavedTravellerPicker } from "./saved-traveller-picker";
import { useTravellerPhotos } from "./traveller-photo-store";
import { uid, type Traveller, type Trip } from "./domain";
import {
  groupPeople,
  sameRoster,
  type Group,
  type GroupPerson,
  type SharedGroup,
} from "./traveller-model";

const noTravellers: Traveller[] = [];
const atlasId = /^user_[a-zA-Z0-9]{1,80}$/;
const tripId = /^[a-f0-9-]{36}$/;
const roleText = {
  owner: "Owner",
  editor: "Can edit",
  viewer: "Can view",
} as const;

export function Travellers({ trip }: { trip: Trip }) {
  const { account, personalCall, update, toast, data } = useAtlas();
  const photos = useTravellerPhotos(trip.id);
  const directory = useTravellerPhotos(
    trip.id === "sample" ? "sample" : "saved-travellers",
    true,
  );
  const [cachedPhotos, setCachedPhotos] = useState<{
    account: string;
    records: Record<string, PhotoRecord>;
  }>({ account, records: {} });
  const [findingPhotos, setFindingPhotos] = useState(false);
  const callRef = useRef(personalCall);
  callRef.current = personalCall;
  const activeAccount = useRef(account);
  activeAccount.current = account;
  const connected = Boolean(personalCall && tripId.test(trip.id));
  const [group, setGroup] = useState<Group>();
  const [loading, setLoading] = useState(connected);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<
    "list" | "edit" | "invite" | "photo" | "saved"
  >("list");
  const [selected, setSelected] = useState<GroupPerson>();
  const [menu, setMenu] = useState<string>();
  const [name, setName] = useState("");
  const [subject, setSubject] = useState("");
  const [role, setRole] = useState<"viewer" | "editor">("viewer");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const readSequence = useRef(0);
  const shared = group?.shared ? group : undefined;
  const roster = trip.travellers ?? shared?.travellers ?? noTravellers;
  const people = groupPeople(roster, account, group);
  const savedPeople = reusableTravellers(
    directory.records,
    data.trips,
    roster,
    account,
  );
  const availableAvatars =
    cachedPhotos.account === account ? cachedPhotos.records : {};
  function profileFor(person: GroupPerson) {
    const existing = directoryProfile(directory.records, person);
    const fallbackId = photoId(person).replace(/^atlas:/, "atlas-");
    return {
      id: existing?.id ?? fallbackId,
      name: person.self ? "You" : (existing?.name ?? person.name),
      subject: person.subject ?? existing?.subject,
    };
  }
  function displayedPhoto(person: GroupPerson) {
    const profile = directoryProfile(directory.records, person);
    return profile?.photoSet || profile?.conflict
      ? profile
      : photoRecord(photos.records, person);
  }
  function savedPhoto(person: SavedTraveller) {
    return person.profile?.photoSet
      ? person.profile
      : availableAvatars[person.id];
  }
  async function remember(
    person: GroupPerson,
    seed = false,
    legacy?: PhotoRecord,
  ) {
    const profile = profileFor(person);
    return directory.saveProfile(
      {
        ...profile,
        name: person.self ? "You" : seed ? profile.name : person.name,
      },
      legacy && !directoryProfile(directory.records, person)?.photoSet
        ? legacy.photo
        : undefined,
      seed,
    );
  }
  const visibleFaces = people.length === 5 ? 5 : 4;
  const canEdit = shared?.role !== "viewer";
  const canInvite = !shared || shared.role === "owner";
  const divergent = Boolean(shared && !sameRoster(roster, shared.travellers));
  const otherAccess = shared
    ? shared.members.filter((member) => member.subject !== account).length +
      Number(shared.owner !== account)
    : 0;
  const names = people
    .slice(0, people.length > 4 ? 3 : 4)
    .map((person) => (person.self ? "You" : person.name.split(/\s+/)[0]));
  const summary =
    people.length > 4
      ? names.join(", ") + " +" + (people.length - 3)
      : names.length > 1
        ? names.slice(0, -1).join(", ") + " & " + names.at(-1)
        : names[0];

  async function refresh() {
    if (!connected || !callRef.current || activeAccount.current !== account)
      return;
    const request = ++readSequence.current;
    setLoading(true);
    setError("");
    try {
      const next: Group = await callRef.current("group_read", { pid: trip.id });
      if (activeAccount.current === account && request === readSequence.current)
        setGroup(next);
    } catch {
      if (
        activeAccount.current === account &&
        request === readSequence.current
      ) {
        setGroup(undefined);
        setError(
          "Plan access is unavailable. Your saved travellers are still here.",
        );
      }
    } finally {
      if (activeAccount.current === account && request === readSequence.current)
        setLoading(false);
    }
  }
  useEffect(() => {
    readSequence.current++;
    setGroup(undefined);
    setError("");
    if (connected) void refresh();
    else setLoading(false);
  }, [connected, trip.id, account]);

  function localRoster(next: Traveller[], remote?: SharedGroup) {
    if (activeAccount.current !== account) return;
    update((state) => ({
      trips: state.trips.map((value) =>
        value.id !== trip.id
          ? value
          : {
              ...value,
              travellers: next,
              ...(remote &&
              value.sync?.user === account &&
              value.sync.revision === remote.previousRevision
                ? { sync: { user: account, revision: remote.revision } }
                : {}),
            },
      ),
    }));
  }
  function acceptGroup(next: SharedGroup) {
    if (activeAccount.current !== account) return;
    readSequence.current++;
    setLoading(false);
    setGroup(next);
    localRoster(next.travellers, next);
  }
  async function run(action: () => Promise<void>) {
    if (running.current || activeAccount.current !== account) return;
    running.current = true;
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Could not update the group. Retry when online.",
      );
    } finally {
      running.current = false;
      setBusy(false);
    }
  }
  async function saveRoster(next: Traveller[]) {
    if (
      shared &&
      connected &&
      callRef.current &&
      !divergent &&
      navigator.onLine
    ) {
      // The server only changes the roster field; other users' itinerary edits are preserved.
      const result: SharedGroup = await callRef.current("group_roster", {
        pid: trip.id,
        base: shared.travellers,
        travellers: next,
      });
      acceptGroup(result);
    } else {
      localRoster(next);
    }
  }
  function openSaved() {
    setError("");
    setMode("saved");
    setFindingPhotos(true);
    const previousTrips = data.trips;
    void (async () => {
      try {
        const database = await db;
        const entries = await Promise.all(
          previousTrips.map(async (previous) => {
            try {
              return {
                trip: previous,
                photos: readPhotos(
                  await database.get(
                    "data",
                    "traveller-photos:" + account + ":" + previous.id,
                  ),
                ),
              };
            } catch {
              return { trip: previous, photos: [] };
            }
          }),
        );
        const ordered = entries.sort((a, b) =>
          b.trip.date.localeCompare(a.trip.date),
        );
        const previousSelf = ordered.flatMap((entry) =>
          entry.photos.filter((photo) => photo.id === "self"),
        )[0];
        if (
          previousSelf &&
          !directory.records.find((profile) => profile.id === "self")
            ?.photoSet &&
          activeAccount.current === account
        ) {
          await directory.saveProfile(
            { id: "self", name: "You" },
            previousSelf.photo,
            true,
          );
        }
        const records = Object.fromEntries(
          savedPeople.flatMap((person) => {
            if (person.profile?.photoSet) return [];
            for (const entry of ordered) {
              const previous = entry.trip.travellers?.find((p) =>
                sameTraveller(p, person),
              );
              if (!previous) continue;
              const record = photoRecord(entry.photos, {
                ...previous,
                listed: true,
              });
              if (record) return [[person.id, record] as const];
            }
            return [];
          }),
        );
        if (activeAccount.current === account)
          setCachedPhotos({ account, records });
      } catch {
        if (activeAccount.current === account)
          setError("Some offline profile photos could not be opened.");
      } finally {
        if (activeAccount.current === account) setFindingPhotos(false);
      }
    })();
  }
  function addSaved(selected: SavedTraveller[]) {
    if (
      !canEdit ||
      selected.some((person) =>
        roster.some((existing) => sameTraveller(existing, person)),
      ) ||
      roster.length + selected.length > 50
    )
      return;
    void run(async () => {
      const travellers = selected.map((person) => ({
        id: person.id,
        name: person.name,
        ...(person.subject ? { subject: person.subject } : {}),
      }));
      await saveRoster([...roster, ...travellers]);
      let saved = true;
      for (const person of selected) {
        if (
          !(await remember(
            { ...person, listed: true },
            true,
            savedPhoto(person),
          ))
        )
          saved = false;
      }
      back();
      toast(
        saved
          ? selected.length === 1
            ? "Saved traveller added"
            : selected.length + " saved travellers added"
          : "Travellers added. Some reusable photos could not be saved.",
      );
    });
  }
  function edit(person?: GroupPerson) {
    setSelected(person);
    setName(person?.name ?? "");
    setMenu(undefined);
    setError("");
    setMode("edit");
  }
  function openPhoto(person: GroupPerson) {
    setSelected(person);
    setMenu(undefined);
    setError("");
    setMode("photo");
  }
  function invite(person?: GroupPerson) {
    if (!shared && trip.id !== "sample") {
      setOpen(false);
      window.dispatchEvent(new CustomEvent("atlas:share-trip", { detail: trip.id }));
      return;
    }
    setSelected(person);
    setName(person?.name ?? "");
    setSubject(person?.subject ?? "");
    setRole("viewer");
    setCode("");
    setMenu(undefined);
    setError("");
    setMode("invite");
  }
  function back() {
    setMode("list");
    setSelected(undefined);
    setCode("");
    setError("");
  }
  function show() {
    back();
    setOpen(true);
    if (connected) void refresh();
  }
  function close() {
    if (busy) return;
    back();
    setOpen(false);
    setMenu(undefined);
  }
  function namedRoster(label: string, linked?: string) {
    const samePerson = selected?.listed
      ? roster.find((p) => p.id === selected.id)
      : linked
        ? roster.find((p) => p.subject === linked)
        : undefined;
    const person: Traveller = {
      id: samePerson?.id ?? uid(),
      name: label,
      ...(linked ? { subject: linked } : {}),
    };
    if (
      linked &&
      roster.some((p) => p.subject === linked && p.id !== person.id)
    )
      throw Error("This Atlas ID is already linked to another traveller.");
    if (!samePerson && roster.length >= 50)
      throw Error("This group already has 50 travellers.");
    return samePerson
      ? roster.map((p) => (p.id === person.id ? person : p))
      : [...roster, person];
  }
  function submitName(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const label = name.trim();
    if (!label || label.length > 100 || !canEdit) return;
    void run(async () => {
      const next = namedRoster(label, selected?.subject);
      const person = next.find((p) =>
        selected?.listed
          ? p.id === selected.id
          : !roster.some((old) => old.id === p.id),
      );
      await saveRoster(next);
      if (person)
        await remember(
          { ...person, listed: true },
          false,
          photoRecord(photos.records, { ...person, listed: true }),
        );
      back();
      toast(selected ? "Traveller updated" : "Traveller added");
    });
  }
  function remove(person: GroupPerson) {
    if (!person.listed || person.access || person.pending || !canEdit) return;
    if (!confirm("Remove " + person.name + " from this travel group?")) return;
    setMenu(undefined);
    void run(async () => {
      await saveRoster(roster.filter((p) => p.id !== person.id));
      const remembered = await remember(
        person,
        true,
        photoRecord(photos.records, person),
      );
      toast(
        remembered
          ? "Traveller removed from this trip"
          : "Traveller removed. Their reusable profile could not be saved.",
      );
    });
  }
  function changeRole(person: GroupPerson, next: "viewer" | "editor") {
    if (shared?.role !== "owner" || !person.subject || !callRef.current) return;
    setMenu(undefined);
    void run(async () => {
      const result: SharedGroup = await callRef.current!("group_role", {
        pid: trip.id,
        subject: person.subject,
        role: next,
      });
      setGroup(result);
      toast("Plan access updated");
    });
  }
  function revoke(person: GroupPerson) {
    if (shared?.role !== "owner" || !person.subject || !callRef.current) return;
    if (
      !confirm(
        person.pending
          ? "Cancel this invitation?"
          : "Revoke plan access for " +
              person.name +
              "? Their saved offline copies stay with them.",
      )
    )
      return;
    setMenu(undefined);
    void run(async () => {
      await callRef.current!("revoke", {
        pid: trip.id,
        payload: { subject: person.subject },
      });
      await refresh();
      toast(person.pending ? "Invitation cancelled" : "Plan access revoked");
    });
  }
  function submitInvite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const target = subject.trim();
    const label = name.trim();
    const rpc = callRef.current;
    if (
      !label ||
      label.length > 100 ||
      !atlasId.test(target) ||
      target === account ||
      !rpc ||
      !connected ||
      !group ||
      !canInvite ||
      divergent
    )
      return;
    if (shared?.members.some((person) => person.subject === target)) {
      setError("This traveller already has plan access.");
      return;
    }
    if (
      !shared &&
      !confirm(
        "Publish this shared copy of your plan, including traveller names and linked Atlas IDs, notes, addresses and starting areas? Personal travel details, tickets and archives stay private.",
      )
    )
      return;
    void run(async () => {
      const next = namedRoster(label, target);
      if (shared) {
        const result: SharedGroup = await rpc("group_roster", {
          pid: trip.id,
          base: shared.travellers,
          travellers: next,
        });
        acceptGroup(result);
      } else {
        if (trip.sync && trip.sync.user !== account)
          throw Error("This copy belongs to a different account.");
        const { sync, ...body } = trip;
        const result = await rpc("write", {
          pid: trip.id,
          base: 0,
          op: uid(),
          payload: { ...body, travellers: next },
        });
        if (result.conflict)
          throw Error(
            "The shared plan changed. Refresh plan access and retry.",
          );
        if (activeAccount.current !== account) throw Error("Sign in again.");
        update((state) => ({
          trips: state.trips.map((value) =>
            value.id === trip.id
              ? {
                  ...value,
                  travellers: next,
                  sync: { user: account, revision: result.revision },
                }
              : value,
          ),
        }));
      }
      const linkedTraveller = next.find((person) => person.subject === target);
      if (linkedTraveller) {
        await remember(
          { ...linkedTraveller, listed: true },
          false,
          photoRecord(photos.records, { ...linkedTraveller, listed: true }),
        );
      }
      // Preserve the roster even if the invitation fails (for example an unapproved recipient).
      if (activeAccount.current !== account) throw Error("Sign in again.");
      try {
        const invitation: string = await rpc("invite", {
          pid: trip.id,
          payload: { subject: target, role },
        });
        setCode(invitation);
      } catch {
        await refresh();
        throw Error(
          "Traveller saved. Could not create the invitation. Check their Atlas ID and that they have enabled sync, then retry.",
        );
      }
      await refresh();
    });
  }
  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      toast("Copied");
    } catch {
      toast("Select the code and copy it manually.");
    }
  }
  function publishGroup() {
    if (!shared || !canEdit || !callRef.current || !navigator.onLine) return;
    if (
      !confirm(
        "Replace the shared traveller list with the list saved on this device?",
      )
    )
      return;
    void run(async () => {
      const result: SharedGroup = await callRef.current!("group_roster", {
        pid: trip.id,
        base: shared.travellers,
        travellers: roster,
      });
      acceptGroup(result);
      toast("Shared group updated");
    });
  }

  if (trip.id === "sample") return null;
  return (
    <>
      <div className="traveller-strip">
        <div className="traveller-label">
          <b>Travellers</b>
          <small>
            {people.length} {people.length === 1 ? "person" : "people"}
          </small>
        </div>
        <div className="traveller-overview">
          <div className="traveller-faces">
            {people.slice(0, visibleFaces).map((person, index) => (
              <Face
                key={person.id}
                person={person}
                index={index}
                photo={displayedPhoto(person)?.photo}
              />
            ))}
            {people.length > visibleFaces && (
              <span
                className="traveller-face traveller-overflow"
                aria-hidden="true"
              >
                +{people.length - visibleFaces}
              </span>
            )}
          </div>
          <div className="traveller-summary">
            <b>{people.length === 1 ? "You" : summary}</b>
            <small>
              {shared
                ? otherAccess
                  ? otherAccess +
                    (otherAccess === 1 ? " other has" : " others have") +
                    " plan access"
                  : "Only you have plan access"
                : people.length === 1
                  ? "Add your travel companions"
                  : loading
                    ? "Checking plan access…"
                    : "Travel group"}
            </small>
          </div>
        </div>
        <button className="blue traveller-manage" onClick={show}>
          Manage group <ArrowRight />
        </button>
      </div>
      {open && (
        <Sheet
          key={mode + (code ? "-ready" : "")}
          title={
            mode === "saved"
              ? "Saved travellers"
              : mode === "photo"
                ? "Profile photo"
                : mode === "edit"
                  ? selected
                    ? "Edit traveller"
                    : "Add traveller"
                  : mode === "invite"
                    ? code
                      ? "Invitation ready"
                      : "Invite to plan"
                    : "Travellers"
          }
          close={close}
        >
          <div className="travellers-sheet">
            {error && (
              <p role="alert" className="traveller-error">
                {error}
              </p>
            )}
            {mode === "list" && (
              <>
                <p className="traveller-intro">
                  {people.length} {people.length === 1 ? "person" : "people"} ·
                  Everyone travelling on this trip. Choose who can access the
                  shared plan. Tap a traveller’s avatar to change their photo.
                </p>
                {(photos.failed || directory.failed) && (
                  <div className="traveller-error">
                    <p role="alert">Profile photos could not be opened.</p>
                    <button
                      className="blue"
                      onClick={() => {
                        photos.retryRead();
                        directory.retryRead();
                      }}
                    >
                      Retry photo load
                    </button>
                  </div>
                )}
                {(photos.status.includes("sync unavailable") ||
                  directory.status.includes("sync unavailable")) && (
                  <div className="traveller-sync-note">
                    <small>
                      Saved profiles are on this device · sync unavailable
                    </small>{" "}
                    <button
                      className="blue"
                      onClick={() => {
                        photos.retry();
                        directory.retry();
                      }}
                    >
                      Retry photo sync
                    </button>
                  </div>
                )}
                {directory.records.some((record) => record.photo) &&
                  directory.status === "Profile photos synced" && (
                    <small
                      role="status"
                      className="traveller-photo-sync-status"
                    >
                      Profile photos synced
                    </small>
                  )}
                {(photos.status === "Profile photos need review" ||
                  directory.status === "Profile photos need review") && (
                  <p className="traveller-sync-note">
                    Profile photos changed on another device. Tap the affected
                    avatar to review.
                  </p>
                )}
                {loading && <small role="status">Checking plan access…</small>}
                {connected && !loading && !group && (
                  <button className="blue" onClick={() => void refresh()}>
                    Retry plan access
                  </button>
                )}
                {divergent && (
                  <div className="traveller-sync-note">
                    <small>
                      The group saved here differs from the shared plan.
                    </small>
                    <div className="actions">
                      <button
                        className="blue"
                        disabled={busy}
                        onClick={() => {
                          if (
                            confirm(
                              "Use the shared traveller list on this device?",
                            )
                          )
                            localRoster(shared!.travellers);
                        }}
                      >
                        Use shared group
                      </button>
                      {canEdit && (
                        <button
                          className="blue"
                          disabled={busy}
                          onClick={publishGroup}
                        >
                          Publish group
                        </button>
                      )}
                    </div>
                  </div>
                )}
                <ul className="traveller-list">
                  {people.map((person, index) => (
                    <li key={person.id}>
                      <div className="traveller-person">
                        <button
                          type="button"
                          className="traveller-photo-button"
                          aria-label={
                            "Change photo for " +
                            (person.self ? "You" : person.name)
                          }
                          disabled={!directory.ready || busy}
                          onClick={() => openPhoto(person)}
                        >
                          <Face
                            person={person}
                            index={index}
                            photo={displayedPhoto(person)?.photo}
                          />
                          <span className="traveller-camera">
                            <Camera aria-hidden="true" />
                          </span>
                          {displayedPhoto(person)?.conflict && (
                            <span
                              className="traveller-photo-alert"
                              aria-label="Photo conflict"
                            >
                              !
                            </span>
                          )}
                        </button>
                        <div className="traveller-person-name">
                          <b>{person.self ? "You" : person.name}</b>
                          <small>
                            {person.access === "owner" ||
                            (person.self && !shared)
                              ? "Trip organiser"
                              : person.access
                                ? "Atlas member"
                                : person.pending
                                  ? "Invitation pending"
                                  : "Added to group"}
                          </small>
                        </div>
                        {person.access ? (
                          <span className="traveller-role">
                            {roleText[person.access]}
                          </span>
                        ) : person.pending ? (
                          <span className="traveller-role traveller-pending">
                            Invited
                          </span>
                        ) : person.self && !shared ? (
                          <span className="traveller-role">Owner</span>
                        ) : (
                          canInvite && (
                            <button
                              className="blue traveller-invite"
                              disabled={busy || loading}
                              onClick={() => invite(person)}
                            >
                              Invite
                            </button>
                          )
                        )}
                        {!person.self &&
                          ((canEdit && person.access !== "owner") ||
                            (shared?.role === "owner" &&
                              (person.access || person.pending))) && (
                            <button
                              className="traveller-options"
                              disabled={busy}
                              aria-label={"Options for " + person.name}
                              aria-expanded={menu === person.id}
                              onClick={() =>
                                setMenu(
                                  menu === person.id ? undefined : person.id,
                                )
                              }
                            >
                              <MoreHorizontal />
                            </button>
                          )}
                      </div>
                      {menu === person.id && (
                        <div className="traveller-menu">
                          {canEdit && person.access !== "owner" && (
                            <button
                              className="blue"
                              onClick={() => edit(person)}
                            >
                              Rename
                            </button>
                          )}
                          {shared?.role === "owner" &&
                            person.access &&
                            person.access !== "owner" && (
                              <button
                                className="blue"
                                onClick={() =>
                                  changeRole(
                                    person,
                                    person.access === "editor"
                                      ? "viewer"
                                      : "editor",
                                  )
                                }
                              >
                                {person.access === "editor"
                                  ? "Change to viewing"
                                  : "Change to editing"}
                              </button>
                            )}
                          {shared?.role === "owner" &&
                            (person.pending ||
                              (person.access && person.access !== "owner")) && (
                              <button
                                className="blue"
                                onClick={() => revoke(person)}
                              >
                                {person.pending
                                  ? "Cancel invitation"
                                  : "Revoke access"}
                              </button>
                            )}
                          {canEdit &&
                            person.listed &&
                            !person.access &&
                            !person.pending && (
                              <button onClick={() => remove(person)}>
                                Remove traveller
                              </button>
                            )}
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
                {canEdit && roster.length < 50 && (
                  <button
                    className="primary"
                    disabled={busy}
                    onClick={() => edit()}
                  >
                    <Plus /> Add traveller
                  </button>
                )}
                {canEdit && roster.length < 50 && (
                  <button
                    className="blue traveller-secondary"
                    disabled={busy}
                    onClick={openSaved}
                  >
                    <UsersRound /> Reuse travellers
                  </button>
                )}
                {canInvite && (
                  <button
                    className="blue traveller-secondary"
                    disabled={busy || loading}
                    onClick={() => invite()}
                  >
                    <UserPlus /> Invite someone to the plan
                  </button>
                )}
              </>
            )}
            {mode === "saved" && (
              <SavedTravellerPicker
                people={savedPeople}
                remaining={50 - roster.length}
                busy={busy || findingPhotos}
                getPhoto={(person) => savedPhoto(person)?.photo}
                add={addSaved}
                back={back}
              />
            )}
            {mode === "photo" && selected && (
              <TravellerPhotoEditor
                person={selected}
                index={Math.max(
                  0,
                  people.findIndex((p) => p.id === selected.id),
                )}
                record={displayedPhoto(selected)}
                ready={directory.ready}
                savePhoto={(value) =>
                  directory.saveProfile(profileFor(selected), value)
                }
                resolvePhoto={(useLocal) => {
                  const profile = directoryProfile(directory.records, selected);
                  const legacy = photoRecord(photos.records, selected);
                  return profile?.conflict
                    ? directory.resolve(profile.id, useLocal)
                    : legacy
                      ? photos.resolve(legacy.id, useLocal)
                      : Promise.resolve(false);
                }}
                back={back}
              />
            )}
            {mode === "edit" && (
              <form onSubmit={submitName} className="traveller-form">
                <p>
                  Add anyone travelling with you, even if they do not use Atlas.
                </p>
                <label>
                  Traveller name
                  <input
                    required
                    value={name}
                    maxLength={100}
                    placeholder="Full name"
                    onChange={(e) => setName(e.target.value)}
                    data-autofocus
                  />
                </label>
                <button
                  type="submit"
                  className="primary"
                  disabled={busy || !name.trim()}
                >
                  {busy
                    ? "Saving…"
                    : selected
                      ? "Save changes"
                      : "Add traveller"}
                </button>
                <button
                  type="button"
                  className="blue traveller-secondary"
                  disabled={busy}
                  onClick={back}
                >
                  Back to group
                </button>
              </form>
            )}
            {mode === "invite" &&
              (code ? (
                <div className="traveller-form">
                  <p>
                    Send this private code to {name}. It expires in 24 hours and
                    works only for their Atlas account.
                  </p>
                  <label>
                    Invitation code
                    <input
                      value={code}
                      readOnly
                      onFocus={(e) => e.target.select()}
                    />
                  </label>
                  <button className="primary" onClick={() => void copy(code)}>
                    <Copy /> Copy invitation code
                  </button>
                  <p className="traveller-help">
                    They can accept it from Account → Shared copies → Load
                    shared plans → Accept invitation.
                  </p>
                  <button className="blue traveller-secondary" onClick={back}>
                    Back to group
                  </button>
                </div>
              ) : (
                <form onSubmit={submitInvite} className="traveller-form">
                  {!connected ? (
                    <p>
                      Sign in and enable sync from Account before creating
                      invitations. Travellers can still be added without Atlas
                      access.
                    </p>
                  ) : (
                    <p>
                      Ask your traveller for their Atlas ID from Account →
                      Shared copies. They need an approved Atlas account with
                      sync enabled. Choose whether they can view or edit the
                      shared plan.
                    </p>
                  )}
                  {divergent && (
                    <p className="traveller-error">
                      Return to the group and resolve the shared traveller list
                      before inviting someone.
                    </p>
                  )}
                  {connected && !group && !loading && (
                    <button
                      type="button"
                      className="blue"
                      onClick={() => void refresh()}
                    >
                      Retry plan access
                    </button>
                  )}
                  <label>
                    Traveller name
                    <input
                      required
                      value={name}
                      maxLength={100}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Full name"
                    />
                  </label>
                  <label>
                    Recipient Atlas ID
                    <input
                      required
                      value={subject}
                      maxLength={85}
                      onChange={(e) => setSubject(e.target.value)}
                      placeholder="user_…"
                      autoComplete="off"
                      spellCheck={false}
                    />
                  </label>
                  {subject &&
                    (!atlasId.test(subject.trim()) ||
                      subject.trim() === account) && (
                      <small>Enter another person's Atlas ID.</small>
                    )}
                  <label>
                    Plan access
                    <select
                      value={role}
                      onChange={(e) =>
                        setRole(e.target.value as "viewer" | "editor")
                      }
                    >
                      <option value="viewer">Can view</option>
                      <option value="editor">Can edit</option>
                    </select>
                  </label>
                  <button
                    className="primary"
                    disabled={
                      busy ||
                      !connected ||
                      !group ||
                      loading ||
                      divergent ||
                      !name.trim() ||
                      !atlasId.test(subject.trim()) ||
                      subject.trim() === account
                    }
                  >
                    {busy ? "Creating…" : "Create invitation"}
                  </button>
                  <button
                    type="button"
                    className="blue traveller-secondary"
                    disabled={busy}
                    onClick={back}
                  >
                    Back to group
                  </button>
                </form>
              ))}
          </div>
        </Sheet>
      )}
    </>
  );
}
