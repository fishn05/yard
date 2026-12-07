"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { CustomDatePicker } from "@/components/ui/custom-date-picker";
import {
  calculateCommissionCentavos,
  calculateRentalDays,
  formatEventDate,
  formatPesos,
  pluralizeUnit,
} from "@/lib/format";
import type { BookingSummary, CancelDialogState } from "@/lib/types";

export interface CancelBookingDialogProps {
  state: CancelDialogState;
  onConfirm: (reference: string) => void;
  onDismiss: () => void;
}

const CLOSE_ANIMATION_MS = 180;

type FocusableElement = Element & { focus: () => void };

function isFocusableElement(element: Element | null): element is FocusableElement {
  return element !== null && "focus" in element && typeof element.focus === "function";
}

const emptySubscribe = () => () => {};

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export interface ModifyBookingDialogProps {
  booking: BookingSummary | null;
  onSave: (reference: string, patch: Partial<BookingSummary>) => void;
  onDismiss: () => void;
}

export function ModifyBookingDialog({
  booking,
  onSave,
  onDismiss,
}: ModifyBookingDialogProps) {
  const todayIso = useSyncExternalStore(
    emptySubscribe,
    getTodayIso,
    () => "",
  );
  const dialogRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<FocusableElement | null>(null);

  const [prevBookingRef, setPrevBookingRef] = useState<string | null>(null);
  const [eventDate, setEventDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [guestCount, setGuestCount] = useState(1);
  const [quantity, setQuantity] = useState(1);
  const [notes, setNotes] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const currentRef = booking?.reference ?? null;
  if (currentRef !== prevBookingRef) {
    setPrevBookingRef(currentRef);
    if (booking) {
      setEventDate(booking.eventDate);
      setEndDate(booking.endDate ?? booking.eventDate);
      setGuestCount(booking.guestCount ?? 1);
      setQuantity(booking.quantity);
      setNotes(booking.notes ?? "");
      setErrorMessage(null);
    }
  }

  const isOpen = booking !== null;

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    previousFocusRef.current = isFocusableElement(document.activeElement)
      ? document.activeElement
      : null;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const rafId = window.requestAnimationFrame(() => {
      const firstInteractive = dialogRef.current?.querySelector<HTMLElement>(
        "button, input, textarea, [tabindex]:not([tabindex='-1'])",
      );
      firstInteractive?.focus();
    });

    return () => {
      window.cancelAnimationFrame(rafId);
      document.body.style.overflow = prevOverflow;

      const prevFocus = previousFocusRef.current;
      if (prevFocus && prevFocus.isConnected) {
        window.requestAnimationFrame(() => {
          prevFocus.focus();
        });
      }
      previousFocusRef.current = null;
    };
  }, [isOpen]);

  if (!booking) {
    return null;
  }

  const isVenue = booking.listingType === "venue";
  const isBundledCart = Boolean(booking.cartItems && booking.cartItems.length > 0);
  const prevDays = Math.max(
    1,
    booking.daysCount ?? calculateRentalDays(booking.eventDate, booking.endDate),
  );
  const nextDays = calculateRentalDays(eventDate, endDate || undefined);
  const prevDelivery = booking.deliveryFeeCentavos ?? 0;
  const prevRental = Math.max(0, booking.subtotalCentavos - prevDelivery);
  const prevQtyFactor = !isVenue && !isBundledCart ? Math.max(1, booking.quantity) : 1;
  const nextQtyFactor = !isVenue && !isBundledCart ? Math.max(1, quantity) : 1;
  const perDayUnitRental = prevRental / prevDays / prevQtyFactor;
  const nextRental = Math.round(perDayUnitRental * nextDays * nextQtyFactor);
  const nextSubtotal = nextRental + prevDelivery;
  const nextCommission = calculateCommissionCentavos(nextSubtotal);
  const nextTotal = nextSubtotal + nextCommission;

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!eventDate) {
      setErrorMessage("Please select a start date.");
      return;
    }
    if (todayIso && eventDate < todayIso) {
      setErrorMessage("Start date cannot be in the past.");
      return;
    }
    if (endDate && endDate < eventDate) {
      setErrorMessage("End date cannot be earlier than the start date.");
      return;
    }

    const patch: Partial<BookingSummary> = {
      eventDate,
      endDate: endDate && endDate > eventDate ? endDate : undefined,
      daysCount: nextDays,
      guestCount: isVenue ? Math.max(1, guestCount) : null,
      quantity: !isVenue && !isBundledCart ? Math.max(1, quantity) : booking.quantity,
      notes: notes.trim() ? notes.trim() : null,
      subtotalCentavos: nextSubtotal,
      commissionCentavos: nextCommission,
      totalCentavos: nextTotal,
    };

    onSave(booking.reference, patch);
  };

  return (
    <div
      className="modal-scrim"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onDismiss();
        }
      }}
    >
      <div
        ref={dialogRef}
        className="modal-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="modify-dialog-title"
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.preventDefault();
            onDismiss();
          }
        }}
      >
        <h2 id="modify-dialog-title">Modify booking</h2>
        <p className="modal-booking-summary">
          <strong>{booking.listingName}</strong> · {booking.reference}
        </p>

        <form onSubmit={handleSubmit} className="booking-form" style={{ marginTop: "8px" }}>
          <div className="booking-field-grid">
            <div className="booking-field">
              <label htmlFor="modify-start-date">Start date</label>
              <CustomDatePicker
                id="modify-start-date"
                ariaLabel="Start date"
                variant="field"
                min={todayIso || undefined}
                value={eventDate}
                onChange={(next) => {
                  setEventDate(next);
                  if (!endDate || endDate < next) {
                    setEndDate(next);
                  }
                }}
              />
            </div>
            <div className="booking-field">
              <label htmlFor="modify-end-date">End date</label>
              <CustomDatePicker
                id="modify-end-date"
                ariaLabel="End date"
                variant="field"
                min={eventDate || todayIso || undefined}
                value={endDate}
                onChange={(next) => setEndDate(next)}
              />
            </div>
          </div>

          {isVenue ? (
            <label className="booking-field">
              <span>Guests</span>
              <input
                type="number"
                min={1}
                value={guestCount}
                onChange={(e) => setGuestCount(Math.max(1, Number(e.target.value) || 1))}
              />
            </label>
          ) : !isBundledCart ? (
            <label className="booking-field">
              <span>Quantity ({pluralizeUnit(booking.unitLabel ?? "unit", quantity)})</span>
              <input
                type="number"
                min={1}
                value={quantity}
                onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
              />
            </label>
          ) : null}

          <label className="booking-field">
            <span>Notes</span>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Setup notes or delivery instructions"
            />
          </label>

          <div className="fee-breakdown" aria-label="Updated booking total">
            <div className="fee-row">
              <span>Duration</span>
              <span>
                {nextDays} {nextDays === 1 ? "day" : "days"}
              </span>
            </div>
            <div className="fee-row fee-row-total">
              <span>Updated total</span>
              <span>{formatPesos(nextTotal)}</span>
            </div>
          </div>

          {errorMessage ? (
            <div className="form-status form-status-error" role="alert">
              {errorMessage}
            </div>
          ) : null}

          <div className="modal-actions">
            <button type="button" className="secondary-button-pill" onClick={onDismiss}>
              Cancel
            </button>
            <button type="submit" className="primary-button-pill">
              Save changes
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function CancelBookingDialog({
  state,
  onConfirm,
  onDismiss,
}: CancelBookingDialogProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const keepButtonRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<FocusableElement | null>(null);

  const [prevState, setPrevState] = useState<CancelDialogState>(state);
  const [closingState, setClosingState] = useState<Exclude<
    CancelDialogState,
    { kind: "closed" }
  > | null>(null);

  if (state !== prevState) {
    setPrevState(state);
    if (state.kind === "closed" && prevState.kind !== "closed") {
      const prefersReducedMotion =
        typeof window !== "undefined" &&
        window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      if (!prefersReducedMotion) {
        setClosingState(prevState);
      }
    } else if (state.kind !== "closed") {
      setClosingState(null);
    }
  }

  const isOpen = state.kind !== "closed";
  const isPending = state.kind === "pending";
  const isClosing = state.kind === "closed" && closingState !== null;
  const activeState = state.kind !== "closed" ? state : closingState;

  useEffect(() => {
    if (!closingState) {
      return;
    }

    const timer = window.setTimeout(() => {
      setClosingState(null);
    }, CLOSE_ANIMATION_MS);

    return () => {
      window.clearTimeout(timer);
    };
  }, [closingState]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    previousFocusRef.current = isFocusableElement(document.activeElement)
      ? document.activeElement
      : null;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const rafId = window.requestAnimationFrame(() => {
      keepButtonRef.current?.focus();
    });

    return () => {
      window.cancelAnimationFrame(rafId);
      document.body.style.overflow = prevOverflow;

      const prevFocus = previousFocusRef.current;
      if (prevFocus && prevFocus.isConnected) {
        window.requestAnimationFrame(() => {
          prevFocus.focus();
        });
      }
      previousFocusRef.current = null;
    };
  }, [isOpen]);

  if (!activeState) {
    return null;
  }

  const { booking } = activeState;
  const isVenue = booking.listingType === "venue";

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      if (!isPending && !isClosing) {
        onDismiss();
      }
      return;
    }

    if (event.key !== "Tab" || !dialogRef.current) {
      return;
    }

    const focusables = Array.from(
      dialogRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ),
    );
    if (focusables.length === 0) {
      return;
    }
    const first = focusables[0];
    const last = focusables.at(-1);
    if (!first || !last) {
      return;
    }

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  return (
    <div
      className="modal-scrim"
      role="presentation"
      data-state={isClosing ? "closing" : "open"}
      data-closing={isClosing ? "true" : "false"}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isPending && !isClosing) {
          onDismiss();
        }
      }}
    >
      <div
        ref={dialogRef}
        className="modal-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="cancel-dialog-title"
        aria-describedby="cancel-dialog-desc"
        data-state={isClosing ? "closing" : "open"}
        data-closing={isClosing ? "true" : "false"}
        onKeyDown={handleKeyDown}
      >
        <h2 id="cancel-dialog-title">Cancel this booking?</h2>
        <p className="modal-booking-summary">
          <strong>{booking.listingName}</strong> · {formatEventDate(booking.eventDate)}
          {!isVenue
            ? ` · ${booking.quantity} ${pluralizeUnit(booking.unitLabel ?? "unit", booking.quantity)}`
            : ""}
        </p>
        <p className="modal-ref">{booking.reference}</p>

        <p id="cancel-dialog-desc" className="modal-description">
          {isVenue
            ? "The venue will become available again for this date."
            : "The reserved equipment units will be released back to stock."}
        </p>

        <p className="booking-demo-note">No payment was collected for this demo booking.</p>

        {activeState.kind === "error" ? (
          <div className="form-status form-status-error" role="alert">
            {activeState.message}
          </div>
        ) : null}

        <div className="modal-actions">
          <button
            ref={keepButtonRef}
            type="button"
            className="secondary-button-pill"
            disabled={isPending || isClosing}
            onClick={onDismiss}
          >
            Keep booking
          </button>
          <button
            type="button"
            className="danger-button-pill"
            disabled={isPending || isClosing}
            onClick={() => {
              if (!isPending && !isClosing) {
                onConfirm(booking.reference);
              }
            }}
          >
            {isPending ? "Cancelling…" : "Cancel booking"}
          </button>
        </div>
      </div>
    </div>
  );
}
