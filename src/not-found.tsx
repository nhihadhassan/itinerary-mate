import { Link } from "react-router-dom";
import { Compass, ArrowRight } from "lucide-react";
import { Scene } from "./art";

export function NotFound({
  unavailable = false,
  children,
}: {
  unavailable?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <main className="atlas-not-found">
      <div className="atlas-not-found-art" aria-hidden="true">
        <Scene country="Japan" />
        <span>{unavailable ? <Compass /> : "404"}</span>
      </div>
      <div className="atlas-not-found-copy">
        <h1>{unavailable ? "Trip unavailable" : "Off the beaten path"}</h1>
        <p>
          {unavailable
            ? "This trip may be private or the link may have changed."
            : "We couldn't find this page. There's still plenty to explore."}
        </p>
        {children}
        <Link className="primary" to="/">
          Explore Atlas <ArrowRight />
        </Link>
        <Link className="blue" to="/public-trips">
          Browse public trips
        </Link>
      </div>
    </main>
  );
}
