import type { GroupPerson } from "./traveller-model.ts";

export const PHOTO_LIMIT = 16000;
export type RemotePhoto = {
  id: string;
  photo: string | null;
  revision: number;
};
export type PhotoRecord = RemotePhoto & {
  pending?: boolean;
  conflict?: RemotePhoto;
};

export const photoId = (person: GroupPerson) =>
  person.self ? "self" : person.id;
export const photoRecord = (records: PhotoRecord[], person: GroupPerson) =>
  records.find((record) => record.id === photoId(person)) ??
  (!person.self && person.subject
    ? records.find((record) => record.id === "atlas:" + person.subject)
    : undefined);

export function validPhoto(photo: unknown): photo is string | null {
  return (
    photo === null ||
    (typeof photo === "string" &&
      photo.length <= PHOTO_LIMIT &&
      /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(photo))
  );
}

export function validRemotePhoto(value: unknown): value is RemotePhoto {
  if (!value || typeof value !== "object") return false;
  const photo = value as RemotePhoto;
  return (
    typeof photo.id === "string" &&
    (/^[A-Za-z0-9_-]{1,120}$/.test(photo.id) ||
      /^atlas:user_[a-zA-Z0-9]{1,80}$/.test(photo.id)) &&
    validPhoto(photo.photo) &&
    Number.isSafeInteger(photo.revision) &&
    photo.revision >= 0
  );
}

export function readPhotos(raw: unknown): PhotoRecord[] {
  if (raw === undefined) return [];
  if (
    !Array.isArray(raw) ||
    !raw.every((value: unknown) => {
      if (!validRemotePhoto(value)) return false;
      const record = value as PhotoRecord;
      return (
        (record.pending === undefined || typeof record.pending === "boolean") &&
        (record.conflict === undefined ||
          (validRemotePhoto(record.conflict) &&
            record.conflict.id === record.id))
      );
    }) ||
    new Set(raw.map((p) => p.id)).size !== raw.length
  )
    throw Error("Profile photos need recovery.");
  return raw;
}

export function putPhoto(records: PhotoRecord[], entry: PhotoRecord) {
  return [...records.filter((record) => record.id !== entry.id), entry];
}

function reconcilePhoto(local: PhotoRecord, remote: RemotePhoto): PhotoRecord {
  if (!local.pending || local.photo === remote.photo) return remote;
  if (local.revision === remote.revision)
    return { ...local, conflict: undefined };
  return { ...local, conflict: remote };
}

export function reconcilePhotos(local: PhotoRecord[], remote: RemotePhoto[]) {
  const result = remote.map((record) => {
    const before = local.find((photo) => photo.id === record.id);
    return before ? reconcilePhoto(before, record) : record;
  });
  for (const photo of local) {
    if (photo.pending && !remote.some((record) => record.id === photo.id))
      result.push(
        reconcilePhoto(photo, { id: photo.id, photo: null, revision: 0 }),
      );
  }
  return result;
}
