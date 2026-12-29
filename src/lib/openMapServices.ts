export interface OpenPlaceSearchResult {
  name: string;
  address: string;
  city?: string;
  country?: string;
  latitude: number;
  longitude: number;
  osmType?: string;
  osmClass?: string;
}

const REQUEST_TIMEOUT_MS = 8000;

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T | null> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      ...init,
      signal: controller.signal,
      headers: {
        "Accept-Language": "en",
        ...(init?.headers || {}),
      },
    });
    if (!response.ok) return null;
    return (await response.json()) as T;
  } catch {
    return null;
  } finally {
    window.clearTimeout(timeout);
  }
}

export async function searchOpenPlaces(query: string, bias?: { latitude: number; longitude: number }) {
  const trimmed = query.trim();
  if (trimmed.length < 3) return [];
  const biasParams = bias ? `&lat=${bias.latitude.toFixed(4)}&lon=${bias.longitude.toFixed(4)}` : "";
  const photon = await fetchJson<{ features?: Array<{ geometry: { coordinates: [number, number] }; properties?: Record<string, string> }> }>(
    `https://photon.komoot.io/api/?q=${encodeURIComponent(trimmed)}&limit=8&lang=en${biasParams}`,
  );
  if (!photon) return null;
  return (photon.features || []).map((feature) => {
    const properties = feature.properties || {};
    const [longitude, latitude] = feature.geometry.coordinates;
    const addressParts = [
      properties.name,
      properties.street,
      properties.city || properties.town || properties.village,
      properties.state,
      properties.country,
    ].filter(Boolean);
    return {
      name: properties.name || trimmed,
      address: addressParts.join(", "),
      city: properties.city || properties.town || properties.village,
      country: properties.country,
      latitude,
      longitude,
      osmType: properties.osm_value,
      osmClass: properties.osm_key,
    } satisfies OpenPlaceSearchResult;
  });
}
