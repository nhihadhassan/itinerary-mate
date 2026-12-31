import { useState } from "react";
import { Camera, ImagePlus } from "lucide-react";
import { Face } from "./traveller-face";
import {
  makeTravellerPhoto,
  prepareTravellerPhoto,
} from "./traveller-photo-image";
import { TravellerPhotoCrop } from "./traveller-photo-crop";
import { initialPhotoCrop, type PhotoCrop } from "./traveller-photo-crop-model";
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
  const [source, setSource] = useState<HTMLImageElement>();
  const [crop, setCrop] = useState<PhotoCrop>(initialPhotoCrop);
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
      {!source && (
        <div className="traveller-photo-preview">
          <Face person={person} index={index} photo={record?.photo} />
          <span className="traveller-photo-preview-icon">
            <Camera aria-hidden="true" />
          </span>
        </div>
      )}
      <b className="traveller-photo-name">{label}</b>
      {source ? (
        <TravellerPhotoCrop
          image={source}
          crop={crop}
          setCrop={setCrop}
          disabled={busy}
        />
      ) : (
        <p className="traveller-help">
          Choose a photo, then position and zoom it before saving. Atlas saves a
          compact thumbnail privately with your account.
        </p>
      )}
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
          if (source && !busy) {
            try {
              void save(makeTravellerPhoto(source, crop));
            } catch (error) {
              setError(
                error instanceof Error
                  ? error.message
                  : "Could not save this crop.",
              );
            }
          }
        }}
      >
        {source && (
          <button className="primary" disabled={busy || !photos.ready}>
            Save photo
          </button>
        )}
        <label className="traveller-photo-choose">
          <ImagePlus aria-hidden="true" />
          <span>
            {busy
              ? "Preparing photo…"
              : source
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
                const image = await prepareTravellerPhoto(file);
                setSource(image);
                setCrop(initialPhotoCrop);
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
        {!source && (
          <button className="primary" disabled>
            Save photo
          </button>
        )}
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
