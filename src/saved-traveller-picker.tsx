import { useState } from "react";
import { Check, Plus } from "lucide-react";
import { Face } from "./traveller-face";
import type { SavedTraveller } from "./saved-traveller-model";

export function SavedTravellerPicker({
  people,
  remaining,
  busy,
  getPhoto,
  add,
  back,
}: {
  people: SavedTraveller[];
  remaining: number;
  busy: boolean;
  getPhoto: (person: SavedTraveller) => string | null | undefined;
  add: (people: SavedTraveller[]) => void;
  back: () => void;
}) {
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const choices = people.filter((person) => selected.includes(person.id));
  const filtered = people.filter((person) =>
    person.name.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()),
  );
  const selectedVisible = filtered.every((person) =>
    selected.includes(person.id),
  );
  const selectable = new Set([
    ...choices.map((person) => person.id),
    ...filtered.map((person) => person.id),
  ]);
  return (
    <div className="saved-traveller-picker">
      <p className="traveller-intro">
        Add saved travellers and their profile photos to this trip. Invitations
        and plan access are managed separately for each trip.
      </p>
      {people.length > 5 && (
        <label className="saved-traveller-search">
          Find a traveller
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by name"
          />
        </label>
      )}
      {filtered.length > 1 && (
        <div className="saved-traveller-selection">
          <small>{choices.length} selected</small>
          <button
            type="button"
            className="blue"
            disabled={busy || (!selectedVisible && selectable.size > remaining)}
            onClick={() =>
              setSelected(
                selectedVisible
                  ? selected.filter(
                      (id) => !filtered.some((person) => person.id === id),
                    )
                  : [...selectable],
              )
            }
          >
            {selectedVisible ? "Clear selection" : "Select all"}
          </button>
        </div>
      )}
      <ul className="saved-traveller-options">
        {filtered.map((person, index) => {
          const chosen = selected.includes(person.id);
          return (
            <li key={person.id}>
              <label className="saved-traveller-option">
                <Face
                  person={{ ...person, listed: true }}
                  index={index}
                  photo={getPhoto(person)}
                />
                <b>{person.name}</b>
                <input
                  type="checkbox"
                  checked={chosen}
                  aria-label={"Select " + person.name}
                  disabled={busy || (!chosen && choices.length >= remaining)}
                  onChange={() =>
                    setSelected((ids) =>
                      chosen
                        ? ids.filter((id) => id !== person.id)
                        : [...ids, person.id],
                    )
                  }
                />
                <span className="saved-traveller-check" aria-hidden="true">
                  {chosen && <Check />}
                </span>
              </label>
            </li>
          );
        })}
      </ul>
      {!filtered.length && (
        <p className="traveller-help">
          {people.length
            ? "No travellers match your search."
            : "You have no other saved travellers yet."}
        </p>
      )}
      <button
        className="primary"
        disabled={busy || !choices.length || choices.length > remaining}
        onClick={() => add(choices)}
      >
        <Plus />{" "}
        {busy
          ? "Adding travellers…"
          : choices.length
            ? "Add " +
              choices.length +
              (choices.length === 1 ? " traveller" : " travellers")
            : "Add selected travellers"}
      </button>
      <button
        className="blue traveller-secondary"
        disabled={busy}
        onClick={back}
      >
        Back to group
      </button>
    </div>
  );
}
