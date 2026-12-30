import { CalendarDays, Compass } from "lucide-react";
import type { StartChoice } from "./planning";

export function PlanningChoice({
  value,
  change,
}: {
  value: StartChoice;
  change: (v: StartChoice) => void;
}) {
  return (
    <fieldset className="planning-choice">
      <legend>How would you like to start?</legend>
      {(
        [
          {
            id: "flexible",
            title: "Decide as I go",
            description: "Save places and choose each day",
            Icon: Compass,
          },
          {
            id: "planned",
            title: "Plan day by day",
            description: "Build my itinerary now",
            Icon: CalendarDays,
          },
        ] as const
      ).map(({ id, title, description, Icon }) => (
        <label
          key={id}
          className="planning-option"
          data-selected={value === id}
        >
          <input
            type="radio"
            name="planning"
            checked={value === id}
            onChange={() => change(id)}
          />
          <Icon />
          <span className="planning-option-copy">
            <b>{title}</b>
            <small>{description}</small>
          </span>
        </label>
      ))}
      <small>Mix planned, booked and open days at any time.</small>
    </fieldset>
  );
}
