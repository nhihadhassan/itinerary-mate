import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import {
  ArrowDown,
  ArrowUp,
  Calendar,
  Car,
  ChevronDown,
  Clock,
  DollarSign,
  MapPin,
  Paperclip,
  Pencil,
  Plus,
  Search,
  StickyNote,
  Footprints,
  Check,
  MoreHorizontal,
} from "lucide-react";
import { Sheet, useAtlas } from "./context";
import {
  dayList,
  entryKind,
  fixed,
  normalize,
  ordered,
  clock,
  type Entry,
  type Trip,
} from "./domain";
import { cityPoint, entryLocation } from "./map-locations";
import { guides, type Experience } from "./guides";
import { entryPhoto, PlacePhoto, PhotoCredit } from "./experience-photos";
import {
  searchPlaces,
  lookupRequest,
  useMapGeocoding,
  type PlaceMatch,
} from "./geocoding";
import { distanceMeters } from "./route-math";
import {
  inferMode,
  routeLegs,
  routeKey,
  useNetworkRoutes,
} from "./network-routes";
import { db, saveTicket, ticketFile } from "./store";
import {
  priceLabel,
  priceSuggestion,
  validStopPrice,
  type StopPrice,
} from "./stop-price";
import { useTravelDetails } from "./overview-store";
import { findPlacePhoto, type PlacePhotoRef } from "./place-photo";
import { indicativeRate } from "./budget-rates";

type Candidate = {
  title: string;
  address: string;
  category: string;
  point?: [number, number];
  approximate?: boolean;
  guide?: Experience;
};
const guideCandidate = (e: Experience): Candidate => ({
  title: e.title,
  address: e.address,
  category: e.kind || e.category,
  point: e.point,
  guide: e,
});
const matchCandidate = (e: PlaceMatch): Candidate => e;

function Optional({
  icon,
  label,
  summary,
  children,
  open = false,
}: {
  icon: ReactNode;
  label: string;
  summary?: string;
  children: ReactNode;
  open?: boolean;
}) {
  return (
    <details className="stop-option" open={open || undefined}>
      <summary>
        {icon}
        <b>{label}</b>
        <small>{summary || "Optional"}</small>
        <ChevronDown />
      </summary>
      <div className="stop-option-content">{children}</div>
    </details>
  );
}

function candidateEntry(c: Candidate, entry: Entry): Entry {
  return {
    ...entry,
    title: c.title,
    address: c.address,
    coordinates: c.point,
    photoRef: undefined,
    locationPrecision: c.point
      ? c.approximate
        ? "approximate"
        : undefined
      : undefined,
    idea: {
      ...entry.idea,
      guideId: c.guide?.id,
      category: c.category,
      priority: entry.idea?.priority || "Interested",
      source: c.guide?.source,
      bookmarked: entry.idea?.bookmarked || !entry.day,
    },
  };
}

