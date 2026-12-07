"use client";

import { Calendar, ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { formatEventDate } from "@/lib/format";

export interface CustomDatePickerProps {
  id?: string;
  ariaLabel?: string;
  ariaDescribedBy?: string;
  ariaInvalid?: boolean;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  min?: string;
  bookedDates?: ReadonlyArray<string>;
  placeholder?: string;
  allowClear?: boolean;
  variant?: "segment" | "field";
  disabled?: boolean;
}

interface YearMonth {
  year: number;
  month: number;
}

const WEEKDAY_HEADERS = ["M", "T", "W", "T", "F", "S", "S"] as const;
const emptySubscribe = () => () => {};
let cachedTodayIso: string | null = null;

function getClientTodayIso(): string {
  if (cachedTodayIso === null) {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    cachedTodayIso = `${y}-${m}-${d}`;
  }
  return cachedTodayIso;
}

function useTodayIso(): string {
  return useSyncExternalStore(emptySubscribe, getClientTodayIso, () => "");
}

function isNode(target: EventTarget | null): target is Node {
  return target !== null && typeof target === "object" && "nodeType" in target;
}

function parseIsoYearMonth(iso: string | undefined): YearMonth | null {
  if (!iso) {
    return null;
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) {
    return null;
  }
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  if (!Number.isFinite(year) || !Number.isFinite(month) || month < 0 || month > 11) {
    return null;
  }
  return { year, month };
}

function toIsoDate(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function formatMonthYear(year: number, month: number): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
  }).format(new Date(year, month, 1));
}

function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate();
}

function getLeadingBlanks(year: number, month: number): number {
  return (new Date(year, month, 1).getDay() + 6) % 7;
}

export function CustomDatePicker({
  id,
  ariaLabel,
  ariaDescribedBy,
  ariaInvalid,
  value,
  onChange,
  onBlur,
  min,
  bookedDates,
  placeholder = "Add date",
  allowClear = true,
  variant = "field",
  disabled = false,
}: CustomDatePickerProps) {
  const popoverId = useId();
  const todayIso = useTodayIso();
  const effectiveMin = min ?? todayIso;
  const minYm = parseIsoYearMonth(effectiveMin);

  const [open, setOpen] = useState(false);
  const [viewMonth, setViewMonth] = useState<YearMonth>(
    () => parseIsoYearMonth(value) ?? parseIsoYearMonth(min) ?? { year: 2026, month: 11 },
  );

  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) {
      return;
    }
    const handlePointerDown = (event: PointerEvent) => {
      if (
        containerRef.current &&
        isNode(event.target) &&
        !containerRef.current.contains(event.target)
      ) {
        setOpen(false);
        onBlur?.();
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
        onBlur?.();
      }
    };
    document.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onBlur]);

  const handleOpenToggle = () => {
    if (disabled) {
      return;
    }
    if (!open) {
      const targetYm =
        parseIsoYearMonth(value) ??
        parseIsoYearMonth(effectiveMin) ?? { year: 2026, month: 11 };
      setViewMonth(targetYm);
    } else {
      onBlur?.();
    }
    setOpen((prev) => !prev);
  };

  const daysInMonth = getDaysInMonth(viewMonth.year, viewMonth.month);
  const leadingBlanks = getLeadingBlanks(viewMonth.year, viewMonth.month);
  const monthDays = Array.from({ length: daysInMonth }, (_, i) => i + 1);
  const monthLabel = formatMonthYear(viewMonth.year, viewMonth.month);

  const isPrevDisabled = minYm
    ? viewMonth.year < minYm.year ||
      (viewMonth.year === minYm.year && viewMonth.month <= minYm.month)
    : false;

  const isTodayDisabled =
    !todayIso ||
    Boolean(effectiveMin && todayIso < effectiveMin) ||
    Boolean(bookedDates?.includes(todayIso));

  const selectDate = (iso: string) => {
    onChange(iso);
    setOpen(false);
    triggerRef.current?.focus();
    onBlur?.();
  };

  return (
    <div
      ref={containerRef}
      className="custom-date-picker"
      data-variant={variant}
      data-open={open}
    >
      <button
        id={id}
        ref={triggerRef}
        type="button"
        className="custom-date-trigger"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={popoverId}
        aria-label={ariaLabel}
        aria-describedby={ariaDescribedBy}
        aria-invalid={ariaInvalid}
        disabled={disabled}
        onClick={handleOpenToggle}
      >
        <Calendar size={15} className="custom-date-icon" aria-hidden="true" />
        <span
          className={value ? "custom-date-value" : "custom-date-value custom-date-placeholder"}
          data-placeholder={!value}
        >
          {value ? formatEventDate(value) : placeholder}
        </span>
      </button>

      {open ? (
        <div
          id={popoverId}
          className="custom-date-popover"
          role="dialog"
          aria-modal="false"
          aria-label={ariaLabel ?? "Choose date"}
        >
          <div className="calendar-nav-row">
            <button
              type="button"
              className="calendar-nav-btn"
              disabled={isPrevDisabled}
              onClick={() =>
                setViewMonth((prev) =>
                  prev.month === 0
                    ? { year: prev.year - 1, month: 11 }
                    : { year: prev.year, month: prev.month - 1 },
                )
              }
              aria-label="Previous month"
            >
              <ChevronLeft size={15} aria-hidden="true" />
            </button>
            <span className="calendar-month-label">{monthLabel}</span>
            <button
              type="button"
              className="calendar-nav-btn"
              onClick={() =>
                setViewMonth((prev) =>
                  prev.month === 11
                    ? { year: prev.year + 1, month: 0 }
                    : { year: prev.year, month: prev.month + 1 },
                )
              }
              aria-label="Next month"
            >
              <ChevronRight size={15} aria-hidden="true" />
            </button>
          </div>

          <div className="calendar-grid" role="grid" aria-label={`${monthLabel} calendar`}>
            {WEEKDAY_HEADERS.map((wd, idx) => (
              <div key={`${wd}-${idx}`} className="calendar-weekday" role="columnheader">
                {wd}
              </div>
            ))}
            {Array.from({ length: leadingBlanks }, (_, i) => (
              <div key={`blank-${i}`} className="calendar-blank" aria-hidden="true" />
            ))}
            {monthDays.map((day) => {
              const iso = toIsoDate(viewMonth.year, viewMonth.month, day);
              const isBooked = Boolean(bookedDates?.includes(iso));
              const isPast = Boolean(effectiveMin && iso < effectiveMin);
              const isDisabled = isBooked || isPast;
              const isSelected = value === iso;
              return (
                <button
                  key={iso}
                  type="button"
                  disabled={isDisabled}
                  aria-pressed={isSelected}
                  aria-label={formatEventDate(iso)}
                  className="calendar-day"
                  data-booked={isBooked}
                  data-past={isPast}
                  data-selected={isSelected}
                  onClick={() => selectDate(iso)}
                >
                  {day}
                </button>
              );
            })}
          </div>

          <div className="custom-date-footer">
            <button
              type="button"
              className="secondary-button-pill"
              disabled={isTodayDisabled}
              onClick={() => {
                if (!isTodayDisabled) {
                  selectDate(todayIso);
                }
              }}
            >
              Today
            </button>
            {allowClear && value ? (
              <button
                type="button"
                className="secondary-button-pill"
                onClick={() => selectDate("")}
              >
                Clear
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
