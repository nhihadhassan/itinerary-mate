import { JourneyEstimateForm } from "./journey-estimate";
import { useSearchParams, useNavigate, Link } from "react-router-dom";
import { useState } from "react";
import {
  ArrowRight,
  Bookmark,
  ExternalLink,
  Plus,
  CalendarDays,
  CalendarPlus,
  CloudSun,
  Clock3,
  Landmark,
  Trees,
  Utensils,
  Library,
  Camera,
  Coffee,
  Waves,
  Music2,
  Mountain,
  ShoppingBag,
  Ship,
  Globe2,
  Search,
  Star,
  Heart,
  CircleDashed,
  Info,
  MapPin,
  Flag,
  Car,
  Footprints,
  Link2,
  TriangleAlert,
  X,
  CalendarCheck,
  Check,
  type LucideIcon,
} from "lucide-react";
import { Sheet, useAtlas } from "./context";
import { tripPath } from "./trip-url";
import {
  days,
  dayAt,
  dayList,
  fixed,
  entryKind,
  clock,
  normalize,
  type Entry,
  type Trip,
  type IdeaDetails,
} from "./domain";
import {
  captureIdeas,
  guideFor,
  guides,
  ideaEntry,
  suggestDays,
  experienceFor,
  type Experience,
} from "./guides";
import {
  areaFor,
  stayIndex,
  moveFlexible,
  estimateFrom,
  intervalFit,
} from "./planning";
import {
  photoFor,
  entryPhoto,
  PlacePhoto,
  PhotoCredit,
} from "./experience-photos";

const categoryIcons: Record<string, LucideIcon> = {
  All: Globe2,
  Landmarks: Landmark,
  Photography: Camera,
  "Food & cafés": Coffee,
  Beaches: Waves,
  Nightlife: Music2,
  Adventure: Mountain,
  Shopping: ShoppingBag,
  "Island escape": Ship,
  Other: MapPin,
  Garden: Trees,
  Restaurant: Utensils,
  Beach: Waves,
  Landmark,
  Viewpoint: Mountain,
  Café: Coffee,
  Forest: Trees,
  Hike: Footprints,
  Library,
  Market: ShoppingBag,
  Village: MapPin,
  "Boat trip": Ship,
  "Live music": Music2,
  Palace: Landmark,
  Square: Landmark,
  Appointment: CalendarDays,
};
const priorities: IdeaDetails["priority"][] = [
  "Interested",
  "Must do",
  "Maybe",
];
const priorityIcons = {
  "Must do": Star,
  Interested: Heart,
  Maybe: CircleDashed,
};
const weekdays = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

function CategoryIcon({ category }: { category: string }) {
  const Icon = categoryIcons[category] || MapPin;
  return <Icon />;
}

function PriorityIcon({
  entry,
  update,
}: {
  entry: Entry;
  update: (priority: IdeaDetails["priority"]) => void;
}) {
  const priority = entry.idea?.priority || "";
  return (
    <label className="priority-select" data-priority={priority}>
      <Flag />
      <select
        aria-label={"Priority for " + entry.title}
        value={priority}
        onChange={(e) => update(e.target.value as IdeaDetails["priority"])}
      >
        <option value="" disabled>
          Set priority
        </option>
        {priorities.map((p) => (
          <option key={p}>{p}</option>
        ))}
      </select>
    </label>
  );
}

function MetaIcons({
  experience,
  category,
  entry,
  journey,
  priority,
}: {
  experience?: Experience;
  category?: string;
  entry?: Entry;
  journey?: ReturnType<ReturnType<typeof estimateFrom>>;
  priority?: (p: IdeaDetails["priority"]) => void;
}) {
  const Mode =
    journey?.mode === "walk"
      ? Footprints
      : journey?.mode === "boat"
        ? Ship
        : Car;
  return (
    <div className="place-facts">
      <span>
        <CategoryIcon
          category={
            experience?.kind || category || experience?.category || "Other"
          }
        />
        {experience?.kind || category || experience?.category || "Other"}
      </span>
      {priority && entry ? (
        <PriorityIcon entry={entry} update={priority} />
      ) : (
        <span>
          <Flag />
          {entry?.idea?.priority || "Set priority"}
        </span>
      )}
      <span>
        <Clock3 />
        {entry?.durationMinutes
          ? entry.durationMinutes + " min visit"
          : experience?.duration || "Duration unknown"}
      </span>
      <span>
        <Mode />
        {journey
          ? journey.minutes +
            " min " +
            journey.mode +
            (journey.bufferMinutes
              ? " + " + journey.bufferMinutes + " buffer"
              : "")
          : "Journey unknown"}
      </span>
      {!!entry?.day && (
        <span>
          <CalendarCheck />
          Day {entry.day}
        </span>
      )}
    </div>
  );
}

