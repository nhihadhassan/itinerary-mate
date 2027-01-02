import { ImageOff } from "lucide-react";
import { useState } from "react";
import type { Entry } from "./domain";
import { experienceFor } from "./guides";
import catalogue from "./experience-photos.json";

export type ExperiencePhoto = {
  path: string;
  source: string;
  title: string;
  author: string;
  license: string;
  licenseUrl: string;
  caption: string;
  context: boolean;
};

const photos: Record<string, ExperiencePhoto> = catalogue;

export function photoFor(id?: string): ExperiencePhoto | undefined {
  return id ? photos[id] : undefined;
}
export function entryPhoto(entry: Entry) {
  return photoFor(experienceFor(entry)?.id) || entry.photoRef;
}

export function PlacePhoto({
  photo, title, className = "", thumbnail = false,
}: {
  photo?: ExperiencePhoto;
  title: string;
  className?: string;
  thumbnail?: boolean;
}) {
  const [unavailable, setUnavailable] = useState<string>();
  const image = photo && unavailable !== photo.path;
  return <div className={"place-photo " + className}>
    {image ? <img src={photo.path} alt={thumbnail ? "" : photo.caption || title}
      loading="lazy" decoding="async" onError={()=>setUnavailable(photo.path)}/>
      : <div className="place-photo-empty"><ImageOff/><span>{thumbnail ? "" : "Photo unavailable"}</span></div>}
    {image && photo.context && !thumbnail && <span className="photo-context">Related photo</span>}
  </div>;
}

export function PhotoCredit({photo}: {photo: ExperiencePhoto}) {
  return <div className="photo-credit">
    {photo.context && <p>{photo.caption}</p>}
    <small>Photo by {photo.author} · <a href={photo.source} target="_blank" rel="noreferrer">Wikimedia Commons</a>
      {" · "}{photo.licenseUrl ? <a href={photo.licenseUrl} target="_blank" rel="noreferrer">{photo.license}</a> : photo.license}
      {photo.path.startsWith("/") && " · Resized for Atlas"}
    </small>
  </div>;
}
