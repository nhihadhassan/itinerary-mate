import { useState, useMemo, type FormEvent } from "react";
import {
  BedDouble,
  Plane,
  Bus,
  Utensils,
  Plus,
  Pencil,
  Trash2,
  ChevronDown,
} from "lucide-react";
import { Link } from "react-router-dom";
import { Sheet, useAtlas } from "./context";
import { uid, entryKind, type Trip } from "./domain";
import {
  categories,
  emptyDetails,
  overnightOffset,
  totals,
  plannedTotals,
  validateDetails,
  visaGuidance,
  type TravelDetails,
  type Cost,
  type Flight,
  type Visa,
} from "./overview-model";
import { download } from "./store";
import { AtlasCalendar } from "./calendar";
import { priceLabel } from "./stop-price";
import { archivedCostPreview } from "./overview-archive";

type Props = {
  trip: Trip;
  details: TravelDetails;
  save: (change: Partial<TravelDetails>) => Promise<boolean>;
  base: string;
};
const icons = [Plane, BedDouble, Bus, Utensils];
type Editor =
  | { kind: "budget" }
  | { kind: "cost"; value?: Cost }
  | { kind: "flight"; value?: Flight }
  | { kind: "visa"; value?: Visa };
const value = (f: FormData, key: string) => String(f.get(key) ?? "").trim();
const amount = (f: FormData, key: string) =>
  value(f, key) === "" ? undefined : Number(value(f, key));
const currencyInput = (name: string, initial: string) => (
  <label>
    Currency
    <input
      name={name}
      defaultValue={initial}
      required
      pattern="[A-Z]{3}"
      maxLength={3}
      placeholder="CAD"
    />
  </label>
);
const money = (amount: number, currency: string) =>
  new Intl.NumberFormat("en", {
    style: "currency",
    currency,
    currencyDisplay: "narrowSymbol",
  }).format(amount);
