import { NotFound } from "./not-found";
import { createRoot } from "react-dom/client";
import {
  Component,
  lazy,
  Suspense,
  useEffect,
  useLayoutEffect,
  useState,
  useRef,
  type ReactNode,
} from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  Link,
  useLocation,
  useNavigate,
  useNavigationType,
  NavLink,
} from "react-router-dom";
import {
  Moon,
  Sun,
  Compass,
  Bookmark,
  BriefcaseBusiness,
  UserRound,
  Plus,
  Map,
  Calendar,
  LayoutDashboard,
  MapPin,
  Download,
} from "lucide-react";
import {
  empty,
  read,
  commit,
  download,
  downloadRaw,
  type State,
} from "./store";
import { C, Sheet, useAtlas, type Change } from "./context";
import { Import } from "./restore";
import { Tickets } from "./tickets";
import { Privacy } from "./privacy";
import "./style.css";
import { ClerkProvider, useClerk } from "@clerk/react";
import { CloudPanel, useSync } from "./cloud";
import { resolveTrip } from "./trip-url";
const Discover = lazy(() => import("./discover").then((module) => ({ default: module.Discover })));
const Surprise = lazy(() => import("./discover").then((module) => ({ default: module.Surprise })));
const AI = lazy(() => import("./discover").then((module) => ({ default: module.AI })));
const Preview = lazy(() => import("./discover").then((module) => ({ default: module.Preview })));
const Customize = lazy(() => import("./discover").then((module) => ({ default: module.Customize })));
const Trips = lazy(() => import("./plan").then((module) => ({ default: module.Trips })));
const Plan = lazy(() => import("./plan").then((module) => ({ default: module.Plan })));
const NewTrip = lazy(() => import("./plan").then((module) => ({ default: module.NewTrip })));
const GuestTrip = lazy(() => import("./guest-trip").then((module) => ({ default: module.GuestTrip })));
const PublicTrips = lazy(() => import("./publication").then((module) => ({ default: module.PublicTrips })));
const JoinTrip = lazy(() => import("./publication").then((module) => ({ default: module.JoinTrip })));

