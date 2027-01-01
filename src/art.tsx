import { useId } from "react";
import { countries } from "./domain";
export function Art({ country, photo }: { country: string; photo?: number }) {
  const i = countries.indexOf(country),
    id = useId();
  if (photo != null)
    return (
      <div
        aria-hidden
        className="art photo"
        style={{
          backgroundPosition:
            (photo % 3) * 50 + "% " + (photo >= 3 ? 100 : 0) + "%",
        }}
      />
    );
  if (country === "Brazil") return <div aria-hidden className="art brazil" />;
  if (i !== 0)
    return (
      <div
        aria-hidden
        className={"art " + (i < 0 || i > 4 ? "unknown" : "world")}
        style={
          i > 0 && i <= 4
            ? {
                backgroundPosition:
                  ((i - 1) % 2) * 100 + "% " + (i > 2 ? 100 : 0) + "%",
              }
            : {}
        }
      />
    );
  return (
    <div aria-hidden className="art japan">
      <div className="night" />
      <svg className="train" viewBox="0 0 600 45">
        <defs>
          <pattern id={id} width="16" height="45" patternUnits="userSpaceOnUse">
            <rect
              x="2"
              y="10"
              width="10"
              height="13"
              rx="2"
              className="windows"
            />
          </pattern>
        </defs>
        <path
          d="M1 39Q4 26 36 18L82 5Q90 2 107 2H488Q510 2 536 13L585 29Q600 34 599 40L590 43H9Z"
          fill="white"
          stroke="#233362"
          strokeWidth="2"
        />
        <path
          d="M8 35H592L596 40H4ZM31 30H570"
          stroke="#003bb4"
          strokeWidth="4"
        />
        <path d="M46 18L84 6H110L83 19ZM495 6H510L550 20H520Z" fill="#06194f" />
        <rect x="115" y="6" width="370" height="19" fill={"url(#" + id + ")"} />
        {[128, 240, 352, 464].map((x) => (
          <path
            key={x}
            d={"M" + x + " 3v39"}
            stroke="#3d527a"
            strokeWidth="2"
          />
        ))}
      </svg>
      {[1, 2, 3, 4, 5, 6].map((v) => (
        <i
          key={v}
          style={{ left: v * 6 + "%", animationDelay: v * 0.45 + "s" }}
        />
      ))}
    </div>
  );
}
const motionByCountry: Record<string, "coast" | "condor" | "tram" | "sails" | "swallows" | "aurora" | "desert" | "mountains"> = {
  Brazil: "coast",
  Peru: "condor",
  Portugal: "tram",
  Vietnam: "sails",
  Slovenia: "swallows",
  Iceland: "aurora",
  Morocco: "desert",
  Canada: "mountains",
  Italy: "coast",
  Spain: "coast",
  Greece: "coast",
  Mexico: "sails",
  Colombia: "swallows",
  Thailand: "sails",
  Indonesia: "sails",
  "South Korea": "mountains",
};
function SceneMotion({ country }: { country: string }) {
  const motion = motionByCountry[country];
  if (!motion) return null;
  return (
    <div aria-hidden="true" className={"scene-motion motion-" + motion} data-destination-motion={country}>
      {(motion === "condor" || motion === "swallows" || motion === "mountains") && (
        <div className="scene-bird-flight"><i /><i /><i /></div>
      )}
      {(motion === "coast" || motion === "sails") && (
        <><div className="scene-sailboat"><i /><i /><b /></div><div className="scene-water-glint"><i /><i /><i /></div></>
      )}
      {motion === "tram" && <div className="scene-tram"><i /><i /><i /><b /></div>}
      {motion === "aurora" && <div className="scene-aurora"><i /><i /></div>}
      {motion === "desert" && <div className="scene-desert-wind"><i /><i /><i /></div>}
    </div>
  );
}
export function Scene({ country }: { country: string }) {
  return (
    <div className={"scene c" + countries.indexOf(country)}>
      <Art country={country} />
      <SceneMotion key={country} country={country} />
    </div>
  );
}
