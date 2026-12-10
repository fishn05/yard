"use client";

import { ChevronDown, Minus, Plus } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

export interface CountPickerProps {
  ariaLabel: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  heading: string;
  hint: string;
  unitSingular: string;
  unitPlural: string;
  step: number;
  min?: number;
  plusSuffix?: boolean;
  allowClear?: boolean;
}

function isNode(target: EventTarget | null): target is Node {
  return target !== null && typeof target === "object" && "nodeType" in target;
}

export function CountPicker({
  ariaLabel,
  value,
  onChange,
  placeholder,
  heading,
  hint,
  unitSingular,
  unitPlural,
  step,
  min = 1,
  plusSuffix = false,
  allowClear = true,
}: CountPickerProps) {
  const popoverId = useId();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const parsed = Number.parseInt(value, 10);
  const numeric = Number.isFinite(parsed) && parsed >= min ? parsed : 0;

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
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  function decrement() {
    if (numeric <= min) {
      onChange(allowClear ? "" : String(min));
      return;
    }
    const next = Math.max(min, numeric - step);
    onChange(String(next));
  }

  function increment() {
    if (numeric === 0) {
      onChange(String(step));
      return;
    }
    onChange(String(numeric + step));
  }

  const displayValue =
    numeric > 0
      ? `${numeric}${plusSuffix ? "+" : ""} ${numeric === 1 ? unitSingular : unitPlural}`
      : "";

  return (
    <div ref={containerRef} className="custom-count" data-open={open}>
      <button
        ref={triggerRef}
        type="button"
        className="custom-count-trigger"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={popoverId}
        aria-label={ariaLabel}
        onClick={() => setOpen((prev) => !prev)}
      >
        <span
          className={
            displayValue ? "custom-count-value" : "custom-count-value custom-count-placeholder"
          }
          data-placeholder={!displayValue}
        >
          {displayValue || placeholder}
        </span>
        <ChevronDown size={15} className="custom-count-chevron" aria-hidden="true" />
      </button>

      {open ? (
        <div
          id={popoverId}
          className="custom-count-popover"
          role="dialog"
          aria-modal="false"
          aria-label={ariaLabel}
        >
          <div className="custom-count-row">
            <div className="custom-count-head">
              <strong>{heading}</strong>
              <span>{hint}</span>
            </div>
            <div className="custom-count-controls">
              <button
                type="button"
                className="custom-count-step-btn"
                aria-label={`Decrease ${unitPlural} by ${step}`}
                disabled={numeric === 0 || (!allowClear && numeric <= min)}
                onClick={decrement}
              >
                <Minus size={14} strokeWidth={2.2} aria-hidden="true" />
              </button>
              <input
                type="number"
                inputMode="numeric"
                min={min}
                className="custom-count-input"
                aria-label={ariaLabel}
                placeholder="0"
                value={value}
                onChange={(event) => onChange(event.target.value)}
              />
              <button
                type="button"
                className="custom-count-step-btn"
                aria-label={`Increase ${unitPlural} by ${step}`}
                onClick={increment}
              >
                <Plus size={14} strokeWidth={2.2} aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="custom-count-footer">
            {allowClear && value ? (
              <button type="button" className="custom-count-action" onClick={() => onChange("")}>
                Clear
              </button>
            ) : (
              <span />
            )}
            <button
              type="button"
              className="custom-count-action custom-count-done"
              onClick={() => {
                setOpen(false);
                triggerRef.current?.focus();
              }}
            >
              Done
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