function PlaceCard({
  experience,
  entry,
  origin,
  trip,
  open,
  bookmark,
  priority,
  assign,
}: {
  experience?: Experience;
  entry?: Entry;
  origin: string;
  trip: Trip;
  open: () => void;
  bookmark?: () => void;
  priority?: (p: IdeaDetails["priority"]) => void;
  assign?: () => void;
}) {
  const { data } = useAtlas();
  const title = entry?.title || experience?.title || "Place";
  const saved = Boolean(entry && (!entry.day || entry.idea?.bookmarked));
  return (
    <article className="experience-tile">
      <div className="experience-image-wrap">
        <button
          type="button"
          className="experience-image-button"
          aria-label={"View " + title}
          onClick={open}
        >
          <PlacePhoto
            photo={entry ? entryPhoto(entry) : photoFor(experience?.id)}
            title={title}
          />
        </button>
        {bookmark && (
          <button
            type="button"
            className={"image-save " + (saved ? "is-saved" : "")}
            aria-label={saved ? "Saved " + title : "Save " + title}
            title={saved ? "Remove bookmark" : "Save to your ideas"}
            onClick={bookmark}
          >
            <Bookmark fill={saved ? "currentColor" : "none"} />
          </button>
        )}
      </div>
      <div className="experience-caption">
        <button type="button" className="experience-title what" onClick={open}>
          <h3>{title}</h3>
        </button>
        <small className="experience-location">
          <MapPin />
          {experience?.cluster || entry?.address || "Location to confirm"}
        </small>
        <MetaIcons
          experience={experience}
          category={entry?.idea?.category}
          entry={
            entry ||
            (experience
              ? {
                  id: experience.id,
                  title,
                  day: 0,
                  time: "",
                  address: experience.address,
                }
              : undefined)
          }
          journey={estimateFrom(trip)(origin, title)}
          priority={priority}
        />
        <div className="card-place-actions">
          {entry?.idea?.source && (
            <a
              className="source-icon"
              href={entry.idea.source}
              title="Original source"
              aria-label={"Original source for " + title}
              target="_blank"
              rel="noreferrer"
            >
              <Link2 />
            </a>
          )}
          {assign && (
            <button
              type="button"
              className="blue"
              disabled={!!entry && fixed(entry)}
              aria-label={"Assign " + title + " to day"}
              onClick={assign}
            >
              <CalendarPlus />
              {entry?.day ? "Change day" : "Choose day"}
            </button>
          )}
          {!entry && bookmark && (
            <button className="blue" onClick={bookmark}>
              <Plus /> Save place
            </button>
          )}
          {!!entry?.day && (
            <Link
              className="blue"
              to={tripPath(trip, data.trips) + "?day=" + entry.day}
            >
              Day {entry.day} <ArrowRight />
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}

export function DayIdeas({
  trip,
  day,
  open,
}: {
  trip: Trip;
  day: number;
  open: (entry: Entry) => void;
}) {
  const navigate = useNavigate();
  const { data } = useAtlas();
  const candidates = trip.items
    .filter(
      (i) =>
        !i.day &&
        !fixed(i) &&
        (!experienceFor(i) ||
          normalize(experienceFor(i)!.city) ===
            normalize(dayList(trip)[day - 1])),
    )
    .sort(
      (a, b) =>
        Number(b.idea?.priority === "Must do") -
        Number(a.idea?.priority === "Must do"),
    );
  const origin = areaFor(trip, day);
  const anchor = trip.items
    .filter((i) => i.day === day && i.time && !i.done)
    .sort((a, b) => a.time.localeCompare(b.time))[0];
  if (!candidates.length) return null;
  return (
    <section className="day-ideas">
      <h2>What's next?</h2>
      <p className="experience-location">
        <MapPin /> Travel from <b>{origin}</b>
      </p>
      <div className="photo-gallery">
        {candidates.slice(0, 4).map((entry) => {
          const fit = anchor && intervalFit(trip, day, anchor.id, entry);
          const conflict = fit?.status === "conflict";
          return (
            <div key={entry.id}>
              <PlaceCard
                trip={trip}
                entry={entry}
                experience={experienceFor(entry)}
                origin={origin}
                open={() => open(entry)}
              />
              <p className={"candidate-fit " + (conflict ? "conflict" : "")}>
                {conflict
                  ? "Conflicts with " + clock(anchor.time)
                  : fit?.remaining !== undefined
                    ? fit.remaining + " min left before " + clock(anchor.time)
                    : "Timing needs review"}
              </p>
              <button
                className={conflict ? "outline" : "primary"}
                onClick={() =>
                  navigate(
                    tripPath(trip, data.trips) +
                      "/places?day=" +
                      day +
                      "&place=" +
                      entry.id +
                      (anchor && !conflict ? "&anchor=" + anchor.id : ""),
                  )
                }
              >
                {conflict ? "Another interval or day" : "Choose day"}{" "}
                <ArrowRight />
              </button>
            </div>
          );
        })}
      </div>
      <Link className="primary" to={tripPath(trip, data.trips) + "/places?day=" + day}>
        Choose from Places <ArrowRight />
      </Link>
    </section>
  );
}

export function IdeasBoard({
  trip,
  day,
  save,
  goToPlan,
  edit,
}: {
  trip: Trip;
  day: number;
  save: (trip: Trip, label: string) => void;
  goToPlan: () => void;
  edit: (entry: Entry) => void;
}) {
  const guide =
    guideFor(trip.country) ||
    guideFor(trip.title) ||
    guideFor(trip.stops[0]?.name || "");
  const available = guides
    .flatMap((g) => g.experiences)
    .filter((e) =>
      trip.stops.some((s) => normalize(s.name) === normalize(e.city)),
    );
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { data } = useAtlas();
  const [tab, setTab] = useState(
    params.has("anchor") || params.has("place") ? "Saved places" : "Discover",
  );
  const stays = trip.stops
    .map((stop, index) => ({ stop, index }))
    .filter(
      ({ stop }) =>
        !/^(?:overnight )?(?:flight|train|bus|ferry|transit)$|^in transit$/.test(
          normalize(stop.name),
        ),
    );
  const dayStay = stayIndex(trip, day);
  const hasDayStay = stays.some(({ index }) => index === dayStay);
  const [selectedScope, setScope] = useState(-1);
  const scope = stays.some(({ index }) => index === selectedScope)
    ? selectedScope
    : -1;
  const [targetDay, setTargetDay] = useState(day);
  const [anchorId, setAnchorId] = useState(params.get("anchor") || "");
  const [travelOpen, setTravelOpen] = useState(false);
  const origin =
    scope < 0
      ? hasDayStay
        ? areaFor(trip, day)
        : stays[0]?.stop.origin || stays[0]?.stop.name || trip.title
      : scope === dayStay
        ? areaFor(trip, day)
        : trip.stops[scope]?.origin ||
          trip.stops[scope]?.name ||
          areaFor(trip, day);
  const estimate = estimateFrom(trip);
  const [priorityFilter, setPriorityFilter] = useState(false);
  const [category, setCategory] = useState("All");
  const [search, setSearch] = useState("");
  const [capture, setCapture] = useState("");
  const [draft, setDraft] = useState(false);
  const [error, setError] = useState("");
  const [detail, setDetail] = useState<{
    experience?: Experience;
    entryId?: string;
  }>();
  const [legend, showLegend] = useState(false);
  const [assigning, setAssigning] = useState<string | undefined>(
    params.get("place") || undefined,
  );
  const categories = ["All", ...new Set(available.map((e) => e.category))];
  const selected = (id: string) =>
    trip.items.find((i) => i.idea?.guideId === id) ||
    trip.items.find((i) => experienceFor(i)?.id === id);
  const tasks = trip.items.filter((i) => !i.day && entryKind(i) === "task");
  const saved = trip.items.filter(
    (i) => (!i.day || i.idea?.bookmarked === true) && entryKind(i) !== "task",
  );
  const scopedSaved = saved
    .filter((i) => !priorityFilter || i.idea?.priority === "Must do")
    .filter((i) => {
      const city = experienceFor(i)?.city;
      return (
        !city ||
        scope < 0 ||
        normalize(city) === normalize(trip.stops[scope]?.name || "")
      );
    });
  const proposal = draft ? suggestDays(trip) : undefined;
  const proposed =
    proposal?.items.filter(
      (i) => i.day && !trip.items.find((x) => x.id === i.id)?.day,
    ) || [];
  const detailEntry = detail?.entryId
    ? trip.items.find((i) => i.id === detail.entryId)
    : detail?.experience
      ? selected(detail.experience.id)
      : undefined;
  const detailExperience =
    detail?.experience || (detailEntry && experienceFor(detailEntry));
  const detailPhoto = photoFor(detailExperience?.id);
  const detailTitle = detailEntry?.title || detailExperience?.title || "";
  const assignmentEntry = trip.items.find((i) => i.id === assigning);
  const visible =
    available.filter(
      (e) =>
        (scope < 0
          ? trip.stops.some((s) => normalize(s.name) === normalize(e.city))
          : normalize(trip.stops[scope]?.name || "") === normalize(e.city)) &&
        (category === "All" || e.category === category) &&
        normalize([e.title, e.reason, e.cluster].join(" ")).includes(
          normalize(search),
        ),
    ) || [];

  function setPriority(entry: Entry, priority: IdeaDetails["priority"]) {
    const e = experienceFor(entry);
    save(
      {
        ...trip,
        items: trip.items.map((i) =>
          i.id === entry.id
            ? {
                ...i,
                idea: {
                  category: e?.category || "Other",
                  ...(e ? { guideId: e.id } : {}),
                  ...i.idea,
                  priority,
                },
              }
            : i,
        ),
      },
      "Priority updated",
    );
  }
  function addExperience(e: Experience) {
    const existing = selected(e.id);
    if (existing) {
      if (!existing.day)
        save(
          { ...trip, items: trip.items.filter((i) => i.id !== existing.id) },
          "Removed bookmark",
        );
      else
        save(
          {
            ...trip,
            items: trip.items.map((i) =>
              i.id === existing.id
                ? {
                    ...i,
                    idea: {
                      category: e.category,
                      priority: "Interested",
                      guideId: e.id,
                      ...i.idea,
                      bookmarked: !i.idea?.bookmarked,
                    },
                  }
                : i,
            ),
          },
          "Bookmark updated",
        );
    } else
      save(
        { ...trip, items: [...trip.items, ideaEntry(e)] },
        "Saved " + e.title,
      );
  }
  function assign(entry: Entry, day: number) {
    save(
      moveFlexible(
        trip,
        entry.id,
        day,
        day === targetDay ? anchorId || undefined : undefined,
      ),
      "Assigned " + entry.title,
    );
    setAssigning(undefined);
  }
  function addIdeas() {
    try {
      const ideas = captureIdeas(capture);
      const fresh = ideas.filter(
        (i, index) =>
          !trip.items.some(
            (x) => x.title === i.title && x.idea?.source === i.idea?.source,
          ) &&
          ideas.findIndex(
            (x) => x.title === i.title && x.idea?.source === i.idea?.source,
          ) === index,
      );
      if (!fresh.length) return setError("Enter a new idea or link.");
      save(
        { ...trip, items: [...trip.items, ...fresh] },
        "Added " + fresh.length + " ideas",
      );
      setCapture("");
      setError("");
      setTab("Saved places");
    } catch {
      setError("Check the links or enter a place name.");
    }
  }
  return (
    <div className="ideas-board">
      <div className="ideas-heading">
        <div>
          <h2>
            {tab === "Saved places"
              ? "Your shortlist"
              : guide
                ? "Discover " + guide.country
                : "Your ideas"}
          </h2>
          <div className="ideas-count">
            <Bookmark />
            {saved.length} saved <span>·</span>
            <CalendarCheck />
            {trip.items.filter((i) => i.day).length} planned
          </div>
        </div>
        <div className="actions">
          <button className="outline" onClick={goToPlan}>
            View trip
          </button>
          <button
            className="primary"
            disabled={!saved.length}
            onClick={() => setDraft(true)}
          >
            Plan my days <ArrowRight />
          </button>
        </div>
      </div>
      <div className="ideas-navigation">
        <div className="tabs idea-tabs">
          {["Discover", "Saved places", "Add ideas"].map((t) => {
            const Icon =
              t === "Discover"
                ? Globe2
                : t === "Saved places"
                  ? Bookmark
                  : Plus;
            return (
              <button
                type="button"
                key={t}
                aria-pressed={tab === t}
                className={tab === t ? "sel" : ""}
                onClick={() => setTab(t)}
              >
                <Icon />
                {t}
                {t === "Saved places" && saved.length > 0
                  ? " (" + saved.length + ")"
                  : ""}
              </button>
            );
          })}
        </div>
        <button
          className="idea-help"
          aria-label="Icon guide"
          title="Icon guide"
          onClick={() => showLegend(true)}
        >
          <Info />
        </button>
      </div>
      {tab !== "Add ideas" && (
        <div className="place-scope">
          <label>
            Stay
            <select
              aria-label="Stay"
              value={scope}
              onChange={(e) => setScope(Number(e.target.value))}
            >
              <option value={-1}>All stops</option>
              {stays.map(({ stop, index }) => (
                <option key={index} value={index}>
                  {stop.name}
                </option>
              ))}
            </select>
          </label>
          <p>
            <MapPin /> Travel from <b>{origin}</b>{" "}
            <small>Journey estimates</small>
          </p>
        </div>
      )}
      {tab === "Discover" &&
        (guide || available.length ? (
          <>
            <div className="idea-search">
              <Search />
              <input
                placeholder="Find a place or experience"
                aria-label="Search experiences"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              {search && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setSearch("")}
                >
                  <X />
                </button>
              )}
            </div>
            <div className="idea-filters" aria-label="Filter by category">
              {categories.map((c) => (
                <button
                  type="button"
                  key={c}
                  className={category === c ? "selected" : ""}
                  aria-pressed={category === c}
                  title={c}
                  onClick={() => setCategory(c)}
                >
                  <CategoryIcon category={c} />
                  <span>{c}</span>
                </button>
              ))}
            </div>
            {visible.length === 0 && (
              <p className="ideas-empty-line">
                No matching experiences for this stay. Add your own ideas.
              </p>
            )}
            <div className="photo-gallery">
              {visible.map((e) => {
                const existing = selected(e.id);
                return (
                  <PlaceCard
                    key={e.id}
                    trip={trip}
                    experience={e}
                    entry={existing}
                    origin={origin}
                    open={() => setDetail({ experience: e })}
                    bookmark={() => addExperience(e)}
                    priority={(p) => {
                      if (existing) setPriority(existing, p);
                      else {
                        const i = ideaEntry(e);
                        save(
                          {
                            ...trip,
                            items: [
                              ...trip.items,
                              { ...i, idea: { ...i.idea!, priority: p } },
                            ],
                          },
                          "Saved " + e.title,
                        );
                      }
                    }}
                    assign={
                      existing
                        ? () => {
                            setAssigning(existing.id);
                            setTargetDay(existing.day || day);
                            setAnchorId(
                              params.get("anchor") || existing.anchorId || "",
                            );
                          }
                        : undefined
                    }
                  />
                );
              })}
            </div>
          </>
        ) : (
          <div className="ideas-empty">
            <h3>Find places worth saving</h3>
            <a
              className="outline"
              href={
                "https://www.google.com/search?q=" +
                encodeURIComponent(trip.title + " things to do travel guide")
              }
              target="_blank"
              rel="noreferrer"
            >
              Research destination <ExternalLink />
            </a>
            <button className="blue" onClick={() => setTab("Add ideas")}>
              <Plus /> Add ideas
            </button>
          </div>
        ))}
      {tab === "Saved places" && (
        <>
          <div className="idea-filters">
            <button
              type="button"
              aria-pressed={!priorityFilter}
              className={!priorityFilter ? "selected" : ""}
              onClick={() => setPriorityFilter(false)}
            >
              All
            </button>
            <button
              type="button"
              aria-pressed={priorityFilter}
              className={priorityFilter ? "selected" : ""}
              onClick={() => setPriorityFilter(true)}
            >
              <Flag /> Must do
            </button>
          </div>
          {tasks.length > 0 && !priorityFilter && (
            <section className="planning-tasks">
              <h3>Planning checklist</h3>
              {tasks.map((task) => (
                <div className="planning-task" key={task.id}>
                  <button
                    className={task.done ? "tick checked" : "tick"}
                    aria-pressed={!!task.done}
                    aria-label={
                      (task.done ? "Restore " : "Complete ") + task.title
                    }
                    onClick={() =>
                      save(
                        {
                          ...trip,
                          items: trip.items.map((item) =>
                            item.id === task.id
                              ? { ...item, done: !task.done }
                              : item,
                          ),
                        },
                        "Checklist updated",
                      )
                    }
                  >
                    <Check />
                  </button>
                  <button
                    className="planning-task-title"
                    onClick={() => edit(task)}
                  >
                    {task.title}
                  </button>
                  <button
                    aria-label={"Edit " + task.title}
                    onClick={() => edit(task)}
                  >
                    <ArrowRight />
                  </button>
                </div>
              ))}
            </section>
          )}
          {!scopedSaved.length && (
            <p>Save an experience or paste your own ideas.</p>
          )}
          <div className="photo-gallery shortlist-gallery">
            {[...scopedSaved]
              .sort(
                (a, b) => Number(!!a.day) - Number(!!b.day) || a.day - b.day,
              )
              .map((i) => (
                <PlaceCard
                  key={i.id}
                  trip={trip}
                  entry={i}
                  experience={experienceFor(i)}
                  origin={origin}
                  open={() => setDetail({ entryId: i.id })}
                  bookmark={() =>
                    save(
                      {
                        ...trip,
                        items: i.day
                          ? trip.items.map((e) =>
                              e.id === i.id
                                ? {
                                    ...e,
                                    idea: {
                                      category: "Other",
                                      priority: "Interested",
                                      ...e.idea,
                                      bookmarked: false,
                                    },
                                  }
                                : e,
                            )
                          : trip.items.filter((e) => e.id !== i.id),
                      },
                      "Removed bookmark",
                    )
                  }
                  priority={(p) => setPriority(i, p)}
                  assign={() => {
                    setAssigning(i.id);
                    setTargetDay(i.day || day);
                    setAnchorId(params.get("anchor") || i.anchorId || "");
                  }}
                />
              ))}
          </div>
          <button className="blue" onClick={() => setTab("Add ideas")}>
            <Plus /> Add ideas
          </button>
        </>
      )}
      {tab === "Add ideas" && (
        <div className="idea-capture">
          <h3>Bring your research</h3>
          <textarea
            aria-label="Paste ideas or links"
            placeholder={"One place or link per line…"}
            value={capture}
            onChange={(e) => setCapture(e.target.value)}
            maxLength={12000}
          />
          {error && <p role="alert">{error}</p>}
          <button className="primary" onClick={addIdeas}>
            <Plus /> Save ideas
          </button>
          <button
            className="outline"
            onClick={() =>
              edit({
                id: crypto.randomUUID(),
                day: 0,
                title: "",
                address: "",
                time: "",
                idea: {
                  priority: "Interested",
                  category: "Other",
                  bookmarked: true,
                },
              })
            }
          >
            Add a place manually
          </button>
        </div>
      )}
      {detail && detailTitle && (
        <Sheet
          title={detailTitle}
          close={() => {
            setDetail(undefined);
            setTravelOpen(false);
          }}
        >
          <div className="experience-detail">
            <PlacePhoto photo={detailPhoto} title={detailTitle} />
            <div className="detail-facts">
              {detailExperience && (
                <span>
                  <CategoryIcon category={detailExperience.category} />
                  {detailExperience.category}
                </span>
              )}
              {detailExperience && (
                <span>
                  <MapPin />
                  {detailExperience.cluster}
                </span>
              )}
              {detailExperience && (
                <span>
                  <Clock3 />
                  {detailEntry?.durationMinutes
                    ? detailEntry.durationMinutes + " min visit"
                    : detailExperience.duration}
                </span>
              )}
              {detailExperience?.weekday !== undefined && (
                <span>
                  <CalendarDays />
                  {weekdays[detailExperience.weekday]}
                </span>
              )}
              {detailExperience?.weather && (
                <span>
                  <CloudSun />
                  Weather dependent
                </span>
              )}
              {detailEntry?.day ? (
                <span>
                  <CalendarCheck />
                  Day {detailEntry.day}
                </span>
              ) : null}
            </div>
            <p>{detailEntry?.note || detailExperience?.reason}</p>
            {detailExperience?.review && (
              <p className="detail-review">
                <TriangleAlert /> Review access and safety before scheduling.
              </p>
            )}
            {(detailEntry?.idea?.source || detailExperience?.source) && (
              <a
                className="blue"
                href={detailEntry?.idea?.source || detailExperience?.source}
                target="_blank"
                rel="noreferrer"
              >
                Original source <ExternalLink />
              </a>
            )}
            {!detailPhoto && (
              <a
                className="blue"
                href={
                  "https://www.google.com/search?tbm=isch&q=" +
                  encodeURIComponent(detailTitle + " " + trip.country)
                }
                target="_blank"
                rel="noreferrer"
              >
                Find photos <ExternalLink />
              </a>
            )}
            {detailPhoto && <PhotoCredit photo={detailPhoto} />}
            <p>
              Travel from {origin} ·{" "}
              {estimate(origin, detailTitle)?.minutes !== undefined
                ? estimate(origin, detailTitle)!.minutes + " min"
                : "estimate unavailable"}
            </p>
            <button className="blue" onClick={() => setTravelOpen(!travelOpen)}>
              Enter a journey estimate
            </button>
            {travelOpen && (
              <JourneyEstimateForm
                trip={trip}
                from={origin}
                to={detailTitle}
                save={save}
                close={() => setTravelOpen(false)}
              />
            )}
            <div className="detail-actions">
              {detailEntry?.day ? (
                <button
                  className="outline"
                  onClick={() => {
                    setDetail(undefined);
                    navigate(tripPath(trip, data.trips) + "?day=" + detailEntry.day);
                  }}
                >
                  View Day {detailEntry.day}
                </button>
              ) : null}
              {detailEntry ? (
                <>
                  <PriorityIcon
                    entry={detailEntry}
                    update={(p) => setPriority(detailEntry, p)}
                  />
                  <button
                    className="outline"
                    onClick={() => {
                      setDetail(undefined);
                      edit(detailEntry);
                    }}
                  >
                    Edit place
                  </button>
                  <button
                    className="blue"
                    onClick={() => {
                      const { time, done, locked, anchorId, ...copy } =
                        detailEntry;
                      const repeat: Entry = {
                        ...copy,
                        id: crypto.randomUUID(),
                        day: 0,
                        time: "",
                        idea: {
                          category: "Other",
                          priority: "Interested",
                          ...copy.idea,
                          bookmarked: true,
                        },
                      };
                      save(
                        { ...trip, items: [...trip.items, repeat] },
                        "Saved repeat visit",
                      );
                      setDetail({ entryId: repeat.id });
                    }}
                  >
                    Save another visit
                  </button>
                  <button
                    className="primary"
                    disabled={fixed(detailEntry)}
                    onClick={() => {
                      setDetail(undefined);
                      setAssigning(detailEntry.id);
                      setTargetDay(detailEntry.day || day);
                      setAnchorId(
                        params.get("anchor") || detailEntry.anchorId || "",
                      );
                    }}
                  >
                    <CalendarPlus /> Choose day
                  </button>
                </>
              ) : (
                detailExperience && (
                  <button
                    className="primary"
                    onClick={() => addExperience(detailExperience)}
                  >
                    <Bookmark /> Save experience
                  </button>
                )
              )}
            </div>
          </div>
        </Sheet>
      )}
      {assignmentEntry && (
        <Sheet
          title={"Plan " + assignmentEntry.title}
          close={() => setAssigning(undefined)}
        >
          <label>
            Day
            <select
              value={targetDay}
              onChange={(e) => {
                setTargetDay(Number(e.target.value));
                setAnchorId("");
              }}
            >
              {dayList(trip).map((city, index) => (
                <option key={index} value={index + 1}>
                  Day {index + 1} · {city}
                </option>
              ))}
            </select>
          </label>
          <label>
            Before commitment
            <select
              value={anchorId}
              onChange={(e) => setAnchorId(e.target.value)}
            >
              <option value="">No fixed anchor</option>
              {trip.items
                .filter((i) => i.day === targetDay && i.time && !i.done)
                .map((i) => (
                  <option key={i.id} value={i.id}>
                    {clock(i.time)} · {i.title}
                  </option>
                ))}
            </select>
          </label>
          {(() => {
            const result = anchorId
              ? intervalFit(trip, targetDay, anchorId, assignmentEntry)
              : undefined;
            const match = experienceFor(assignmentEntry);
            const wrongWeekday =
              match?.weekday !== undefined &&
              trip.date &&
              new Date(
                dayAt(trip.date, targetDay - 1) + "T12:00Z",
              ).getUTCDay() !== match.weekday;
            const unfamiliar =
              experienceFor(assignmentEntry)?.city &&
              normalize(experienceFor(assignmentEntry)!.city) !==
                normalize(dayList(trip)[targetDay - 1]);
            return (
              <>
                {wrongWeekday && (
                  <p role="alert">
                    This experience is scheduled for {weekdays[match!.weekday!]}
                    . Choose another day.
                  </p>
                )}
                {unfamiliar && (
                  <p role="alert">
                    This place is outside this stay. Check transfer
                    arrangements.
                  </p>
                )}
                <p>
                  {result?.remaining !== undefined
                    ? result.remaining < 0
                      ? Math.abs(result.remaining) +
                        " min over — choose another interval"
                      : result.remaining + " min open before commitment"
                    : result?.status === "conflict"
                      ? "Known visits and journeys exceed the available interval. Choose another interval."
                      : "Timing needs review. Check travel, duration and opening hours before scheduling."}
                </p>
                <button
                  className="primary"
                  disabled={
                    fixed(assignmentEntry) ||
                    result?.status === "conflict" ||
                    Boolean(wrongWeekday)
                  }
                  onClick={() => assign(assignmentEntry, targetDay)}
                >
                  Assign to day
                </button>
              </>
            );
          })()}
          <button
            className="outline"
            disabled={fixed(assignmentEntry)}
            onClick={() => assign(assignmentEntry, 0)}
          >
            Return to Saved places
          </button>
        </Sheet>
      )}
      {legend && (
        <Sheet title="Icon guide" close={() => showLegend(false)}>
          <div className="icon-guide">
            {priorities.map((p) => {
              const Icon = priorityIcons[p];
              return (
                <div key={p}>
                  <Icon />
                  {p}
                </div>
              );
            })}
            <div>
              <Clock3 />
              Flexible time or duration
            </div>
            <div>
              <CloudSun />
              Weather dependent
            </div>
            <div>
              <CalendarDays />
              Specific weekday
            </div>
            <div>
              <CalendarPlus />
              Choose a day
            </div>
            <div>
              <TriangleAlert />
              Review access and safety
            </div>
            <div>
              <Bookmark />
              Saved experience
            </div>
          </div>
          <p>Tap a priority icon to change it.</p>
        </Sheet>
      )}
      {draft && proposal && (
        <Sheet title="Review proposed days" close={() => setDraft(false)}>
          <p>
            {proposed.length} ideas ready to plan. Review tentative assignments,
            journey times, access and event details before applying. No times
            are estimated.
          </p>
          {Array.from({ length: days(trip) }, (_, index) => ({
            day: index + 1,
            items: proposed.filter((i) => i.day === index + 1),
          }))
            .filter((d) => d.items.length)
            .map((d) => (
              <section className="photo-draft-day" key={d.day}>
                <h3>Day {d.day}</h3>
                {d.items.map((i) => (
                  <div className="draft-place" key={i.id}>
                    <PlacePhoto
                      photo={entryPhoto(i)}
                      title={i.title}
                      thumbnail
                    />
                    <span>{i.title}</span>
                  </div>
                ))}
              </section>
            ))}
          {proposal.leftovers.length > 0 && (
            <>
              <h3>Keep for later · {proposal.leftovers.length}</h3>
              <small>Transfers, weather, access or dates need review.</small>
              {proposal.leftovers.map((i) => (
                <div className="draft-place" key={i.id}>
                  <PlacePhoto photo={entryPhoto(i)} title={i.title} thumbnail />
                  <span>{i.title}</span>
                </div>
              ))}
            </>
          )}
          <button
            className="primary"
            disabled={!proposed.length}
            onClick={() => {
              save(
                { ...trip, items: proposal.items },
                "Planned " + proposed.length + " ideas",
              );
              setDraft(false);
              goToPlan();
            }}
          >
            Apply proposed days <ArrowRight />
          </button>
        </Sheet>
      )}
    </div>
  );
}
