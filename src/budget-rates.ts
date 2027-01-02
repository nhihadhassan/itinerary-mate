// Bank of Canada Valet daily indicative rates. Only currency codes and a date
// are used; nothing from the trip is sent to the service.
type Observation = Record<string, unknown> & { d: string };
type DailyRates = { fetched: string; observations: Observation[] };
let fetching: Promise<DailyRates | undefined> | undefined;
const cacheKey = "atlas-budget-rates-v1";
const day = () => new Date().toISOString().slice(0, 10);

async function rates(): Promise<DailyRates | undefined> {
  try {
    const cached = JSON.parse(
      localStorage.getItem(cacheKey) || "null",
    ) as DailyRates | null;
    if (
      cached &&
      (cached.fetched === day() || !navigator.onLine) &&
      Array.isArray(cached.observations)
    )
      return cached;
  } catch {}
  if (!navigator.onLine) return;
  if (fetching) return fetching;
  fetching = (async () => {
    try {
      const response = await fetch(
        "https://www.bankofcanada.ca/valet/observations/group/FX_RATES_DAILY/json?recent=1",
        {
          signal: AbortSignal.timeout(5000),
          credentials: "omit",
          referrerPolicy: "no-referrer",
        },
      );
      if (!response.ok) return;
      const data = await response.json();
      if (!Array.isArray(data.observations)) return;
      const result = { fetched: day(), observations: data.observations };
      try {
        localStorage.setItem(cacheKey, JSON.stringify(result));
      } catch {}
      return result;
    } catch {
      return;
    } finally {
      fetching = undefined;
    }
  })();
  return fetching;
}

export async function indicativeRate(
  from: string,
  to: string,
): Promise<{ currency: string; rate: number; observed: string } | undefined> {
  if (from === to) return;
  const data = await rates();
  if (!data) return;
  const latest = [...data.observations]
    .filter(
      (row) => typeof row?.d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(row.d),
    )
    .sort((a, b) => b.d.localeCompare(a.d))[0];
  // Avoid historic or discontinued currencies and stale holiday/outage data.
  if (
    !latest ||
    day() < latest.d ||
    Date.now() - Date.parse(latest.d) > 8 * 86400000
  )
    return;
  const cad = (code: string) =>
    code === "CAD"
      ? 1
      : Number((latest["FX" + code + "CAD"] as { v?: string } | undefined)?.v);
  const rate = cad(from) / cad(to);
  return Number.isFinite(rate) && rate > 0
    ? { currency: to, rate, observed: latest.d }
    : undefined;
}