function Header({ cloud }: { cloud: ReturnType<typeof useSync> }) {
  const { pathname: p, search, hash } = useLocation(),
    nav = useNavigate();
  const [dark, set] = useState(
    document.documentElement.dataset.theme === "dark",
  );
  const [open, show] = useState(false);
  const [addMenu, setAddMenu] = useState(false);
  const { data, status } = useAtlas();
  useEffect(() => {
    if (cloud.userId && sessionStorage.getItem("atlasSigningIn")) {
      sessionStorage.removeItem("atlasSigningIn");
      show(true);
    }
  }, [cloud.userId]);
  const trip = p.match(/^\/trips\/([^/]+)/)?.[0];
  let segment = trip?.split("/")[2];
  try {
    if (segment) segment = decodeURIComponent(segment);
  } catch {
    segment = undefined;
  }
  const inside = trip && p !== "/trips/new" && (trip === "/trips/sample" || !!resolveTrip(segment, data.trips));
  const shared = /^\/shared\/[^/]+\/?$/.test(p) || Boolean(trip && !inside && p !== "/trips/new");
  const sharedSection = hash === "#guest-details" ? "Plan"
    : hash === "#trip-map" || hash === "#shared-map-expanded" ? "Map"
    : hash === "#guest-ideas" ? "Places" : "Overview";
  const sharedBase = p + search;
  const links = inside
    ? ([
        ["Trips", "/trips", BriefcaseBusiness],
        ["Overview", trip + "/overview", LayoutDashboard],
        ["Plan", trip, Calendar],
        ["Map", trip + "/map", Map],
        ["Places", trip + "/places", MapPin],
      ] as const)
    : shared ? ([
        ["Trips", "/public-trips", BriefcaseBusiness],
        ["Overview", sharedBase + "#atlas-main", LayoutDashboard],
        ["Plan", sharedBase + "#guest-details", Calendar],
        ["Map", sharedBase + "#trip-map", Map],
        ["Places", sharedBase + "#guest-ideas", MapPin],
      ] as const)
    : ([
        ["Explore", "/", Compass],
        ["Saved", "/saved", Bookmark],
        ["My trips", "/trips", BriefcaseBusiness],
        ["Profile", "#", UserRound],
      ] as const);
  const switchTheme = () => {
    const t = dark ? "light" : "dark";
    localStorage.atlasTheme = t;
    document.documentElement.dataset.theme = t;
    set(!dark);
  };
  return (
    <>
      <header>
        <Link className="brand" to="/">
          <img src="/mark.svg" alt="" />
          atlas
        </Link>
        <nav aria-label="Main navigation" className={shared ? "shared-main-nav" : undefined}>
          {links.map(([label, to, I], i) => (
            <span key={label} className={label === "Overview" && !shared ? "desktop-overview-link" : undefined}>
              {((inside && label === "Map") || (!inside && !shared && i === 2)) && (
                <button
                  aria-label="Add"
                  className="plus"
                  onClick={() => inside ? setAddMenu(true) : nav("/trips/new")}
                >
                  <Plus />
                </button>
              )}
              {to === "#" ? (
                <button className="profileNav" onClick={() => show(true)}>
                  <I />
                  {label}
                </button>
              ) : shared ? (
                <Link to={to} className={label === sharedSection ? "active" : undefined} aria-current={label === sharedSection ? "location" : undefined}>
                  <I />{label}
                </Link>
              ) : (
                <NavLink
                  end
                  to={inside && to.startsWith(trip) && new URLSearchParams(search).has("day") ? to+"?day="+new URLSearchParams(search).get("day") : to}
                  className={({ isActive }) =>
                    isActive ||
                    (!inside && to === "/" && !/^\/(saved|trips)/.test(p)) ||
                    (inside && label === "Plan" && p.endsWith("/today"))
                      ? "active"
                      : ""
                  }
                >
                  <I />
                  {label}
                </NavLink>
              )}
            </span>
          ))}
        </nav>
        <div className="user">
          <button
            aria-label={dark ? "Light mode" : "Dark mode"}
            onClick={switchTheme}
          >
            {dark ? <Sun /> : <Moon />}
          </button>
          <button
            className="avatar"
            aria-label="Account"
            onClick={() => show(true)}
          >
            <UserRound aria-hidden="true" />
          </button>
        </div>
      </header>
      {addMenu && inside && <Sheet title="Add to trip" close={()=>setAddMenu(false)}>
        {([{kind:"1",label:"Add stop"},{kind:"idea",label:"Save idea"},{kind:"booking",label:"Add booking"}]).map(({kind,label})=><button key={kind} className="outline" onClick={()=>{const day=new URLSearchParams(search).get("day");setAddMenu(false);nav(trip+"?add="+kind+(day?"&day="+day:""));}}><Plus/>{label}</button>)}
      </Sheet>}
      {open && (
        <Sheet title="Profile" close={() => show(false)}>
          {status !== "On this device" && <p>{status}</p>}
          <CloudPanel cloud={cloud} close={() => show(false)} />
          <button className="outline" onClick={switchTheme}>
            {dark ? "Light mode" : "Dark mode"}
          </button>
          <button
            onClick={() => {
              localStorage.removeItem("atlasTheme");
              location.reload();
            }}
          >
            Use system theme
          </button>
          <hr />
          <button onClick={() => download("atlas", { version: 1, ...data })}>
            <Download /> Export my plans
          </button>
          {data.archive && (
            <button
              onClick={() =>
                downloadRaw("atlas-legacy-original", data.archive!)
              }
            >
              Export original legacy archive
            </button>
          )}
          <Import />
          <Tickets />
          <Link to="/trips/sample/today" onClick={() => show(false)}>
            Preview a travel day
          </Link>
          <a href="/privacy">Privacy policy</a>
          <p className="muted">
            Illustrated pilot · Sample itineraries and generated imagery. Verify
            travel details before booking. Ticket files stay on this device.
          </p>
        </Sheet>
      )}
    </>
  );
}
class Crash extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main>
        <h1>Atlas hit a problem</h1>
        <p>Your plans are still on this device.</p>
        <button className="primary" onClick={() => location.assign("/")}>
          Reload
        </button>
        <button
          className="outline"
          onClick={() =>
            void read("local").then((s) =>
              download("atlas", { version: 1, ...s }),
            )
          }
        >
          Export my plans
        </button>
      </main>
    );
  }
}
// A popover sits in the top layer, so it shows above an open dialog.
function Toast({ text }: { text: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current!;
    if (!el.showPopover) return;
    if (el.matches(":popover-open")) el.hidePopover();
    if (text) el.showPopover();
  }, [text]);
  return (
    <div className="toast" role="status" popover="manual" ref={ref}>
      {text}
    </div>
  );
}
function App() {
  const [data, set] = useState<State>(),
    [msg, toast] = useState(""),
    [status, report] = useState("On this device");
  const current = useRef(empty);
  const persisted = useRef(empty);
  const saving = useRef(false);
  const loc = useLocation();
  const navigation = useNavigationType();
  const scrollPositions = useRef(new globalThis.Map<string,number>());
  useEffect(() => {
    read("local")
      .then((s) => {
        current.current = persisted.current = s;
        set(s);
      })
      .catch(() => {
        report("Storage unavailable");
      });
  }, []);
  useLayoutEffect(() => {
    const path=loc.pathname;
    const restore = navigation==="POP" || path==="/trips";
    const saved=restore ? scrollPositions.current.get(path) || 0 : 0;
    const frame=requestAnimationFrame(()=>window.scrollTo(0,saved));
    const keep=()=>scrollPositions.current.set(path,window.scrollY);
    window.addEventListener("scroll",keep,{passive:true});
    return()=>{cancelAnimationFrame(frame);window.removeEventListener("scroll",keep)};
  },[loc.pathname]);
  useEffect(() => {
    const part = loc.pathname.split("/")[1];
    document.title =
      "Atlas · " +
      ((
        {
          trips: "My trips",
          routes: "Route",
          destinations: "Destinations",
          customize: "Customize",
          plan: "Plan with AI",
          saved: "Saved",
          surprise: "Surprise me",
        } as Record<string, string>
      )[part] || "Explore");
  }, [loc.pathname]);
  useEffect(() => {
    const t = setTimeout(() => toast(""), 3200);
    return () => clearTimeout(t);
  }, [msg]);
  const channel = useRef<BroadcastChannel>(null);
  // Picks up what sync or another tab wrote to disk.
  function reload() {
    if (document.documentElement.dataset.saving) return;
    const seen = current.current;
    void read("local").then((s) => {
      // A change made here meanwhile is merged by its own save.
      if (current.current !== seen) return;
      current.current = persisted.current = s;
      set(s);
    });
  }
  useEffect(() => {
    if (!("BroadcastChannel" in window)) return;
    const c = new BroadcastChannel("atlas");
    channel.current = c;
    c.onmessage = reload;
    return () => c.close();
  }, []);
  function update(change: Change) {
    const base = current.current;
    const next = {
      ...base,
      ...(typeof change === "function" ? change(base) : change),
    };
    current.current = next;
    set(next);
    void flush();
  }
  async function flush() {
    if (saving.current) return;
    saving.current = true;
    report("Saving…");
    document.documentElement.dataset.saving = "true";
    try {
      while (true) {
        const next = current.current;
        const stored = await commit("local", persisted.current, next);
        channel.current?.postMessage("saved");
        if (current.current === next) {
          current.current = persisted.current = stored;
          set(stored);
          report("On this device");
          delete document.documentElement.dataset.saving;
          break;
        }
        // Later optimistic edits were made from this requested snapshot.
        persisted.current = next;
      }
    } catch {
      report("Unsaved · Export now");
      toast(
        "Storage unavailable. Retry saving or export your plans from Profile.",
      );
    } finally {
      saving.current = false;
    }
  }
  useEffect(() => {
    if (status !== "Saving…" && !status.startsWith("Unsaved")) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = true;
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [status]);
  const cloud = useSync(
    data,
    status,
    () => {
      reload();
      channel.current?.postMessage("saved");
    },
    toast,
  );
  const { signOut } = useClerk();
  if (cloud.userId && !cloud.ready && status !== "Storage unavailable")
    return <main>Opening Atlas…</main>;
  if (cloud.session && cloud.userId && cloud.session.subject !== cloud.userId)
    return (
      <main>
        <h1>Different Atlas account</h1>
        <p>
          This device has another account’s offline plans. Use a separate
          browser profile or sign back into the original account.
        </p>
        <button className="primary" onClick={() => void signOut()}>
          Sign out
        </button>
      </main>
    );
  if (!data)
    return (
      <main>
        {status === "Storage unavailable" ? (
          <>
            <h1>Storage unavailable</h1>
            <p>Atlas could not read your plans. Retry opening the app.</p>
            <button onClick={() => location.reload()}>Retry</button>
          </>
        ) : (
          <p>Opening Atlas… If you have another Atlas tab open with an older version, close it to finish updating local storage.</p>
        )}
      </main>
    );
  return (
    <C.Provider value={{ data, update, toast, status, account: cloud.userId || (!cloud.isLoaded ? cloud.session?.subject : undefined) || "local", personalCall: cloud.userId && cloud.session?.subject === cloud.userId ? cloud.call : undefined, cloudBase: cloud.userId && cloud.session?.subject === cloud.userId ? cloud.session.base : undefined, cloudBusy: cloud.busy, syncNow: cloud.userId ? cloud.sync : undefined }}>
      <a className="skip-to-content" href="#atlas-main" onClick={() => document.getElementById("atlas-main")?.focus()}>Skip to content</a>
      <Header cloud={cloud} />
      {status.startsWith("Unsaved") && (
        <div role="alert">
          {status} <button onClick={() => void flush()}>Retry saving</button>
        </div>
      )}
      <div id="atlas-main" tabIndex={-1}>
      <Suspense fallback={<main className="route-loading" role="status" aria-live="polite">Opening Atlas…</main>}>
      <Routes>
        <Route path="/" element={<Discover />} />
        <Route path="/public-trips" element={<PublicTrips />} />
        <Route path="/shared/:key" element={<GuestTrip />} />
        <Route path="/join/:key" element={<JoinTrip />} />
        <Route path="/destinations/:country" element={<Discover />} />
        <Route path="/saved" element={<Discover saved />} />
        <Route path="/surprise" element={<Surprise />} />
        <Route path="/routes/:id" element={<Preview />} />
        <Route path="/customize/:id" element={<Customize />} />
        <Route path="/plan/new" element={<AI />} />
        <Route path="/trips" element={<Trips />} />
        <Route path="/trips/new" element={<NewTrip />} />
        <Route
          path="/trips/:id/:view?"
          element={<Plan />}
        />
        <Route path="*" element={<NotFound />} />
      </Routes>
      </Suspense>
      </div>
      {loc.pathname === "/" && (
        <footer className="siteFooter">
          <a href="/privacy">Privacy policy</a>
        </footer>
      )}
      <Toast text={msg} />
    </C.Provider>
  );
}
createRoot(document.getElementById("root")!).render(
  location.pathname.replace(/\/$/, "") === "/privacy" ? (
    <Privacy />
  ) : (
    <ClerkProvider
      publishableKey={
        import.meta.env.PROD && !["localhost","127.0.0.1"].includes(location.hostname)
          ? "pk_live_Y2xlcmsuYXRsYXMubmhpaGFkaGFzc2FuLmNhJA"
          : "pk_test_bm90ZWQtaWJleC02Njc5LmNsZXJrLmFjY291bnRzLmRldiQ"
      }
      telemetry={false}
    >
      <Crash>
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </Crash>
    </ClerkProvider>
  ),
);
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  const start = () =>
    void register().catch(() => {
      /* Offline readiness stays unavailable. */
    });
  if (document.readyState === "complete") start();
  else window.addEventListener("load", start, { once: true });
}
// Activate automatically when the current page has no pending local writes or editor.
async function register() {
  const registration = await navigator.serviceWorker.register("/sw.js");
  let activating = false;
  let timer: number | undefined;
  const safe = () =>
    !document.documentElement.dataset.saving &&
    !document.documentElement.dataset.personalSaving &&
    !document.querySelector("dialog[open], form:not(.search)")
    && !location.pathname.startsWith("/customize/")
    && location.pathname !== "/plan/new"
    && location.pathname !== "/trips/new" &&
    !document.activeElement?.matches("input, textarea, select, [contenteditable=true]");
  const reloadWhenSafe = () => {
    if (safe()) location.reload();
    else window.setTimeout(reloadWhenSafe, 1000);
  };
  const controlled = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (controlled) reloadWhenSafe();
  });
  const offer = () => {
    const next = registration.waiting;
    if (!next || !navigator.serviceWorker.controller || activating) return;
    let bar = document.querySelector<HTMLButtonElement>(".updateBar");
    if (!bar) {
      bar = document.createElement("button");
      bar.className = "updateBar";
      document.body.prepend(bar);
    }
    bar.textContent = "New version ready · Reload";
    const activate = () => {
      if (!safe() || document.visibilityState !== "visible" || activating) {
        window.clearTimeout(timer);
        timer = window.setTimeout(activate, 1000);
        return;
      }
      activating = true;
      bar.textContent = "Updating Atlas…";
      next.postMessage("update");
    };
    bar.onclick = () => {
      if (!safe()) {
        bar.textContent = "Update ready · Finish editing to reload";
        return;
      }
      activate();
    };
    window.clearTimeout(timer);
    timer = window.setTimeout(activate, 1500);
  };
  offer();
  registration.addEventListener("updatefound", () => {
    registration.installing?.addEventListener("statechange", offer);
  });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") void registration.update().catch(() => {});
  });
}
