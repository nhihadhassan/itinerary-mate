import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
export function useClock() {
  const [now, set] = useState(() => new Date());
  useEffect(() => {
    const refresh = () => set(new Date());
    const id = window.setInterval(refresh, 30000);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, []);
  return now;
}
export function TripViewSwitch({
  base,
  selected,
}: {
  base: string;
  selected: "Overview" | "Plan";
}) {
  const [params] = useSearchParams();
  const query = params.has("day")
    ? "?day=" + encodeURIComponent(params.get("day")!)
    : "";
  return (
    <div className="trip-view-switch">
      <Link
        aria-label="Switch to overview"
        aria-current={selected === "Overview" ? "page" : undefined}
        className={selected === "Overview" ? "sel" : ""}
        to={base + "/overview" + query}
      >
        Overview
      </Link>
      <Link
        aria-label="Switch to plan"
        aria-current={selected === "Plan" ? "page" : undefined}
        className={selected === "Plan" ? "sel" : ""}
        to={base + query}
      >
        Plan
      </Link>
    </div>
  );
}
