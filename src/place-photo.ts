import { distanceMeters } from "./route-math.ts";
import type { Point } from "./guides";

export type PlacePhotoRef = {
  path: string;
  source: string;
  title: string;
  author: string;
  license: string;
  licenseUrl: string;
  caption: string;
  context: false;
};

export function validPlacePhoto(value: unknown): value is PlacePhotoRef {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const p = value as PlacePhotoRef;
  const keys = [
    "path",
    "source",
    "title",
    "author",
    "license",
    "licenseUrl",
    "caption",
    "context",
  ];
  if (Object.keys(p).some((k) => !keys.includes(k)) || p.context !== false)
    return false;
  if (
    ![
      p.path,
      p.source,
      p.title,
      p.author,
      p.license,
      p.licenseUrl,
      p.caption,
    ].every((v) => typeof v === "string" && v.length <= 2000)
  )
    return false;
  return (
    /^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\//.test(p.path) &&
    /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/.test(p.source) &&
    /^https:\/\/creativecommons\.org\/(licenses|publicdomain)\//.test(
      p.licenseUrl,
    ) &&
    /^(CC BY|CC BY-SA|CC0|Public domain)/i.test(p.license) &&
    !!p.author.trim()
  );
}

const clean = (value: unknown) => {
  if (typeof value !== "string") return "";
  const doc = new DOMParser().parseFromString(value, "text/html");
  return (doc.body.textContent || "").trim().slice(0, 500);
};

// Only show a free Commons image when the exact article has nearby coordinates.
// An absent or ambiguous match leaves the existing photo placeholder.
export async function findPlacePhoto(
  title: string,
  point: Point,
  signal: AbortSignal,
): Promise<PlacePhotoRef | undefined> {
  if (!navigator.onLine) return;
  const get = async (host: string, params: Record<string, string>) => {
    const url = new URL("https://" + host + "/w/api.php");
    url.search = new URLSearchParams({
      action: "query",
      format: "json",
      formatversion: "2",
      origin: "*",
      ...params,
    }).toString();
    const response = await fetch(url, {
      signal,
      credentials: "omit",
      referrerPolicy: "no-referrer",
    });
    if (!response.ok) return;
    return response.json();
  };
  const article = await get("en.wikipedia.org", {
    titles: title,
    redirects: "1",
    prop: "coordinates|pageimages|pageprops",
    piprop: "name",
    pilicense: "free",
  });
  const page = article?.query?.pages?.[0];
  const coordinate = page?.coordinates?.[0];
  if (
    !page?.pageimage ||
    page.pageprops?.disambiguation !== undefined ||
    !Number.isFinite(coordinate?.lon) ||
    !Number.isFinite(coordinate?.lat) ||
    distanceMeters(point, [coordinate.lon, coordinate.lat]) > 500
  )
    return;
  const commons = await get("commons.wikimedia.org", {
    titles: "File:" + page.pageimage,
    prop: "imageinfo",
    iiprop: "url|mime|extmetadata",
    iiurlwidth: "640",
  });
  const info = commons?.query?.pages?.[0]?.imageinfo?.[0];
  if (!info || !["image/jpeg", "image/png", "image/webp"].includes(info.mime))
    return;
  const meta = info.extmetadata;
  const photo: PlacePhotoRef = {
    path: info.thumburl,
    source: info.descriptionurl,
    title: page.pageimage.slice(0, 500),
    author: clean(meta?.Artist?.value),
    license: clean(meta?.LicenseShortName?.value),
    licenseUrl:
      typeof meta?.LicenseUrl?.value === "string"
        ? meta.LicenseUrl.value.replace(
            /^http:\/\/creativecommons[.]org\//,
            "https://creativecommons.org/",
          )
        : "",
    caption: title,
    context: false,
  };
  return validPlacePhoto(photo) ? photo : undefined;
}
