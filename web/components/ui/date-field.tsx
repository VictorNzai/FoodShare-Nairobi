"use client";

import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { SmallIcon } from "./icon";

const noop = () => () => {};

// Styled calendar for a date input (React port of enhanceDateInput in js/ui.js).
// The <input type="date"> stays the source of truth, so typing, required,
// min/max and form submission all still work. Browsers without the Popover
// API keep their native picker.

const pad = (n: number) => String(n).padStart(2, "0");
const toISO = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromISO = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const dayName = new Intl.DateTimeFormat(undefined, { dateStyle: "full" });
const monthName = new Intl.DateTimeFormat(undefined, { month: "long" });
const weekdayName = new Intl.DateTimeFormat(undefined, { weekday: "short" });
// Weeks start on Monday; 1 Jan 2024 was a Monday
const WEEKDAYS = Array.from({ length: 7 }, (_, i) => weekdayName.format(new Date(2024, 0, 1 + i)).slice(0, 2));
const MONTHS = Array.from({ length: 12 }, (_, i) => monthName.format(new Date(2024, i, 1)));

type Props = {
  id: string;
  name: string;
  label: string;
  required?: boolean;
  min?: string;
  max?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
};

export function DateField({ id, name, label, required, min, max, defaultValue = "", onChange }: Props) {
  const [value, setValue] = useState(defaultValue);
  const [view, setView] = useState(() => fromISO(defaultValue || toISO(new Date())));
  const [focusISO, setFocusISO] = useState<string | null>(null);
  const supported = useSyncExternalStore(noop, () => "popover" in HTMLElement.prototype, () => false);
  const inputRef = useRef<HTMLInputElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const wasOpen = useRef(false);
  const popId = useId();

  const allowed = (iso: string) => !(min && iso < min) && !(max && iso > max);
  const isOpen = () => popRef.current?.matches(":popover-open") ?? false;

  const set = (next: string) => {
    setValue(next);
    onChange?.(next);
  };

  function open(moveFocus: boolean) {
    const start = value || toISO(new Date());
    setView(fromISO(start));
    setFocusISO(moveFocus ? start : null);
    const pop = popRef.current!;
    pop.showPopover();
    // Below the field, or above it when there is no room below
    const field = inputRef.current!.getBoundingClientRect();
    const fitsBelow = field.bottom + 6 + pop.offsetHeight <= innerHeight || field.top < pop.offsetHeight + 6;
    pop.style.top = `${fitsBelow ? field.bottom + 6 : field.top - 6 - pop.offsetHeight}px`;
    pop.style.left = `${Math.max(8, Math.min(field.left, innerWidth - pop.offsetWidth - 8))}px`;
  }

  function choose(iso: string) {
    if (!allowed(iso)) return;
    set(iso);
    popRef.current?.hidePopover();
    toggleRef.current?.focus();
  }

  // Move keyboard focus to the chosen day after a re-render
  useEffect(() => {
    if (!focusISO) return;
    const target =
      gridRef.current?.querySelector<HTMLButtonElement>(`[data-date="${focusISO}"]:not(:disabled)`) ??
      gridRef.current?.querySelector<HTMLButtonElement>(".calendar-day:not(:disabled)");
    target?.focus();
  }, [focusISO, view]);

  // A fixed-position calendar would drift from its field on scroll or resize
  useEffect(() => {
    if (!supported) return;
    const close = () => isOpen() && popRef.current?.hidePopover();
    const onScroll = (e: Event) => {
      if (!popRef.current?.contains(e.target as Node)) close();
    };
    addEventListener("resize", close);
    addEventListener("scroll", onScroll, { capture: true, passive: true });
    return () => {
      removeEventListener("resize", close);
      removeEventListener("scroll", onScroll, { capture: true });
    };
  }, [supported]);

  const input = (
    <input
      ref={inputRef}
      type="date"
      id={id}
      name={name}
      className={`input${value ? "" : " is-empty"}`}
      required={required}
      min={min}
      max={max}
      value={value}
      onChange={(e) => set(e.target.value)}
      onClick={(e) => {
        if (!supported) return;
        // Stop Firefox and phones opening their own picker on top
        e.preventDefault();
        if (!isOpen()) open(false);
      }}
    />
  );
  if (!supported) return input;

  const y = view.getFullYear();
  const m = view.getMonth();
  const offset = (new Date(y, m, 1).getDay() + 6) % 7;
  const today = toISO(new Date());
  const thisYear = new Date().getFullYear();
  const first = Math.min(y, min ? +min.slice(0, 4) : thisYear - 10);
  const last = Math.max(y, max ? +max.slice(0, 4) : thisYear + 5);
  const days = Array.from({ length: new Date(y, m + 1, 0).getDate() }, (_, i) => `${y}-${pad(m + 1)}-${pad(i + 1)}`);
  const tabbable = days.find((d) => d === (focusISO ?? value) && allowed(d)) ?? days.find(allowed);
  const name_ = label.toLowerCase();

  const onGridKey = (e: React.KeyboardEvent) => {
    const day = (e.target as HTMLElement).closest<HTMLElement>(".calendar-day");
    if (!day) return;
    const d = fromISO(day.dataset.date!);
    const weekday = (d.getDay() + 6) % 7;
    const moves: Record<string, () => void> = {
      ArrowLeft: () => d.setDate(d.getDate() - 1),
      ArrowRight: () => d.setDate(d.getDate() + 1),
      ArrowUp: () => d.setDate(d.getDate() - 7),
      ArrowDown: () => d.setDate(d.getDate() + 7),
      Home: () => d.setDate(d.getDate() - weekday),
      End: () => d.setDate(d.getDate() + 6 - weekday),
      PageUp: () => d.setMonth(d.getMonth() - 1),
      PageDown: () => d.setMonth(d.getMonth() + 1),
    };
    if (!moves[e.key]) return;
    e.preventDefault();
    moves[e.key]();
    if (!allowed(toISO(d))) return;
    setView(d);
    setFocusISO(toISO(d));
  };

  return (
    <div className="date-field">
      {input}
      <button
        ref={toggleRef}
        type="button"
        className="date-toggle"
        aria-haspopup="dialog"
        aria-controls={popId}
        aria-label={`Choose ${name_}`}
        onPointerDown={() => (wasOpen.current = isOpen())}
        onClick={() => {
          // A click while open has already light-dismissed the calendar
          if (!wasOpen.current && !isOpen()) open(true);
          wasOpen.current = false;
        }}
      >
        <SmallIcon d="M2.5 6.5h11M5.2 1.8v2.4M10.8 1.8v2.4M3.5 3h9a1 1 0 0 1 1 1v8.5a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z" />
      </button>
      <div ref={popRef} id={popId} className="calendar" popover="auto" role="dialog" aria-label={`Choose ${name_}`}>
        <div className="calendar-head">
          <button type="button" className="calendar-nav" aria-label="Previous month" onClick={() => setView(new Date(y, m - 1, 1))}>
            <SmallIcon d="M10 3.5L5.5 8l4.5 4.5" />
          </button>
          <div className="calendar-jump">
            <select className="input calendar-select" aria-label="Month" value={m} onChange={(e) => setView(new Date(y, +e.target.value, 1))}>
              {MONTHS.map((label, i) => (
                <option key={i} value={i}>
                  {label}
                </option>
              ))}
            </select>
            <select className="input calendar-select" aria-label="Year" value={y} onChange={(e) => setView(new Date(+e.target.value, m, 1))}>
              {Array.from({ length: last - first + 1 }, (_, i) => (
                <option key={i}>{first + i}</option>
              ))}
            </select>
          </div>
          <button type="button" className="calendar-nav" aria-label="Next month" onClick={() => setView(new Date(y, m + 1, 1))}>
            <SmallIcon d="M6 3.5L10.5 8 6 12.5" />
          </button>
        </div>
        <div className="calendar-grid" ref={gridRef} onKeyDown={onGridKey}>
          {WEEKDAYS.map((w) => (
            <span key={w} className="calendar-weekday" aria-hidden="true">
              {w}
            </span>
          ))}
          {days.map((iso, i) => (
            <button
              key={iso}
              type="button"
              className="calendar-day"
              tabIndex={iso === tabbable ? 0 : -1}
              data-date={iso}
              aria-label={dayName.format(fromISO(iso))}
              aria-pressed={iso === value ? true : undefined}
              aria-current={iso === today ? "date" : undefined}
              disabled={!allowed(iso)}
              style={i === 0 ? { gridColumnStart: offset + 1 } : undefined}
              onClick={() => choose(iso)}
            >
              {i + 1}
            </button>
          ))}
        </div>
        <div className="calendar-foot">
          <button type="button" className="btn btn--quiet" onClick={() => choose(today)}>
            Today
          </button>
        </div>
      </div>
    </div>
  );
}
