import {
  Castle,
  Coffee,
  Globe2,
  Landmark,
  MountainSnow,
  TramFront,
  Volcano,
  type LucideIcon,
} from "lucide-react";

// Travel landmarks and cultural motifs, drawn in the same 24px outline style.
const symbols: Record<string, string[]> = {
  Japan: ["M2 4Q12 7 22 4 M3 8H21 M5 12H19 M7 8L5 21 M17 8L19 21 M12 8V12"],
  Vietnam: [
    "M2 15L12 3L22 15Q12 20 2 15Z M12 3L7 17 M12 3L17 17 M9 18L10 21H14L15 18",
  ],
  Italy: [
    "M3 21V5L16 3L21 6V21H3 M3 11H21 M3 16H21 M7 11V8Q7 6 9 6Q11 6 11 8V11 M15 11V7Q17 5 19 7V11 M7 16V13H11V16 M15 16V13H19V16 M7 21V18H11V21 M15 21V18H19V21",
  ],
  Morocco: [
    "M12 2V5 M9 5H15L19 9H5L9 5Z M5 9L7 19L10 22H14L17 19L19 9 M7 19H17 M9 10L12 13L15 10V17L12 19L9 17Z",
  ],
  Thailand: [
    "M12 2L9 7H15L12 2Z M9 7L6 11H18L15 7 M6 11L3 15H21L18 11 M5 15V22H19V15 M10 22V18H14V22",
  ],
  Canada: [
    "M12 2L14 7L17 5L17 10L21 9L19 13L22 14L15 18L16 20L12 19L8 20L9 18L2 14L5 13L3 9L7 10L7 5L10 7L12 2Z M12 19V22",
  ],
  Brazil: [
    "M12 2A2 2 0 1 0 12 6A2 2 0 1 0 12 2Z M2 8L9 7H15L22 8V10L15 11L16 19H8L9 11L2 10V8Z M6 19H18 M5 22H19",
  ],
  Spain: [
    "M12 20L3 10A12 12 0 0 1 21 10L12 20Z M12 20L7 7 M12 20V6 M12 20L17 7 M6 13A8 8 0 0 1 18 13",
  ],
  Mexico: [
    "M9 21V6A3 3 0 0 1 15 6V21 M3 21H21 M9 14H6A3 3 0 0 1 3 11V8A2 2 0 0 1 7 8V10H9 M15 16H18A3 3 0 0 0 21 13V10A2 2 0 0 0 17 10V12H15",
  ],
  "South Korea": [
    "M2 10Q6 9 9 5H15Q18 9 22 10H2Z M4 14Q8 13 10 10H14Q16 13 20 14H4Z M6 14V21H18V14 M10 21V17H14V21 M3 21H21",
  ],
  Indonesia: [
    "M3 22V12H8V22 M16 22V12H21V22 M3 12L8 8V12 M16 12V8L21 12 M4 8V5L8 2V8 M16 8V2L20 5V8 M2 22H22 M5 15H8 M16 15H19 M5 18H8 M16 18H19",
  ],
};

const standardIcons: Record<string, LucideIcon> = {
  Peru: MountainSnow,
  Portugal: TramFront,
  Slovenia: Castle,
  Iceland: Volcano,
  Greece: Landmark,
  Colombia: Coffee,
};

export function DestinationIcon({ country }: { country: string }) {
  const paths = symbols[country];
  if (!paths) {
    const Icon = standardIcons[country] || Globe2;
    return <Icon aria-hidden="true" className="destination-icon" />;
  }
  return (
    <svg
      aria-hidden="true"
      className="destination-icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths.map((path) => (
        <path key={path} d={path} />
      ))}
    </svg>
  );
}
