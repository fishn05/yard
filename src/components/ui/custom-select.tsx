"use client";

import { Check, ChevronDown } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

export interface CustomSelectOption {
  value: string;
  label: string;
  disabled?: boolean;
  hint?: string;
}

export interface CustomSelectProps {
  id?: string;
  ariaLabel?: string;
  ariaDescribedBy?: string;
  ariaInvalid?: boolean;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  options: ReadonlyArray<CustomSelectOption>;
  placeholder?: string;
  variant?: "segment" | "toolbar" | "field";
  disabled?: boolean;
}

function isNode(target: EventTarget | null): target is Node {
  return target !== null && typeof target === "object" && "nodeType" in target;
}

function findNextEnabledIndex(
  options: ReadonlyArray<CustomSelectOption>,
  startIndex: number,
  step: 1 | -1,
): number {
  if (options.length === 0) {
    return -1;
  }
  for (let offset = 1; offset <= options.length; offset += 1) {
    const idx = (startIndex + offset * step + options.length) % options.length;
    if (!options[idx]?.disabled) {
      return idx;
    }
  }
  return -1;
}

export function CustomSelect({
  id,
  ariaLabel,
  ariaDescribedBy,
  ariaInvalid,
  value,
  onChange,
  onBlur,
  options,
  placeholder = "Select…",
  variant = "field",
  disabled = false,
}: CustomSelectProps) {
  const listboxId = useId();
  const [open, setOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState<number>(-1);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const selectedOption = options.find((opt) => opt.value === value);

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
    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [open, onBlur]);

  useEffect(() => {
    if (open && highlightedIndex >= 0) {
      optionRefs.current[highlightedIndex]?.focus();
    }
  }, [open, highlightedIndex]);

  const openPopover = (preferredIndex?: number) => {
    if (disabled) {
      return;
    }
    const selectedIdx = options.findIndex((opt) => opt.value === value && !opt.disabled);
    const fallbackIdx = options.findIndex((opt) => !opt.disabled);
    const nextIdx =
      preferredIndex !== undefined && preferredIndex >= 0 && !options[preferredIndex]?.disabled
        ? preferredIndex
        : selectedIdx >= 0
          ? selectedIdx
          : fallbackIdx;
    setHighlightedIndex(nextIdx);
    setOpen(true);
  };

  const selectOption = (option: CustomSelectOption) => {
    if (option.disabled) {
      return;
    }
    onChange(option.value);
    setOpen(false);
    triggerRef.current?.focus();
    onBlur?.();
  };

  const handleTriggerKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) {
      return;
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      openPopover();
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (open) {
        setOpen(false);
      } else {
        openPopover();
      }
    }
  };

  const handleListKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      setOpen(false);
      triggerRef.current?.focus();
      onBlur?.();
      return;
    }
    if (event.key === "Tab") {
      setOpen(false);
      onBlur?.();
      return;
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      const base = highlightedIndex >= 0 ? highlightedIndex : -1;
      setHighlightedIndex(findNextEnabledIndex(options, base, 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      const base = highlightedIndex >= 0 ? highlightedIndex : 0;
      setHighlightedIndex(findNextEnabledIndex(options, base, -1));
    } else if (event.key === "Home") {
      event.preventDefault();
      setHighlightedIndex(options.findIndex((opt) => !opt.disabled));
    } else if (event.key === "End") {
      event.preventDefault();
      const reversed = [...options].reverse().findIndex((opt) => !opt.disabled);
      setHighlightedIndex(reversed >= 0 ? options.length - 1 - reversed : -1);
    }
  };

  return (
    <div
      ref={containerRef}
      className="custom-select"
      data-variant={variant}
      data-open={open}
    >
      <button
        id={id}
        ref={triggerRef}
        type="button"
        className="custom-select-trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-label={ariaLabel}
        aria-describedby={ariaDescribedBy}
        aria-invalid={ariaInvalid}
        disabled={disabled}
        onClick={() => {
          if (open) {
            setOpen(false);
            onBlur?.();
          } else {
            openPopover();
          }
        }}
        onKeyDown={handleTriggerKeyDown}
      >
        <span
          className={
            selectedOption ? "custom-select-value" : "custom-select-value custom-select-placeholder"
          }
          data-placeholder={!selectedOption}
        >
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDown size={15} className="custom-select-chevron" aria-hidden="true" />
      </button>

      {open ? (
        <div
          id={listboxId}
          className="custom-select-popover"
          role="listbox"
          aria-label={ariaLabel}
          onKeyDown={handleListKeyDown}
        >
          {options.map((option, idx) => {
            const isSelected = option.value === value;
            return (
              <button
                key={option.value}
                ref={(el) => {
                  optionRefs.current[idx] = el;
                }}
                type="button"
                role="option"
                aria-selected={isSelected}
                disabled={option.disabled}
                className="custom-select-option"
                data-selected={isSelected}
                data-disabled={Boolean(option.disabled)}
                data-highlighted={idx === highlightedIndex}
                onClick={() => selectOption(option)}
              >
                <span className="custom-select-option-main">
                  <span>{option.label}</span>
                  {option.hint ? (
                    <span className="custom-select-option-hint">{option.hint}</span>
                  ) : null}
                </span>
                {isSelected ? <Check size={14} aria-hidden="true" /> : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