// Prefer the routing provider's estimated duration; older cached paths and
// manually drawn paths use average-speed estimates from geometry.
export function StopJourney({
  trip,
  from,
  to,
  detailed = false,
  onMode,
}: {
  trip: Trip;
  from?: Entry;
  to: Entry;
  detailed?: boolean;
  onMode?: (mode: "walk" | "drive") => void;
}) {
  const fromRequest = from && lookupRequest(from, trip);
  const toRequest = from && lookupRequest(to, trip);
  const geocoded = useMapGeocoding(
    [fromRequest, toRequest].flatMap((r) => (r ? [r] : [])),
    !detailed && localStorage.getItem("atlas-automatic-addresses") !== "off",
    0,
  );
  const resolved = (
    entry: Entry,
    request: ReturnType<typeof lookupRequest>,
  ) => {
    const match = request && geocoded[request.key]?.match;
    return match && match.precision !== "street"
      ? match
      : entryLocation(entry, trip);
  };
  const start = from && resolved(from, fromRequest);
  const end = resolved(to, toRequest);
  const known =
    from &&
    trip.journeyEstimates?.find(
      (e) => e.from === from.title && e.to === to.title,
    )?.estimate;
  const points =
    start &&
    end &&
    !start.city &&
    !end.city &&
    from?.locationPrecision !== "approximate" &&
    to.locationPrecision !== "approximate";
  const defaultMode = points
    ? inferMode(
        { id: from!.id, title: from!.title, point: start.point },
        { id: to.id, title: to.title, point: end.point },
        "",
        known?.mode,
      )
    : "drive";
  const mode = to.incomingMode || known?.mode || defaultMode;
  const supported = mode === "walk" || mode === "drive";
  const legs =
    points && supported
      ? routeLegs(
          [
            { id: from!.id, title: from!.title, point: start.point },
            { id: to.id, title: to.title, point: end.point },
          ],
          () => mode,
        ).map((leg) => ({
          ...leg,
          savedPath: trip.mapPaths?.find(
            (p) =>
              p.fromId === leg.from.id &&
              p.toId === leg.to.id &&
              p.mode === mode,
          ),
        }))
      : [];
  const results = useNetworkRoutes(
    legs,
    localStorage.getItem("atlas-network-routes") !== "off",
  );
  if (!from || entryKind(from) === "task" || entryKind(to) === "task")
    return null;
  const leg = legs[0];
  const result = leg && results[routeKey(leg)];
  const line = leg?.savedPath?.points || result?.points;
  const km =
    result?.distanceMeters !== undefined && !leg?.savedPath
      ? result.distanceMeters / 1000
      : line
        ? line
            .slice(1)
            .reduce((sum, p, i) => sum + distanceMeters(line[i], p), 0) / 1000
        : undefined;
  const minutes =
    known && known.mode === mode
      ? known.minutes
      : result?.durationSeconds !== undefined && !leg?.savedPath
        ? Math.max(1, Math.round(result.durationSeconds / 60))
        : km !== undefined
          ? Math.max(1, Math.round((km / (mode === "walk" ? 4.5 : 28)) * 60))
          : undefined;
  const nearby = points && distanceMeters(start.point, end.point) < 12;
  return (
    <div className={"stop-journey" + (detailed ? " stop-journey-preview" : "")}>
      {mode === "walk" ? <Footprints /> : <Car />}
      <div>
        <b>
          {nearby
            ? "Same location"
            : minutes !== undefined
              ? `${minutes} min${km !== undefined ? " · " + km.toFixed(1) + " km" : ""}`
              : result?.status === "pending"
                ? "Calculating route…"
                : "Travel time unavailable"}
        </b>
        {detailed && (
          <small>
            After {from.title}
            {minutes !== undefined
              ? known && known.mode === mode
                ? " · Saved estimate"
                : " · Approx. route time"
              : ""}
          </small>
        )}
        {!detailed && minutes !== undefined && !known && (
          <small>Estimated</small>
        )}
      </div>
      {onMode ? (
        <select
          aria-label={"Travel mode to " + to.title}
          value={mode}
          onChange={(e) => onMode?.(e.target.value as "walk" | "drive")}
        >
          {!supported && (
            <option value={mode} disabled>
              {mode === "boat"
                ? "Boat"
                : mode === "rail"
                  ? "Rail"
                  : "Cable car"}
            </option>
          )}
          <option value="drive">Drive</option>
          <option value="walk">Walk</option>
        </select>
      ) : (
        <small>
          {mode === "walk"
            ? "Walk"
            : mode === "drive"
              ? "Drive"
              : mode === "rail"
                ? "Rail"
                : mode === "boat"
                  ? "Boat"
                  : "Cable car"}
        </small>
      )}
      {!detailed && supported && (
        <a
          target="_blank"
          rel="noreferrer"
          href={`https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(from.address || from.title)}&destination=${encodeURIComponent(to.address || to.title)}&travelmode=${mode === "walk" ? "walking" : "driving"}`}
        >
          Directions
        </a>
      )}
    </div>
  );
}

