import { useEffect, useId, useRef, useState } from "react";
import {
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { dateLabel, dayAt, isDate, parseDateLabel, today } from "./domain";

export function AtlasCalendar({
  value,
  onChange,
  name,
  label = "Start date",
  optional = true,
}: {
  value: string;
  onChange: (value: string) => void;
  name?: string;
  label?: string;
  optional?: boolean;
}) {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const now = today("America/Toronto");
  const [month, setMonth] = useState((value || now).slice(0, 7));
  const [typed, setTyped] = useState(dateLabel(value));
  const [error, setError] = useState(false);
  const first = month + "-01";
  const start = dayAt(first, -new Date(first + "T12:00Z").getUTCDay());
  const year = Number(month.slice(0, 4));
  const index = Number(month.slice(5)) - 1;
  const monthTitle = new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(first + "T12:00Z"));
  function close() {
    setOpen(false);
    trigger.current?.focus();
  }
  function choose(date: string) {
    onChange(date);
    setTyped(dateLabel(date));
    setError(false);
    close();
  }
  function show() {
    setMonth((value || now).slice(0, 7));
    setTyped(dateLabel(value));
    setError(false);
    setOpen(true);
  }
  function shift(amount: number) {
    const n = year * 12 + index + amount;
    const y = Math.floor(n / 12);
    if (y < 1 || y > 9999) return;
    setMonth(
      String(y).padStart(4, "0") + "-" + String((n % 12) + 1).padStart(2, "0"),
    );
  }
  function commit() {
    const date = parseDateLabel(typed);
    if (date) choose(date);
    else if (optional && !typed.trim()) choose("");
    else setError(true);
  }
  useEffect(() => {
    if (!open) return;
    function outside(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);
  return (
    <div
      className="atlas-calendar"
      ref={root}
      onKeyDown={(e) => {
        if (open && e.key === "Escape") {
          e.stopPropagation();
          close();
        }
      }}
    >
      <span id={id}>
        {label}
        {optional && " · optional"}
      </span>
      {name && <input type="hidden" name={name} value={value} />}
      <button
        ref={trigger}
        type="button"
        className="calendar-trigger"
        aria-labelledby={id + " " + id + "-date"}
        aria-expanded={open}
        aria-controls={id + "-panel"}
        onClick={() => (open ? close() : show())}
      >
        <CalendarDays />
        <span id={id + "-date"}>
          {value ? dateLabel(value) : "Choose a date"}
        </span>
        <ChevronDown />
      </button>
      {open && (
        <div
          className="calendar-panel"
          id={id + "-panel"}
          role="group"
          aria-label="Choose start date"
        >
          <div className="calendar-month">
            <button
              type="button"
              aria-label="Previous month"
              onClick={() => shift(-1)}
            >
              <ChevronLeft />
            </button>
            <strong aria-live="polite">{monthTitle}</strong>
            <button
              type="button"
              aria-label="Next month"
              onClick={() => shift(1)}
            >
              <ChevronRight />
            </button>
          </div>
          <div className="calendar-grid">
            {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d) => (
              <span key={d}>{d}</span>
            ))}
            {Array.from({ length: 42 }, (_, i) => {
              const date = dayAt(start, i);
              return !isDate(date) ? (
                <span key={i} />
              ) : (
                <button
                  key={date}
                  type="button"
                  className={
                    (date === value ? "chosen " : "") +
                    (date.slice(0, 7) !== month ? "outside" : "")
                  }
                  aria-label={dateLabel(date)}
                  aria-pressed={date === value}
                  aria-current={date === now ? "date" : undefined}
                  onClick={() => choose(date)}
                >
                  {Number(date.slice(8))}
                </button>
              );
            })}
          </div>
          <label className="calendar-type">
            Type a date
            <input
              aria-label="Type a date"
              value={typed}
              placeholder={dateLabel(now)}
              maxLength={32}
              onChange={(e) => {
                setTyped(e.target.value);
                setError(false);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  commit();
                }
              }}
              aria-invalid={error}
            />
          </label>
          {error && (
            <p role="alert">Enter a valid date, such as {dateLabel(now)}.</p>
          )}
          <div className="calendar-actions">
            {optional && (
              <button type="button" onClick={() => choose("")}>
                Clear date
              </button>
            )}
            <button type="button" onClick={() => choose(now)}>
              Today
            </button>
            <button className="primary" type="button" onClick={commit}>
              Apply date
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
