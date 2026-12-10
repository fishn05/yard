"use client";

import { useState } from "react";
import { CustomDatePicker } from "./ui/custom-date-picker";
import { getEventDates } from "@/lib/event-range";
import { getManilaCurrentDate } from "@/lib/validation";

export function EventDateFields({
  date = "",
  endDate = "",
  onDateChange,
  onEndDateChange,
  required = false,
}: {
  date?: string;
  endDate?: string;
  onDateChange?: (value: string) => void;
  onEndDateChange?: (value: string) => void;
  required?: boolean;
}) {
  const [start, setStart] = useState(date);
  const [end, setEnd] = useState(endDate);
  const [error, setError] = useState("");
  const first = onDateChange ? date : start;
  const last = onEndDateChange ? endDate : end;
  function changeStart(value: string) {
    setError("");
    (onDateChange || setStart)(value);
    if (!value || (last && last < value)) {
      (onEndDateChange || setEnd)("");
    }
  }
  return (
    <div className="event-date-fields">
      <div className="form-field">
        <span>Event dates</span>
        <input
          className="event-date-validation"
          name="date"
          type="date"
          value={first}
          min={getManilaCurrentDate()}
          required={required || Boolean(last)}
          tabIndex={-1}
          aria-hidden="true"
          ref={(input) => {
            input?.setCustomValidity(
              first && !getEventDates(first, last).length
                ? "Choose a valid date range of up to 366 days."
                : "",
            );
          }}
          onChange={(event) => changeStart(event.target.value)}
          onInvalid={(event) => {
            event.preventDefault();
            setError(
              first ? "Choose a valid date range on or after today." : "Choose your event dates.",
            );
            event.currentTarget.parentElement
              ?.querySelector<HTMLButtonElement>(".custom-date-trigger")
              ?.focus();
          }}
        />
        <input type="hidden" name="endDate" value={last} />
        <CustomDatePicker
          value={first}
          onChange={changeStart}
          range={{
            endDate: last,
            onEndDateChange: (value) => {
              setError("");
              (onEndDateChange || setEnd)(value);
            },
          }}
          min={getManilaCurrentDate()}
          ariaLabel="Event dates"
          ariaInvalid={Boolean(error)}
          placeholder="Choose dates"
        />
        {error ? (
          <p className="form-error" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    </div>
  );
}

export function EventDateSegment({
  date,
  endDate,
  onDateChange,
  onEndDateChange,
  modal = false,
}: {
  modal?: boolean;
  date: string;
  endDate: string;
  onDateChange: (value: string) => void;
  onEndDateChange: (value: string) => void;
}) {
  return (
    <CustomDatePicker
      value={date}
      onChange={onDateChange}
      range={{ endDate, onEndDateChange }}
      ariaLabel="Event dates"
      variant="segment"
      modal={modal}
      placeholder="Add dates"
      allowClear
    />
  );
}
