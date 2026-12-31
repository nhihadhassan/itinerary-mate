import { useState } from "react";
import { Camera, ImagePlus } from "lucide-react";
import { Face } from "./traveller-face";
import { makeTravellerPhoto } from "./traveller-photo-image";
import { photoId, photoRecord } from "./traveller-photo-model";
import type { GroupPerson } from "./traveller-model";
import type { useTravellerPhotos } from "./traveller-photo-store";

export function TravellerPhotoEditor({
  person,
  index,
  photos,
  back,
}: {
  person: GroupPerson;
  index: number;
  photos: ReturnType<typeof useTravellerPhotos>;
  back: () => void;
}) {
  const record = photoRecord(photos.records, person);
  const [draft, setDraft] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const label = person.self ? "Your photo" : person.name + "’s photo";
  async function save(value: string | null) {
    setBusy(true);
    setError("");
    const saved = await photos.save(record?.id ?? photoId(person), value);
    setBusy(false);
    if (saved) back();
    else setError("Could not save the photo. Please try again.");
  }
  async function resolve(useLocal: boolean) {
    if (!record) return;
    setBusy(true);
    setError("");
    const resolved = await photos.resolve(record.id, useLocal);
    setBusy(false);
    if (resolved) back();
    else setError("Could not resolve the photo. Please try again.");
  }
  return (
    <div className="traveller-photo-editor">
      <div className="traveller-photo-preview">
        <Face person={person} index={index} photo={draft ?? record?.photo} />
        <span className="traveller-photo-preview-icon">
          <Camera aria-hidden="true" />
        </span>
      </div>
      <b className="traveller-photo-name">{label}</b>
      <p className="traveller-help">
        Choose a photo from your device. Atlas crops it to a square and saves a
        compact thumbnail privately with your account.
      </p>
      {error && (
        <p role="alert" className="traveller-error">
          {error}
        </p>
      )}
      {record?.conflict && (
        <div className="traveller-sync-note">
          <small>This photo changed on another device.</small>
          <div className="traveller-photo-conflict">
            <div>
              <Face person={person} index={index} photo={record.photo} />
              <small>This device</small>
            </div>
            <div>
              <Face
                person={person}
                index={index}
                photo={record.conflict.photo}
              />
              <small>Other device</small>
            </div>
          </div>
          <div className="actions">
            <button
              className="blue"
              disabled={busy}
              onClick={() => void resolve(true)}
            >
              Keep this photo
            </button>
            <button
              className="blue"
              disabled={busy}
              onClick={() => void resolve(false)}
            >
              Use synced photo
            </button>
          </div>
        </div>
      )}
      <form
        className="traveller-photo-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (draft && !busy) void save(draft);
        }}
      >
        <label className="traveller-photo-choose">
          <ImagePlus aria-hidden="true" />
          <span>
            {busy
              ? "Preparing photo…"
              : draft
                ? "Choose a different photo"
                : "Choose photo"}
          </span>
          <input
            type="file"
            aria-label="Choose photo"
            accept="image/*"
            disabled={busy || !photos.ready}
            onChange={async (event) => {
              const file = event.target.files?.[0];
              if (!file) return;
              event.target.value = "";
              setBusy(true);
              setError("");
              try {
                setDraft(await makeTravellerPhoto(file));
              } catch (error) {
                setError(
                  error instanceof Error
                    ? error.message
                    : "Could not open the photo.",
                );
              } finally {
                setBusy(false);
              }
            }}
          />
        </label>
        <button className="primary" disabled={busy || !draft || !photos.ready}>
          Save photo
        </button>
        {record?.photo && (
          <button
            type="button"
            className="blue"
            disabled={busy}
            onClick={() => void save(null)}
          >
            Remove photo
          </button>
        )}
        <button
          type="button"
          className="blue traveller-secondary"
          disabled={busy}
          onClick={back}
        >
          Back to group
        </button>
      </form>
    </div>
  );
}
