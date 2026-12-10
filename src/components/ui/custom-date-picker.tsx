"use client";

import { Calendar, ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import type { ReactNode } from "react";
import { getEventDates } from "@/lib/event-range";
import { formatDateRange, formatEventDate } from "@/lib/format";

export interface CustomDatePickerProps {
  id?: string;
  ariaLabel?: string;
  ariaDescribedBy?: string;
  ariaInvalid?: boolean;
  value: string;
  onChange: (value: string) => void;
  range?: { endDate: string; onEndDateChange: (value: string) => void };
  onBlur?: () => void;
  min?: string;
  bookedDates?: ReadonlyArray<string>;
  placeholder?: string;
  allowClear?: boolean;
  variant?: "segment" | "field";
  modal?: boolean;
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

function CalendarPopup({
  modal,
  id,
  label,
  onClose,
  children,
}: {
  modal: boolean;
  id: string;
  label: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!modal || !dialog) {
      return;
    }
    if (!dialog.open) {
      dialog.showModal();
      const selected = dialog.querySelector<HTMLButtonElement>(".calendar-day[aria-pressed=true]");
      const available = dialog.querySelector<HTMLButtonElement>(".calendar-day:not(:disabled)");
      (selected || available)?.focus();
    }
    return () => dialog.close();
  }, [modal]);
  if (!modal) {
    return (
      <div
        id={id}
        className="custom-date-popover"
        role="dialog"
        aria-modal="false"
        aria-label={label}
      >
        {children}
      </div>
    );
  }
  return (
    <dialog
      ref={dialogRef}
      id={id}
      className="custom-date-popover custom-date-dialog"
      aria-label={label}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        const bounds = event.currentTarget.getBoundingClientRect();
        if (
          event.target === event.currentTarget &&
          (event.clientX < bounds.left ||
            event.clientX > bounds.right ||
            event.clientY < bounds.top ||
            event.clientY > bounds.bottom)
        ) {
          onClose();
        }
      }}
    >
      {children}
    </dialog>
  );
}

export function CustomDatePicker({
  id,
  ariaLabel,
  ariaDescribedBy,
  ariaInvalid,
  value,
  onChange,
  range,
  onBlur,
  min,
  bookedDates,
  placeholder = "Add date",
  allowClear = true,
  variant = "field",
  modal = variant === "field",
  disabled = false,
}: CustomDatePickerProps) {
  const popoverId = useId();
  const todayIso = useTodayIso();
  const effectiveMin = min ?? todayIso;
  const minYm = parseIsoYearMonth(effectiveMin);

  const [open, setOpen] = useState(false);
  const [rangeStep, setRangeStep] = useState<"start" | "end">("start");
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
      const targetYm = parseIsoYearMonth(value) ??
        parseIsoYearMonth(effectiveMin) ?? { year: 2026, month: 11 };
      setViewMonth(targetYm);
      setRangeStep("start");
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
    if (range && iso) {
      if (rangeStep === "start" || !value || iso < value) {
        onChange(iso);
        range.onEndDateChange("");
        setRangeStep("end");
        return;
      }
      range.onEndDateChange(iso);
    } else {
      onChange(iso);
      range?.onEndDateChange("");
    }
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
      data-range-enabled={Boolean(range)}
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
          {value
            ? range
              ? formatDateRange(value, range.endDate)
              : formatEventDate(value)
            : placeholder}
        </span>
      </button>

      {open ? (
        <CalendarPopup
          id={popoverId}
          modal={modal}
          label={ariaLabel ?? "Choose date"}
          onClose={() => {
            setOpen(false);
            triggerRef.current?.focus();
            onBlur?.();
          }}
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

          {range ? (
            <p className="date-range-instruction" role="status">
              {rangeStep === "start"
                ? "Choose your start date."
                : "Choose an end date, or Done for one day."}
            </p>
          ) : null}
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
              const rangeDays =
                range && rangeStep === "end" && value && iso >= value
                  ? getEventDates(value, iso)
                  : null;
              const invalidRange = Boolean(
                rangeDays &&
                (!rangeDays.length || rangeDays.some((date) => bookedDates?.includes(date))),
              );
              const isDisabled = isBooked || isPast || invalidRange;
              const isSelected =
                value === iso ||
                Boolean(range?.endDate && value && iso >= value && iso <= range.endDate);
              const weekday = (leadingBlanks + day - 1) % 7;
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
                  data-range-start={Boolean(
                    isSelected && range && (iso === value || weekday === 0 || day === 1),
                  )}
                  data-range-end={Boolean(
                    isSelected &&
                    range &&
                    (iso === (range.endDate || value) || weekday === 6 || day === daysInMonth),
                  )}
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
            {range ? (
              <button
                type="button"
                className="secondary-button-pill"
                onClick={() => {
                  setOpen(false);
                  triggerRef.current?.focus();
                  onBlur?.();
                }}
              >
                Done
              </button>
            ) : null}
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
        </CalendarPopup>
      ) : null}
    </div>
  );
}
