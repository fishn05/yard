"use client";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import { getManilaCurrentDate } from "@/lib/validation";
export function AvailabilityCalendar({
  selected,
  selectedEnd,
  onSelect,
  remaining,
  equipment = false,
  allowUnavailable = false,
}: {
  selected: string;
  selectedEnd?: string;
  onSelect: (date: string) => void;
  remaining: (date: string) => number;
  equipment?: boolean;
  allowUnavailable?: boolean;
}) {
  const today = getManilaCurrentDate();
  const [month, setMonth] = useState(() => (selected || today).slice(0, 7));
  const start = new Date(month + "-01T12:00:00");
  const year = start.getFullYear();
  const m = start.getMonth();
  const days = new Date(year, m + 1, 0).getDate();
  const leadingDays = start.getDay();
  const previousMonthDays = new Date(year, m, 0).getDate();
  const trailingDays = (7 - ((leadingDays + days) % 7)) % 7;
  function move(delta: number) {
    const d = new Date(year, m + delta, 1, 12);
    setMonth(d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0"));
  }
  return (
    <section className="availability-calendar" aria-label="Monthly availability">
      <div className="calendar-heading">
        <h3>{start.toLocaleDateString("en", { month: "long" })}</h3>
        <div>
          <button
            type="button"
            className="calendar-month-control"
            aria-label="Previous month"
            onClick={() => move(-1)}
          >
            <ChevronLeft size={18} />
          </button>
          <span>{year}</span>
          <button
            type="button"
            className="calendar-month-control"
            aria-label="Next month"
            onClick={() => move(1)}
          >
            <ChevronRight size={18} />
          </button>
        </div>
      </div>
      <div className="calendar-weekdays">
        {["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"].map((day) => (
          <span key={day}>{day}</span>
        ))}
      </div>
      <div className="calendar-squares">
        {Array.from({ length: leadingDays }, (_, index) => (
          <span
            key={"previous" + index}
            className="calendar-square calendar-outside-month"
            aria-hidden="true"
          >
            {previousMonthDays - leadingDays + index + 1}
          </span>
        ))}
        {Array.from({ length: days }, (_, i) => {
          const date = month + "-" + String(i + 1).padStart(2, "0"),
            left = remaining(date),
            disabled = date < today || left <= 0,
            isSelected =
              selected === date ||
              Boolean(selected && selectedEnd && date >= selected && date <= selectedEnd);
          const inRange = Boolean(selectedEnd && selectedEnd > selected && isSelected);
          const weekday = (start.getDay() + i) % 7;
          return (
            <button
              type="button"
              key={date}
              className="calendar-square"
              data-selected={isSelected}
              data-in-range={inRange}
              data-range-start={inRange && (date === selected || weekday === 0 || i === 0)}
              data-range-end={inRange && (date === selectedEnd || weekday === 6 || i === days - 1)}
              data-unavailable={disabled}
              disabled={disabled && !allowUnavailable}
              aria-label={
                date +
                ": " +
                (date < today
                  ? "Past date"
                  : disabled
                    ? "Unavailable"
                    : equipment
                      ? left + " available"
                      : "Available")
              }
              aria-pressed={isSelected}
              onClick={() => onSelect(date)}
            >
              <span>{i + 1}</span>
              <small>
                {date < today ? (
                  ""
                ) : left <= 0 ? (
                  "Unavailable"
                ) : isSelected ? (
                  selectedEnd && selectedEnd !== selected ? (
                    date === selected ? (
                      "Start"
                    ) : date === selectedEnd ? (
                      "End"
                    ) : (
                      ""
                    )
                  ) : (
                    "Selected"
                  )
                ) : equipment ? (
                  <>
                    <span>{left}</span>
                    <span className="calendar-available-word"> available</span>
                  </>
                ) : (
                  ""
                )}
              </small>
            </button>
          );
        })}
        {Array.from({ length: trailingDays }, (_, index) => (
          <span
            key={"next" + index}
            className="calendar-square calendar-outside-month"
            aria-hidden="true"
          >
            {index + 1}
          </span>
        ))}
      </div>
      <ul className="calendar-legend" aria-label="Availability legend">
        <li>
          <span className="calendar-legend-mark" aria-hidden="true" />
          Available
        </li>
        <li>
          <span className="calendar-legend-mark" data-state="selected" aria-hidden="true" />
          Selected
        </li>
        <li>
          <span className="calendar-legend-mark" data-state="unavailable" aria-hidden="true" />
          Unavailable
        </li>
      </ul>
      <p className="fine-print">Availability is confirmed when you accept a quote.</p>
    </section>
  );
}