function PriceFields({
  price,
  setPrice,
  trip,
  category,
  budgetCurrency,
}: {
  price?: StopPrice;
  setPrice: (value?: StopPrice) => void;
  trip: Trip;
  category: string;
  budgetCurrency: string;
}) {
  const suggestion = priceSuggestion(trip.country, category);
  const [kind, setKind] = useState<StopPrice["kind"] | "unknown">(
    price?.kind || "unknown",
  );
  const [currency, setCurrency] = useState(
    price?.currency || suggestion?.currency || budgetCurrency,
  );
  const [basis, setBasis] = useState<StopPrice["basis"]>(
    price?.basis || "person",
  );
  const [people, setPeople] = useState(
    String(price?.people || trip.travellers?.length || 1),
  );
  const [min, setMin] = useState(
    price?.min === undefined ? "" : String(price.min),
  );
  const [max, setMax] = useState(
    price?.max === undefined ? "" : String(price.max),
  );
  const [amount, setAmount] = useState(
    price?.amount === undefined ? "" : String(price.amount),
  );
  const [rate, setRate] = useState(
    price?.conversion ? String(price.conversion.rate) : "",
  );
  const [rateCurrency, setRateCurrency] = useState(
    price?.conversion?.currency || budgetCurrency,
  );
  const [observed, setObserved] = useState(price?.conversion?.observed);
  useEffect(() => {
    if (
      kind === "unknown" ||
      kind === "free" ||
      currency === budgetCurrency ||
      (rate && rateCurrency === budgetCurrency)
    )
      return;
    let active = true;
    void indicativeRate(currency, budgetCurrency).then((result) => {
      if (active && result) {
        setRateCurrency(result.currency);
        setRate(String(result.rate));
        setObserved(result.observed);
      }
    });
    return () => {
      active = false;
    };
  }, [currency, budgetCurrency, kind, rate, rateCurrency]);
  function choose(next: typeof kind) {
    setKind(next);
    if (next === "estimate" && suggestion && !min && !max) {
      setCurrency(suggestion.currency);
      setMin(String(suggestion.min));
      setMax(String(suggestion.max));
    }
  }
  useEffect(() => {
    if (kind === "unknown") {
      setPrice(undefined);
      return;
    }
    const value: StopPrice = {
      kind,
      currency,
      basis: kind === "free" ? "group" : basis,
      people: kind === "free" || basis === "group" ? 1 : Number(people),
      ...(kind === "estimate"
        ? {
            min: min === "" ? undefined : Number(min),
            max: max === "" ? undefined : Number(max),
          }
        : {}),
      ...(kind === "confirmed"
        ? { amount: amount === "" ? undefined : Number(amount) }
        : {}),
      ...(kind !== "free" && rate && currency !== rateCurrency
        ? {
            conversion: {
              currency: rateCurrency,
              rate: Number(rate),
              observed,
            },
          }
        : {}),
    };
    // Keep incomplete drafts out of the saved entry, but block form submit.
    setPrice(value);
  }, [
    kind,
    currency,
    basis,
    people,
    min,
    max,
    amount,
    rate,
    rateCurrency,
    observed,
  ]);
  const changeCurrency = (value: string) => {
    if (value !== currency) {
      setMin("");
      setMax("");
      setAmount("");
    }
    setCurrency(value);
    setRate("");
    setObserved(undefined);
    setRateCurrency(budgetCurrency);
  };
  return (
    <>
      <label>
        Price status
        <select
          value={kind}
          onChange={(e) => choose(e.target.value as typeof kind)}
        >
          <option value="unknown">Unknown / no cost added</option>
          <option value="estimate">Estimated range</option>
          <option value="confirmed">Confirmed price</option>
          <option value="free">Free</option>
        </select>
      </label>
      {kind !== "unknown" && kind !== "free" && (
        <>
          <div className="stop-field-grid">
            <label>
              Currency
              <select
                aria-label="Currency"
                value={currency}
                onChange={(e) => changeCurrency(e.target.value)}
              >
                {[
                  ...new Set([
                    currency,
                    budgetCurrency,
                    ...Intl.supportedValuesOf("currency"),
                  ]),
                ].map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <label>
              Price is for
              <select
                aria-label="Price is for"
                value={basis}
                onChange={(e) => setBasis(e.target.value as StopPrice["basis"])}
              >
                <option value="person">Per person</option>
                <option value="group">Whole group</option>
              </select>
            </label>
          </div>
          {basis === "person" && (
            <label>
              Number of people
              <input
                type="number"
                min="1"
                max="1000"
                required
                value={people}
                onChange={(e) => setPeople(e.target.value)}
              />
            </label>
          )}
          {kind === "estimate" ? (
            <>
              <div className="stop-field-grid">
                <label>
                  From
                  <input
                    type="number"
                    min="0"
                    max="100000000"
                    step="0.01"
                    required
                    value={min}
                    onChange={(e) => setMin(e.target.value)}
                  />
                </label>
                <label>
                  To
                  <input
                    type="number"
                    min={min || "0"}
                    max="100000000"
                    step="0.01"
                    required
                    value={max}
                    onChange={(e) => setMax(e.target.value)}
                  />
                </label>
              </div>
              {suggestion && (
                <p className="stop-hint">
                  Suggested planning allowance for this kind of place. Check
                  actual prices before booking.
                </p>
              )}
            </>
          ) : (
            <label>
              Confirmed amount
              <input
                type="number"
                min="0"
                max="100000000"
                step="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </label>
          )}
          {currency !== budgetCurrency && (
            <label>
              Optional budget exchange rate · 1 {currency} in {budgetCurrency}
              <input
                type="number"
                min="0.00000001"
                max="100000000"
                step="any"
                value={rateCurrency === budgetCurrency ? rate : ""}
                onChange={(e) => {
                  setRateCurrency(budgetCurrency);
                  setRate(e.target.value);
                  setObserved(undefined);
                }}
                placeholder="Enter a rate to include in budget total"
              />
              {observed && rateCurrency === budgetCurrency && (
                <small>
                  Indicative rate ·{" "}
                  <a
                    href="https://www.bankofcanada.ca/rates/exchange/"
                    target="_blank"
                    rel="noreferrer"
                  >
                    Bank of Canada
                  </a>{" "}
                  · {observed}
                </small>
              )}
            </label>
          )}
          <p className="stop-hint">
            Included in planned costs and visible to members of a shared
            itinerary. Record payments separately in your private budget.
            Published itineraries may also be viewed by the public.
          </p>
        </>
      )}
    </>
  );
}

export function StopEditor({
  trip,
  entry,
  sample,
  close,
  save,
  remove,
  reorder,
  externalSaving = false,
  canSave = true,
  externalError,
}: {
  trip: Trip;
  entry: Entry;
  sample: boolean;
  close: () => void;
  save: (entry: Entry) => void | Promise<void>;
  remove: () => void | Promise<void>;
  reorder?: (step: -1 | 1) => void;
  externalSaving?: boolean;
  canSave?: boolean;
  externalError?: string;
}) {
  const { toast } = useAtlas();
  const existing = trip.items.some((i) => i.id === entry.id);
  const [draft, setDraft] = useState(entry);
  const [searching, setSearching] = useState(
    !existing && !entry.title && !entry.locked,
  );
  const [query, setQuery] = useState("");
  const [remote, setRemote] = useState<Candidate[]>([]);
  const [status, setStatus] = useState("");
  const [manual, setManual] = useState(!entry.title);
  const titleField = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (manual && !searching) titleField.current?.focus();
  }, [manual, searching]);
  const [error, setError] = useState("");
  const [attachment, setAttachment] = useState<Blob>();
  const [pendingFile, setPendingFile] = useState<File>();
  const [removeFile, setRemoveFile] = useState(false);
  const [saving, setSaving] = useState(false);
  const request = useRef<AbortController | undefined>(undefined);
  const searchTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  const photoRequest = useRef<AbortController | undefined>(undefined);
  const pendingPhoto = useRef<
    | {
        title: string;
        address: string;
        result: Promise<PlacePhotoRef | undefined>;
      }
    | undefined
  >(undefined);
  const key = trip.id + "-" + entry.id;
  const details = useTravelDetails(sample ? "sample" : trip.id).details;
  const budgetCurrency = details?.currency || "CAD";
  useEffect(() => {
    if (!sample)
      db.then((d) => d.get("files", key))
        .then((v) => setAttachment(ticketFile(v)))
        .catch(() => toast("Attachment storage unavailable"));
    return () => {
      clearTimeout(searchTimer.current);
      request.current?.abort();
      photoRequest.current?.abort();
    };
  }, [key]);
  const area = dayList(trip)[draft.day - 1] || trip.country;
  const local = guides
    .filter((g) => normalize(g.country) === normalize(trip.country))
    .flatMap((g) => g.experiences)
    .sort(
      (a, b) =>
        Number(normalize(b.city) === normalize(area)) -
        Number(normalize(a.city) === normalize(area)),
    )
    .filter(
      (e) =>
        !query.trim() ||
        normalize(e.title + " " + e.address).includes(normalize(query)),
    )
    .map(guideCandidate)
    .slice(0, 6);
  const results = [
    ...local,
    ...remote.filter(
      (r) => !local.some((l) => normalize(l.title) === normalize(r.title)),
    ),
  ];
  const photo = entryPhoto(draft);
  const updated = {
    ...trip,
    items: existing
      ? trip.items.map((i) => (i.id === draft.id ? draft : i))
      : [...trip.items, draft],
  };
  const sequence = ordered(updated, draft.day).filter(
    (i) => entryKind(i) !== "task",
  );
  const position = sequence.findIndex((i) => i.id === draft.id);
  const previous = position > 0 ? sequence[position - 1] : undefined;
  function patch(value: Partial<Entry>) {
    setDraft((old) => ({ ...old, ...value }));
  }
  function pick(c: Candidate) {
    request.current?.abort();
    const next = candidateEntry(c, draft);
    if (!existing && !next.price) {
      const suggested = priceSuggestion(trip.country, c.category);
      if (suggested)
        next.price = {
          ...suggested,
          people: Math.max(1, trip.travellers?.length || 1),
        };
    }
    setDraft(next);
    photoRequest.current?.abort();
    pendingPhoto.current = undefined;
    if (c.point && !c.approximate && !entryPhoto(next)) {
      const controller = new AbortController();
      photoRequest.current = controller;
      const timer = setTimeout(() => controller.abort(), 8000);
      const result = findPlacePhoto(c.title, c.point, controller.signal)
        .then((photo) => {
          if (photo && !controller.signal.aborted) {
            setDraft((old) =>
              old.title === next.title && old.address === next.address
                ? { ...old, photoRef: photo }
                : old,
            );
          }
          return controller.signal.aborted ? undefined : photo;
        })
        .catch(() => undefined)
        .finally(() => clearTimeout(timer));
      pendingPhoto.current = {
        title: next.title,
        address: next.address,
        result,
      };
    }
    setSearching(false);
    setManual(false);
  }
  async function find(e?: FormEvent) {
    e?.preventDefault();
    clearTimeout(searchTimer.current);
    if (!query.trim()) return;
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setStatus("Searching nearby…");
    setRemote([]);
    try {
      const found = await searchPlaces(
        query.trim() + ", " + area + ", " + trip.country,
        cityPoint(area, trip.country),
        controller.signal,
      );
      if (controller.signal.aborted) return;
      setRemote(found.map(matchCandidate));
      setStatus(found.length ? "" : "No additional places found.");
    } catch {
      if (!controller.signal.aborted)
        setStatus(
          "Online search unavailable. Try a custom stop or a saved suggestion.",
        );
    }
  }
  useEffect(() => {
    if (!searching || query.trim().length < 3 || local.length) return;
    searchTimer.current = setTimeout(() => void find(), 750);
    return () => clearTimeout(searchTimer.current);
  }, [searching, query, area, local.length]);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!canSave || externalSaving || saving) return;
    const f = new FormData(e.currentTarget);
    const title = draft.title.trim();
    if (!title) {
      setError("Enter a place name.");
      return;
    }
    if (draft.price && !validStopPrice(draft.price)) {
      setError("Complete the cost fields with a valid range or amount.");
      return;
    }
    const day = draft.day;
    const time = draft.time;
    if (
      fixed(entry) &&
      (day !== entry.day || time !== entry.time) &&
      !confirm(
        "Change the date or time of this existing commitment? Verify any booking before saving.",
      )
    )
      return;
    const category = String(
      f.get("category") || draft.idea?.category || "Other",
    );
    const priority = (f.get("priority") ||
      draft.idea?.priority ||
      "Interested") as NonNullable<Entry["idea"]>["priority"];
    const next: Entry = {
      ...draft,
      title,
      note: String(f.get("note") || ""),
      locked: f.has("locked") || undefined,
      durationMinutes: f.get("duration")
        ? Number(f.get("duration"))
        : undefined,
      idea:
        draft.idea || !day || f.has("bookmark") || category !== "Other"
          ? {
              ...draft.idea,
              category,
              priority,
              source: String(f.get("source") || "") || undefined,
              bookmarked: !day || f.has("bookmark"),
            }
          : undefined,
      anchorId:
        time || f.has("locked") || day !== entry.day
          ? undefined
          : String(f.get("anchor") || "") || undefined,
    };
    setSaving(true);
    setError("");
    try {
      if (
        next.price &&
        next.price.kind !== "free" &&
        next.price.currency !== budgetCurrency &&
        !next.price.conversion
      ) {
        const conversion = await indicativeRate(
          next.price.currency,
          budgetCurrency,
        );
        if (conversion) next.price = { ...next.price, conversion };
      }
      const pending = pendingPhoto.current;
      if (
        !next.photoRef &&
        pending?.title === next.title &&
        pending.address === next.address
      )
        next.photoRef = await pending.result;
      if (!sample && pendingFile && !(await saveTicket(key, pendingFile))) {
        setError("Remove an attachment to stay under 25 MB.");
        return;
      }
      if (!sample && removeFile && !pendingFile)
        await (await db).delete("files", key);
      await save(next);
    } catch {
      setError("Attachment could not be saved. Please retry.");
    } finally {
      setSaving(false);
    }
  }
  const summary =
    draft.price && validStopPrice(draft.price)
      ? priceLabel(draft.price)
      : undefined;
  return (
    <Sheet
      title={existing ? "Edit stop" : "Add stop"}
      close={() => {
        if (!saving && !externalSaving) close();
      }}
      className="stop-editor"
    >
      {searching ? (
        <>
          <p className="stop-context">
            <Calendar />{" "}
            {draft.day ? "Day " + draft.day + " · " + area : "Saved places"}
          </p>
          <form className="stop-search" onSubmit={find}>
            <label className="stop-search-input">
              <Search />
              <input
                aria-label="Search for a place"
                placeholder="Search for a place"
                value={query}
                data-autofocus
                onChange={(e) => {
                  request.current?.abort();
                  setQuery(e.target.value);
                  setRemote([]);
                  setStatus("");
                }}
              />
            </label>
            <button className="primary" disabled={!query.trim()}>
              Search
            </button>
          </form>
          {status && (
            <p role="status" className="stop-hint">
              {status}
            </p>
          )}
          {results.length > 0 && (
            <p className="stop-hint">Places near {area}</p>
          )}
          <div className="stop-results">
            {results.map((c, index) => {
              const result = candidateEntry(c, draft);
              const photo = entryPhoto(result);
              return (
                <button
                  key={c.title + index}
                  className="stop-result"
                  onClick={() => pick(c)}
                >
                  {photo ? (
                    <PlacePhoto title={c.title} photo={photo} thumbnail />
                  ) : (
                    <span className="stop-result-icon">
                      <MapPin />
                    </span>
                  )}
                  <span>
                    <b>{c.title}</b>
                    <small>
                      {c.category} · {c.address}
                    </small>
                  </span>
                  <Plus />
                </button>
              );
            })}
          </div>
          <button
            className="blue stop-custom"
            onClick={() => {
              patch({ title: query.trim() || draft.title });
              setManual(true);
              setSearching(false);
            }}
          >
            <Plus /> Add a custom stop
          </button>
          {existing && (
            <button className="outline" onClick={() => setSearching(false)}>
              Back to stop
            </button>
          )}
        </>
      ) : (
        <form
          className="stop-editor-form"
          onSubmit={submit}
          onInvalidCapture={(e) => {
            const section = (e.target as HTMLElement).closest("details");
            if (section) section.open = true;
          }}
        >
          {!manual && (
            <>
              {photo && (
                <>
                  <PlacePhoto
                    photo={photo}
                    title={draft.title}
                    className="edit-place-photo"
                  />
                  <PhotoCredit photo={photo} />
                </>
              )}
              <div className="row stop-place-heading">
                <h3>{draft.title}</h3>
                <button
                  type="button"
                  aria-label="Edit place details"
                  onClick={() => setManual(true)}
                >
                  <Pencil />
                </button>
              </div>
              {draft.address && (
                <p className="stop-address">
                  <MapPin /> {draft.address}
                </p>
              )}
              <button
                type="button"
                className="blue"
                onClick={() => {
                  setQuery(draft.title);
                  setSearching(true);
                }}
              >
                Change place
              </button>
            </>
          )}
          {manual && (
            <div className="stop-manual">
              <label>
                Title
                <input
                  ref={titleField}
                  name="title"
                  value={draft.title}
                  onChange={(e) =>
                    patch({
                      title: e.target.value,
                      photoRef: undefined,
                      idea: draft.idea
                        ? { ...draft.idea, guideId: undefined }
                        : undefined,
                    })
                  }
                  required
                  maxLength={180}
                  data-autofocus
                />
              </label>
              <label>
                Address or link
                <input
                  name="address"
                  value={draft.address}
                  onChange={(e) =>
                    patch({
                      address: e.target.value,
                      coordinates: undefined,
                      photoRef: undefined,
                      locationPrecision: undefined,
                      idea: draft.idea
                        ? { ...draft.idea, guideId: undefined }
                        : undefined,
                    })
                  }
                />
              </label>
              <button
                type="button"
                className="blue"
                onClick={() => {
                  setQuery(draft.title);
                  setSearching(true);
                }}
              >
                Find a place
              </button>
            </div>
          )}
          <label className="stop-day">
            <Calendar /> Day
            <select
              aria-label="Day"
              name="day"
              value={draft.day}
              onChange={(e) =>
                patch({ day: Number(e.target.value), anchorId: undefined })
              }
            >
              <option value="0">Unscheduled</option>
              {dayList(trip).map((v, i) => (
                <option key={i} value={i + 1}>
                  Day {i + 1} · {v}
                </option>
              ))}
            </select>
          </label>
          <StopJourney
            trip={trip}
            from={previous}
            to={draft}
            detailed
            onMode={(mode) => patch({ incomingMode: mode })}
          />
          <p className="stop-hint stop-planning-label">Plan your visit</p>
          <Optional
            icon={<Clock />}
            label="Time & duration"
            summary={
              draft.time
                ? clock(draft.time)
                : draft.durationMinutes
                  ? draft.durationMinutes + " min"
                  : undefined
            }
          >
            <label>
              Time · {trip.zone}
              <input
                type="time"
                name="time"
                value={draft.time}
                onChange={(e) => patch({ time: e.target.value })}
              />
            </label>
            <label>
              Visit or booking duration (minutes)
              <input
                type="number"
                name="duration"
                min={1}
                max={1440}
                value={draft.durationMinutes ?? ""}
                onChange={(e) =>
                  patch({
                    durationMinutes: e.target.value
                      ? Number(e.target.value)
                      : undefined,
                  })
                }
              />
            </label>
          </Optional>
          <Optional icon={<DollarSign />} label="Cost" summary={summary}>
            <PriceFields
              price={draft.price}
              setPrice={(price) => patch({ price })}
              trip={trip}
              category={draft.idea?.category || draft.title}
              budgetCurrency={budgetCurrency}
            />
          </Optional>
          <Optional
            icon={<StickyNote />}
            label="Notes"
            summary={draft.note ? "Added" : undefined}
          >
            <label>
              Notes
              <textarea
                name="note"
                value={draft.note || ""}
                onChange={(e) => patch({ note: e.target.value })}
              />
            </label>
          </Optional>
          <Optional
            icon={<Paperclip />}
            label="Attachments"
            summary={
              pendingFile || (attachment && !removeFile) ? "1 file" : undefined
            }
          >
            <p className="stop-hint">
              PDF, JPEG or PNG up to 3 MB. Private to this browser.
            </p>
            {!sample && (
              <>
                {attachment && !removeFile && (
                  <div className="row">
                    <button
                      type="button"
                      className="blue"
                      onClick={() => {
                        const url = URL.createObjectURL(attachment);
                        window.open(url, "_blank", "noopener");
                        setTimeout(() => URL.revokeObjectURL(url), 60000);
                      }}
                    >
                      View attachment
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRemoveFile(true);
                        setPendingFile(undefined);
                      }}
                    >
                      Remove
                    </button>
                  </div>
                )}
                <label>
                  Choose attachment
                  <input
                    type="file"
                    accept="image/jpeg,image/png,application/pdf"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      if (
                        file.size > 3000000 ||
                        ![
                          "image/jpeg",
                          "image/png",
                          "application/pdf",
                        ].includes(file.type)
                      ) {
                        toast("Use PDF, JPEG or PNG up to 3 MB");
                        e.target.value = "";
                        return;
                      }
                      setPendingFile(file);
                      setRemoveFile(false);
                    }}
                  />
                </label>
                {pendingFile && <small>{pendingFile.name}</small>}
              </>
            )}
          </Optional>
          <Optional icon={<MoreHorizontal />} label="More options">
            <label>
              Location accuracy
              <select
                name="locationPrecision"
                value={draft.locationPrecision || "auto"}
                onChange={(e) =>
                  patch({
                    locationPrecision:
                      e.target.value === "auto"
                        ? undefined
                        : (e.target.value as Entry["locationPrecision"]),
                  })
                }
              >
                <option value="auto">Automatic / unspecified</option>
                <option value="approximate">
                  Approximate area or access point
                </option>
                <option value="confirmed">Confirmed location</option>
              </select>
            </label>
            {draft.day > 0 && !fixed(draft) && (
              <label>
                Place before commitment
                <select name="anchor" defaultValue={draft.anchorId || ""}>
                  <option value="">No fixed anchor</option>
                  {ordered(trip, draft.day)
                    .filter((i) => i.time && i.id !== draft.id)
                    .map((i) => (
                      <option key={i.id} value={i.id}>
                        {clock(i.time)} · {i.title}
                      </option>
                    ))}
                </select>
              </label>
            )}
            <label className="check">
              <input
                type="checkbox"
                name="bookmark"
                defaultChecked={!draft.day || draft.idea?.bookmarked}
              />{" "}
              Save in Places
            </label>
            <label>
              Category
              <input
                name="category"
                defaultValue={draft.idea?.category || "Other"}
              />
            </label>
            <label>
              Priority
              <select
                name="priority"
                defaultValue={draft.idea?.priority || "Interested"}
              >
                <option>Must do</option>
                <option>Interested</option>
                <option>Maybe</option>
              </select>
            </label>
            <label>
              Source link
              <input
                type="url"
                name="source"
                pattern="https://.*"
                defaultValue={draft.idea?.source}
              />
            </label>
            <label className="check">
              <input
                type="checkbox"
                name="locked"
                checked={!!draft.locked}
                onChange={(e) => patch({ locked: e.target.checked })}
              />{" "}
              Booked · keep this day when replanning
            </label>
            {existing && draft.day > 0 && !draft.time && reorder && (
              <div className="chips">
                <button
                  type="button"
                  className="outline"
                  onClick={() => reorder(-1)}
                >
                  <ArrowUp /> Move earlier
                </button>
                <button
                  type="button"
                  className="outline"
                  onClick={() => reorder(1)}
                >
                  <ArrowDown /> Move later
                </button>
              </div>
            )}
            {existing && draft.day > 0 && !fixed(entry) && (
              <button
                type="button"
                className="outline"
                disabled={saving || externalSaving || !canSave}
                onClick={() =>
                  save({
                    ...entry,
                    day: 0,
                    anchorId: undefined,
                    idea: {
                      category: "Other",
                      priority: "Interested",
                      ...entry.idea,
                      bookmarked: true,
                    },
                  })
                }
              >
                Return to Saved places
              </button>
            )}
            {existing && (
              <button
                type="button"
                disabled={saving || externalSaving || !canSave}
                onClick={() => {
                  if (confirm("Remove this stop?")) remove();
                }}
              >
                Remove stop
              </button>
            )}
          </Optional>
          {(error || externalError) && (
            <p role="alert">{error || externalError}</p>
          )}
          {!canSave && (
            <p role="status">
              Reconnect and refresh access to save this change.
            </p>
          )}
          <div className="stop-editor-actions">
            <button
              type="submit"
              className="primary"
              disabled={saving || externalSaving || !canSave}
            >
              {existing ? <Check /> : <Plus />}{" "}
              {saving ? "Saving…" : "Save stop"}
            </button>
          </div>
        </form>
      )}
    </Sheet>
  );
}