function FlightDateFields({
  kind,
  initial,
}: {
  kind: "departure" | "arrival";
  initial?: string;
}) {
  const [date, setDate] = useState(initial?.slice(0, 10) || "");
  const label = kind === "departure" ? "Departure" : "Arrival";
  return (
    <>
      <AtlasCalendar
        name={kind + "Date"}
        value={date}
        onChange={setDate}
        label={label + " date"}
      />
      <label>
        {label} local time
        <input
          type="time"
          name={kind + "Time"}
          defaultValue={initial?.slice(11) || ""}
        />
      </label>
    </>
  );
}
function flightDate(f: FormData, kind: string) {
  const date = value(f, kind + "Date"),
    time = value(f, kind + "Time");
  return date ? (time ? date + "T" + time : date) : "";
}
function bookingField(trip: Trip, existing?: string) {
  return (
    <label>
      Linked itinerary entry
      <select name="booking" defaultValue={existing || ""}>
        <option value="">No link</option>
        {trip.items
          .filter((e) => e.day > 0)
          .map((e) => (
            <option key={e.id} value={e.id}>
              Day {e.day} · {e.title}
            </option>
          ))}
      </select>
    </label>
  );
}
export function TravelDetailsPanel({
  trip,
  details,
  save,
  base,
  stage,
  destinations,
}: Props & { stage: string; destinations: string[] }) {
  const { toast, data } = useAtlas();
  const archived = useMemo(
    () => archivedCostPreview(data.archive, trip),
    [data.archive, trip],
  );
  const archiveMissing = archived.costs.filter(
    (c) => !details.costs.some((v) => v.id === c.id),
  );
  const [editor, edit] = useState<Editor>();
  const [formError, setFormError] = useState("");
  const [packing, setPacking] = useState("");
  const actual = stage === "active" || stage === "past";
  const planned = plannedTotals(details, trip);
  const recorded = totals(details, true);
  const { values, total, partial } = actual ? recorded : planned;
  const otherTotal = actual ? planned : recorded;
  const displayRange = (minimum: number, maximum: number, currency = details.currency) =>
    minimum === maximum ? money(minimum, currency) : money(minimum, currency) + "–" + money(maximum, currency);
  const maximum = actual ? total : planned.maximum;
  const updateList = <T extends { id: string }>(list: T[], row: T) =>
    list.some((v) => v.id === row.id)
      ? list.map((v) => (v.id === row.id ? row : v))
      : [...list, row];
  const linkedFlights = new Set(details.flights.map((f) => f.booking));
  const unlinked = trip.items.filter(
    (e) => entryKind(e) === "flight" && !linkedFlights.has(e.id),
  );
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editor) return;
    setFormError("");
    let saved = false;
    const f = new FormData(e.currentTarget);
    if (editor.kind === "budget")
      saved = await save({
        budget: amount(f, "budget"),
        currency: value(f, "currency"),
        scope: value(f, "scope"),
      });
    if (editor.kind === "cost") {
      const row: Cost = {
        id: editor.value?.id || uid(),
        label: value(f, "label"),
        category: value(f, "category") as Cost["category"],
        currency: value(f, "currency"),
        planned: amount(f, "planned"),
        actual: amount(f, "actual"),
        paid:
          value(f, "paid") === "unknown"
            ? undefined
            : value(f, "paid") === "yes",
        recordedCad:
          editor.value?.actual === amount(f, "actual") &&
          editor.value?.currency === value(f, "currency")
            ? editor.value?.recordedCad
            : undefined,
        booking: value(f, "booking") || undefined,
      };
      saved = await save({ costs: updateList(details.costs, row) });
    }
    if (editor.kind === "flight") {
      const row: Flight = {
        id: editor.value?.id || uid(),
        carrier: value(f, "carrier"),
        from: value(f, "from"),
        to: value(f, "to"),
        departure: flightDate(f, "departure"),
        arrival: flightDate(f, "arrival"),
        departureZone: value(f, "departureZone"),
        arrivalZone: value(f, "arrivalZone"),
        booking: value(f, "booking") || undefined,
        leg: value(f, "leg") as Flight["leg"],
      };
      try {
        for (const zone of [row.departureZone, row.arrivalZone])
          if (zone) new Intl.DateTimeFormat("en", { timeZone: zone });
      } catch {
        setFormError("Enter valid IANA time zones, such as America/Toronto.");
        return;
      }
      if (
        (value(f, "departureTime") && !row.departure) ||
        (value(f, "arrivalTime") && !row.arrival)
      ) {
        setFormError("Choose the local date for each known time.");
        return;
      }
      if (
        row.booking &&
        details.flights.some(
          (x) => x.id !== row.id && x.booking === row.booking,
        )
      ) {
        setFormError(
          "This itinerary entry is already linked to a flight. Choose a separate entry.",
        );
        return;
      }
      saved = await save({ flights: updateList(details.flights, row) });
    }
    if (editor.kind === "visa") {
      const row: Visa = {
        id: editor.value?.id || uid(),
        country: value(f, "country"),
        passport: value(f, "passport"),
        source: value(f, "source"),
        checked: value(f, "checked"),
        status: value(f, "status") as Visa["status"],
        note: value(f, "note"),
      };
      if (row.source && !row.source.startsWith("https://")) return;
      if (
        row.status === "Reviewed" &&
        (!row.source || !row.checked || !row.passport)
      ) {
        setFormError(
          "Record the passport country, official source and check date for a reviewed check.",
        );
        return;
      }
      saved = await save({ visas: updateList(details.visas, row) });
    }
    if (saved) edit(undefined);
  }
  return (
    <>
      <div className="overview-grid overview-finances">
        <section id="budget">
          <div className="overview-heading">
            <h2>{stage === "past" ? "Recorded costs" : "Budget"}</h2>
            <button className="blue" onClick={() => edit({ kind: "budget" })}>
              <Pencil /> Edit budget
            </button>
          </div>
          <div className="overview-heading">
            <strong>
              {displayRange(total, maximum)} {actual ? "spent" : "planned"}
            </strong>
            <small>
              {details.budget === undefined
                ? details.currency + " · Set a budget"
                : "of " +
                  money(details.budget, details.currency) +
                  " " +
                  details.currency}
            </small>
          </div>
          {details.budget !== undefined && (
            <>
              <progress
                max={Math.max(details.budget, 1)}
                value={Math.min(maximum, Math.max(details.budget, 1))}
              />
              <small>
                {maximum !== total
                  ? displayRange(details.budget - maximum, details.budget - total) + " remaining (estimated)"
                  : money(Math.abs(details.budget - total), details.currency) + (total > details.budget ? " over budget" : " remaining")}
                {details.scope && " · " + details.scope}
              </small>
            </>
          )}
          {(details.costs.length > 0 || planned.stops.length > 0) && (
            <small className="overview-muted">
              {actual ? "Planned " : "Recorded spending "}
              {displayRange(otherTotal.total, actual ? planned.maximum : otherTotal.total)} {details.currency}
              {otherTotal.partial ? " · Partial" : ""}
            </small>
          )}
          {actual &&
            details.currency === "CAD" &&
            details.costs.some(
              (c) => c.currency !== "CAD" && c.recordedCad !== undefined,
            ) && (
              <p className="overview-muted">
                Includes original archive CAD equivalents where supplied.
              </p>
            )}
          {partial && (
            <p className="overview-muted">
              Partial total · missing amounts or other currencies excluded.
            </p>
          )}
          {categories.map((category, i) => {
            const Icon = icons[i];
            return (
              <div className="overview-cost-category" key={category}>
                <span className={"overview-icon icon-" + i}>
                  <Icon />
                </span>
                <span>{category}</span>
                <b>{displayRange(values[i], actual ? values[i] : planned.highValues[i])}</b>
              </div>
            );
          })}
          {Object.entries(planned.otherCurrencies).map(([currency, range]) => (
            <p className="overview-muted" key={currency}>Additional planned stop costs · {displayRange(...range, currency)} {currency}. Enter an exchange rate in the stop to include these in the budget currency.</p>
          ))}
          {planned.stops.length > 0 && <details className="overview-accordion" open>
            <summary>Planned itinerary costs · {planned.stops.length}<ChevronDown /></summary>
            {planned.stops.map(entry => <div className="overview-record" key={entry.id}>
              <div><b>{entry.title}</b><small>Day {entry.day} · {priceLabel(entry.price!)}</small></div>
              <Link className="blue" to={base + "?day=" + entry.day + "&edit=" + encodeURIComponent(entry.id)}>Edit stop</Link>
            </div>)}
          </details>}
          <details className="overview-accordion">
            <summary>
              Recorded expenses · {details.costs.length}
              <ChevronDown />
            </summary>
            {details.costs.map((c) => (
              <div className="overview-record" key={c.id}>
                <div>
                  <b>{c.label}</b>
                  <small>
                    {c.category} · {c.currency} ·{" "}
                    {c.paid === undefined
                      ? "Payment status unknown"
                      : c.paid
                        ? "Paid"
                        : "Unpaid"}
                    {c.booking && " · Linked booking"}
                  </small>
                  {c.recordedCad !== undefined && c.currency !== "CAD" && (
                    <small>
                      Archived CAD equivalent: {money(c.recordedCad, "CAD")} CAD
                    </small>
                  )}
                  <small>
                    Planned{" "}
                    {c.planned === undefined
                      ? "—"
                      : money(c.planned, c.currency)}{" "}
                    · Actual{" "}
                    {c.actual === undefined ? "—" : money(c.actual, c.currency)}
                  </small>
                </div>
                <button
                  aria-label={"Edit " + c.label}
                  onClick={() => edit({ kind: "cost", value: c })}
                >
                  <Pencil />
                </button>
                <button
                  aria-label={"Remove " + c.label}
                  onClick={() =>
                    void save({
                      costs: details.costs.filter((x) => x.id !== c.id),
                    })
                  }
                >
                  <Trash2 />
                </button>
              </div>
            ))}
          </details>
          {archived.costs.length > 0 && (
            <details className="overview-accordion">
              <summary>
                Archived costs · {archiveMissing.length} available
                <ChevronDown />
              </summary>
              <p>
                Import the original planned and recorded expense amounts for
                this trip. Review categories and payment status after importing.
                Supplied CAD equivalents retain their original source value.
              </p>
              {archived.skipped > 0 && (
                <p>
                  {archived.skipped} archive records lack a valid amount or
                  currency and remain in the original archive.
                </p>
              )}
              {archiveMissing.length > 0 && (
                <>
                  <div>
                    {archiveMissing.slice(0, 3).map((c) => (
                      <small key={c.id} className="archive-cost-preview">
                        {c.label} ·{" "}
                        {money(c.actual ?? c.planned ?? 0, c.currency)}{" "}
                        {c.currency}
                      </small>
                    ))}
                  </div>
                  <button
                    className="blue"
                    onClick={() =>
                      void save({
                        costs: [...details.costs, ...archiveMissing],
                      })
                    }
                  >
                    Import {archiveMissing.length} archived costs
                  </button>
                </>
              )}
            </details>
          )}
          <button className="blue" onClick={() => edit({ kind: "cost" })}>
            <Plus /> Add cost
          </button>
        </section>
        <section className="overview-ticket" id="flights">
          <div className="overview-heading">
            <h2>Flights</h2>
            <button className="blue" onClick={() => edit({ kind: "flight" })}>
              <Plus /> Add flight
            </button>
          </div>
          {!details.flights.length && !unlinked.length && (
            <p>No flights added yet.</p>
          )}
          {[...details.flights]
            .sort((a, b) =>
              (a.departure || "9999").localeCompare(b.departure || "9999"),
            )
            .map((f) => (
              <div className="overview-record" key={f.id}>
                <div>
                  <b>
                    {f.leg} · {f.carrier || "Flight"}
                  </b>
                  <strong>
                    {f.from} → {f.to}
                  </strong>
                  <small>
                    Departure{" "}
                    {f.departure
                      ? f.departure.replace("T", " · ") +
                        (f.departure.length === 10 ? " · time unknown" : "")
                      : "Time unknown"}{" "}
                    {f.departureZone || " · Zone unknown"}
                  </small>
                  <small>
                    Arrival{" "}
                    {f.arrival
                      ? f.arrival.replace("T", " · ") +
                        (f.arrival.length === 10 ? " · time unknown" : "")
                      : "Time unknown"}{" "}
                    {f.arrivalZone || " · Zone unknown"}{" "}
                    {overnightOffset(f)
                      ? "(" +
                        (overnightOffset(f)! > 0 ? "+" : "") +
                        overnightOffset(f) +
                        ")"
                      : ""}
                  </small>
                  {f.booking && (
                    <Link
                      className="blue"
                      to={
                        base +
                        "?day=" +
                        (trip.items.find((e) => e.id === f.booking)?.day || 1)
                      }
                    >
                      Open linked day
                    </Link>
                  )}
                </div>
                <button
                  aria-label={"Edit flight " + f.from}
                  onClick={() => edit({ kind: "flight", value: f })}
                >
                  <Pencil />
                </button>
                <button
                  aria-label={"Remove flight " + f.from}
                  onClick={() =>
                    void save({
                      flights: details.flights.filter((x) => x.id !== f.id),
                    })
                  }
                >
                  <Trash2 />
                </button>
              </div>
            ))}
          {unlinked.map((f) => (
            <div key={f.id} className="overview-record">
              <div>
                <b>{f.title}</b>
                <small>
                  Day {f.day} · {f.time || "Time unknown"}
                </small>
                <Link to={base + "?day=" + f.day} className="blue">
                  Open itinerary
                </Link>
              </div>
              <button
                onClick={() =>
                  edit({
                    kind: "flight",
                    value: {
                      id: uid(),
                      carrier: "",
                      from: "",
                      to: "",
                      departure: "",
                      arrival: "",
                      departureZone: f.zone || trip.zone,
                      arrivalZone: "",
                      booking: f.id,
                      leg: "Outbound",
                    },
                  })
                }
              >
                Add details
              </button>
            </div>
          ))}
          <small>Airport-local times</small>
        </section>
      </div>
      <section id="preparation">
        <h2>{stage === "past" ? "Travel details" : "Before you go"}</h2>
        <details className="overview-accordion">
          <summary>
            Visa requirements · {trip.country || "Destination"}
            <ChevronDown />
          </summary>
          <p>
            Check destination and transit requirements with the relevant
            immigration authority or embassy. Requirements depend on your
            passport and can change.
          </p>
          <a
            href="https://travel.gc.ca/travelling/advisories"
            target="_blank"
            rel="noreferrer"
            className="blue"
          >
            Government of Canada travel advisories (Canadian travellers) ↗
          </a>
          {destinations
            .filter(
              (country) =>
                !details.visas.some(
                  (v) => v.country.toLowerCase() === country.toLowerCase(),
                ),
            )
            .map((country) => (
              <div className="overview-record" key={country}>
                <div>
                  <b>{country} · Unchecked</b>
                  <small>
                    Passport and official requirements not recorded.
                  </small>
                  <a
                    href={visaGuidance(country)}
                    target="_blank"
                    rel="noreferrer"
                    className="blue"
                  >
                    {country === "Canada"
                      ? "Canada immigration guidance"
                      : "Canadian travel advisory"}{" "}
                    ↗
                  </a>
                </div>
                <button
                  className="blue"
                  onClick={() =>
                    edit({
                      kind: "visa",
                      value: {
                        id: uid(),
                        country,
                        passport: "",
                        source: "",
                        checked: "",
                        status: "Unchecked",
                        note: "",
                      },
                    })
                  }
                >
                  Add check
                </button>
              </div>
            ))}
          {details.visas.map((v) => (
            <div key={v.id} className="overview-record">
              <div>
                <b>
                  {v.country} · {v.status}
                </b>
                <small>
                  Passport country: {v.passport || "Unspecified"} ·{" "}
                  {v.checked || "Not checked"}
                </small>
                {v.source.startsWith("https://") && (
                  <a
                    className="blue"
                    href={v.source}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Guidance ↗
                  </a>
                )}
                <small>{v.note}</small>
              </div>
              <button
                aria-label={"Edit visa " + v.country}
                onClick={() => edit({ kind: "visa", value: v })}
              >
                <Pencil />
              </button>
              <button
                aria-label={"Remove visa " + v.country}
                onClick={() =>
                  void save({
                    visas: details.visas.filter((x) => x.id !== v.id),
                  })
                }
              >
                <Trash2 />
              </button>
            </div>
          ))}
          <button className="blue" onClick={() => edit({ kind: "visa" })}>
            <Plus /> Add destination or transit country
          </button>
        </details>
        <details className="overview-accordion">
          <summary>
            Packing list · {details.packing.filter((x) => x.packed).length} of{" "}
            {details.packing.length} packed
            <ChevronDown />
          </summary>
          {details.packing.map((p) => (
            <div className="overview-record" key={p.id}>
              <label className="pack-label">
                <input
                  type="checkbox"
                  checked={p.packed}
                  onChange={(e) =>
                    void save({
                      packing: updateList(details.packing, {
                        ...p,
                        packed: e.target.checked,
                      }),
                    })
                  }
                />
                {p.name}
              </label>
              <button
                aria-label={"Edit " + p.name}
                onClick={() => {
                  const name = prompt("Packing item", p.name)?.trim();
                  if (name)
                    void save({
                      packing: updateList(details.packing, { ...p, name }),
                    });
                }}
              >
                <Pencil />
              </button>
              <button
                aria-label={"Remove " + p.name}
                onClick={() =>
                  void save({
                    packing: details.packing.filter((x) => x.id !== p.id),
                  })
                }
              >
                <Trash2 />
              </button>
            </div>
          ))}
          <form
            className="overview-inline"
            onSubmit={(e) => {
              e.preventDefault();
              if (packing.trim()) {
                void save({
                  packing: [
                    ...details.packing,
                    { id: uid(), name: packing.trim(), packed: false },
                  ],
                });
                setPacking("");
              }
            }}
          >
            <input
              aria-label="Packing item"
              placeholder="Add a packing item"
              value={packing}
              onChange={(e) => setPacking(e.target.value)}
              required
            />
            <button className="blue">
              <Plus /> Add
            </button>
          </form>
        </details>
        <small>
          Personal travel details stay in your private device and account
          storage.
        </small>{" "}
        <button
          className="blue"
          onClick={() =>
            download("atlas-travel-details", {
              version: 1,
              tripId: trip.id,
              details,
            })
          }
        >
          Export travel details
        </button>
        <label className="blue overview-import">
          Restore travel details
          <input
            type="file"
            accept="application/json,.json"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              try {
                if (file.size > 200000) throw Error("File too large");
                const data = JSON.parse(await file.text());
                if (
                  data.version !== 1 ||
                  data.tripId !== trip.id ||
                  !validateDetails(data.details)
                )
                  throw Error(
                    "Select a valid travel-details backup for this trip.",
                  );
                if (
                  confirm(
                    "Replace these personal travel details with the saved backup?",
                  )
                )
                  await save({
                    ...emptyDetails(),
                    budget: data.details.budget,
                    locale: data.details.locale,
                    destination: data.details.destination,
                    position: data.details.position,
                    personalLanguage: data.details.personalLanguage,
                    ...data.details,
                  });
              } catch (err) {
                toast(
                  err instanceof Error
                    ? err.message
                    : "Could not restore travel details",
                );
              }
            }}
          />
        </label>{" "}
        <button
          className="blue"
          onClick={() => {
            if (confirm("Clear all personal travel details for this trip?"))
              void save({
                ...emptyDetails(),
                budget: undefined,
                locale: undefined,
                destination: undefined,
                position: undefined,
                personalLanguage: undefined,
              });
          }}
        >
          Clear travel details
        </button>
      </section>
      {editor && (
        <Sheet
          title={
            editor.kind === "budget"
              ? "Trip budget"
              : editor.kind === "cost"
                ? "Recorded cost"
                : editor.kind === "flight"
                  ? "Flight details"
                  : "Visa check"
          }
          close={() => edit(undefined)}
        >
          <form className="overview-form" onSubmit={submit}>
            {editor.kind === "budget" && (
              <>
                <label>
                  Budget
                  <input
                    type="number"
                    name="budget"
                    min="0"
                    step=".01"
                    defaultValue={details.budget}
                  />
                </label>
                {currencyInput("currency", details.currency)}
                <label>
                  Scope
                  <input
                    name="scope"
                    defaultValue={details.scope}
                    placeholder="e.g. Per person"
                  />
                </label>
              </>
            )}
            {editor.kind === "cost" && (
              <>
                <label>
                  Description
                  <input
                    name="label"
                    required
                    defaultValue={editor.value?.label}
                  />
                </label>
                <label>
                  Category
                  <select name="category" defaultValue={editor.value?.category}>
                    {categories.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </label>
                {currencyInput(
                  "currency",
                  editor.value?.currency || details.currency,
                )}
                <label>
                  Planned amount
                  <input
                    type="number"
                    name="planned"
                    min="0"
                    step=".01"
                    defaultValue={editor.value?.planned}
                  />
                </label>
                <label>
                  Actual amount
                  <input
                    type="number"
                    name="actual"
                    min="0"
                    step=".01"
                    defaultValue={editor.value?.actual}
                  />
                </label>
                <label>
                  Payment status
                  <select
                    name="paid"
                    defaultValue={
                      editor.value?.paid === undefined
                        ? "unknown"
                        : editor.value.paid
                          ? "yes"
                          : "no"
                    }
                  >
                    <option value="unknown">Unknown</option>
                    <option value="yes">Paid</option>
                    <option value="no">Unpaid</option>
                  </select>
                </label>
                {bookingField(trip, editor.value?.booking)}
              </>
            )}
            {editor.kind === "flight" && (
              <>
                <label>
                  Leg
                  <select name="leg" defaultValue={editor.value?.leg}>
                    <option>Outbound</option>
                    <option>Connection</option>
                    <option>Return</option>
                  </select>
                </label>
                <label>
                  Carrier
                  <input name="carrier" defaultValue={editor.value?.carrier} />
                </label>
                <label>
                  Departure airport
                  <input
                    name="from"
                    required
                    defaultValue={editor.value?.from}
                  />
                </label>
                <label>
                  Arrival airport
                  <input name="to" required defaultValue={editor.value?.to} />
                </label>
                <FlightDateFields
                  kind="departure"
                  initial={editor.value?.departure}
                />
                <label>
                  Departure IANA time zone
                  <input
                    name="departureZone"
                    defaultValue={editor.value?.departureZone}
                    placeholder="America/Toronto"
                  />
                </label>
                <FlightDateFields
                  kind="arrival"
                  initial={editor.value?.arrival}
                />
                <label>
                  Arrival IANA time zone
                  <input
                    name="arrivalZone"
                    defaultValue={editor.value?.arrivalZone}
                    placeholder="America/Sao_Paulo"
                  />
                </label>
                {bookingField(trip, editor.value?.booking)}
              </>
            )}
            {editor.kind === "visa" && (
              <>
                <label>
                  Destination or transit country
                  <input
                    name="country"
                    required
                    defaultValue={editor.value?.country || trip.country}
                  />
                </label>
                <label>
                  Passport country
                  <input
                    name="passport"
                    defaultValue={editor.value?.passport}
                  />
                </label>
                <label>
                  Official guidance URL
                  <input
                    name="source"
                    type="url"
                    pattern="https://.*"
                    defaultValue={editor.value?.source}
                  />
                </label>
                <label>
                  Checked on
                  <input
                    name="checked"
                    type="date"
                    defaultValue={editor.value?.checked}
                  />
                </label>
                <label>
                  Your review status
                  <select name="status" defaultValue={editor.value?.status}>
                    <option>Unchecked</option>
                    <option>Needs review</option>
                    <option>Reviewed</option>
                  </select>
                </label>
                <label>
                  Notes
                  <textarea name="note" defaultValue={editor.value?.note} />
                </label>
              </>
            )}
            {formError && <p role="alert">{formError}</p>}
            <button className="primary" type="submit">
              Save
            </button>
          </form>
        </Sheet>
      )}
    </>
  );
}
