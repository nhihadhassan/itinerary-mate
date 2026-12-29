import { createRoot } from "react-dom/client";
import { useEffect, useState, useRef } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  Link,
  useLocation,
  useNavigate,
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
  MapPin,
  Download,
} from "lucide-react";
import { Discover, Surprise, AI, Preview, Customize } from "./discover";
import { Trips, Plan, NewTrip } from "./plan";
import { channel, commit, empty, read, download, type State } from "./store";
import { C, Sheet, useAtlas, type Change } from "./context";
import { Recover } from "./recover";
import { Import } from "./restore";
import { Privacy } from "./privacy";
import "./style.css";
import { ClerkProvider, useClerk } from "@clerk/react";
import { CloudPanel, useSync } from "./cloud";
function Header({ cloud }: { cloud: ReturnType<typeof useSync> }) {
  const { pathname: p } = useLocation(),
    nav = useNavigate();
  const [dark, set] = useState(
    document.documentElement.dataset.theme === "dark",
  );
  const [open, show] = useState(false);
  const { data, status } = useAtlas();
  useEffect(() => {
    if (cloud.userId && sessionStorage.getItem("atlasSigningIn")) {
      sessionStorage.removeItem("atlasSigningIn");
      show(true);
    }
  }, [cloud.userId]);
  const trip = p.match(/^\/trips\/([^/]+)/)?.[0];
  const inside = trip && p != "/trips/new";
  const links = inside
    ? ([
        ["Trips", "/trips", BriefcaseBusiness],
        ["Plan", trip, Calendar],
        ["Map", trip + "/map", Map],
        ["Places", trip + "/places", MapPin],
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
        <nav>
          {links.map(([label, to, I], i) => (
            <span key={label}>
              {i === 2 && (
                <button
                  aria-label="Add"
                  className="plus"
                  onClick={() => nav(inside ? trip + "?add=1" : "/trips/new")}
                >
                  <Plus />
                </button>
              )}
              {to === "#" ? (
                <button className="profileNav" onClick={() => show(true)}>
                  <I />
                  {label}
                </button>
              ) : (
                <NavLink
                  end
                  to={to}
                  className={({ isActive }) =>
                    isActive ||
                    (!inside && to === "/" && !/^\/(saved|trips)/.test(p)) ||
                    (inside && i === 1 && p.endsWith("/today"))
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
            N
          </button>
        </div>
      </header>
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
          <Import />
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
function App() {
  const [data, set] = useState<State>(),
    [msg, toast] = useState(""),
    [status, report] = useState("On this device");
  const current = useRef(empty),
    // The stored state that `current` was built on, and writes still to land.
    base = useRef(empty),
    pending = useRef(0),
    queue = useRef(Promise.resolve());
  const loc = useLocation();
  useEffect(() => {
    read()
      .then((s) => {
        current.current = base.current = s;
        set(s);
      })
      .catch(() => {
        report("Storage unavailable");
        set(empty);
      });
  }, []);
  useEffect(() => {
    window.scrollTo(0, 0);
    document.title = "Atlas · " + (loc.pathname.split("/")[1] || "Explore");
  }, [loc.pathname]);
  useEffect(() => {
    const t = setTimeout(() => toast(""), 3200);
    return () => clearTimeout(t);
  }, [msg]);
  function update(change: Change) {
    const next = {
      ...current.current,
      ...(typeof change === "function" ? change(current.current) : change),
    };
    current.current = next;
    pending.current++;
    report("Saving…");
    queue.current = queue.current.then(async () => {
      try {
        const merged = await commit(base.current, next);
        if (current.current === next) {
          current.current = base.current = merged;
          set(merged);
          report("On this device");
        } else base.current = next;
      } catch {
        set(current.current);
        report("Unsaved · Export now");
        toast("Storage full. Export your plans from Profile.");
      } finally {
        pending.current--;
      }
    });
  }
  // Picks up writes made by sync or another tab. A pending write merges them itself.
  function refresh() {
    queue.current = queue.current.then(async () => {
      try {
        const disk = await read();
        if (pending.current || current.current !== base.current) return;
        current.current = base.current = disk;
        set(disk);
      } catch {
        report("Storage unavailable");
      }
    });
  }
  useEffect(() => {
    channel?.addEventListener("message", refresh);
    return () => channel?.removeEventListener("message", refresh);
  }, []);
  useEffect(() => {
    if (status !== "Saving…" && !status.startsWith("Unsaved")) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = true;
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [status]);
  const cloud = useSync(data, status, refresh, toast);
  const { signOut } = useClerk();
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
  if (!data) return <main>Opening Atlas…</main>;
  return (
    <C.Provider value={{ data, update, toast, status }}>
      <Header cloud={cloud} />
      {status.startsWith("Unsaved") && <div role="alert">{status}</div>}
      <Routes>
        <Route path="/" element={<Discover />} />
        <Route path="/destinations/:country" element={<Discover />} />
        <Route path="/saved" element={<Discover saved />} />
        <Route path="/surprise" element={<Surprise />} />
        <Route path="/routes/:id" element={<Preview />} />
        <Route path="/customize/:id" element={<Customize />} />
        <Route path="/plan/new" element={<AI />} />
        <Route path="/trips" element={<Trips />} />
        <Route path="/trips/new" element={<NewTrip />} />
        <Route path="/trips/:id/:view?" element={<Plan key={loc.pathname} />} />
        <Route
          path="*"
          element={
            <main>
              <h1>Page not found</h1>
              <Link to="/">Explore</Link>
            </main>
          }
        />
      </Routes>
      {loc.pathname === "/" && (
        <footer className="siteFooter">
          <a href="/privacy">Privacy policy</a>
        </footer>
      )}
      {msg && (
        <div className="toast" role="status">
          {msg}
        </div>
      )}
    </C.Provider>
  );
}
createRoot(document.getElementById("root")!).render(
  location.pathname.replace(/\/$/, "") === "/privacy" ? (
    <Privacy />
  ) : (
    <Recover>
      <ClerkProvider
        publishableKey={
          import.meta.env.PROD
            ? "pk_live_Y2xlcmsuYXRsYXMubmhpaGFkaGFzc2FuLmNhJA"
            : "pk_test_bm90ZWQtaWJleC02Njc5LmNsZXJrLmFjY291bnRzLmRldiQ"
        }
        telemetry={false}
      >
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </ClerkProvider>
    </Recover>
  ),
);
if (import.meta.env.PROD && "serviceWorker" in navigator)
  window.addEventListener("load", () =>
    navigator.serviceWorker.register("/sw.js"),
  );
