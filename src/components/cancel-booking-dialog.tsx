"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { CustomDatePicker } from "@/components/ui/custom-date-picker";
import {
  saveDemoBooking,
  updateDemoBooking,
  updateDemoBookingStatus,
} from "@/lib/booking-draft";
import {
  calculateCommissionCentavos,
  calculateRentalDays,
  formatEventDate,
  formatPesos,
  pluralizeUnit,
} from "@/lib/format";
import type { BookingSummary, CancelDialogState } from "@/lib/types";

const CANCELLED_REFS_KEY = "yard:cancelled-refs";

export function loadCancelledRefs(): Set<string> {
  if (typeof window === "undefined" || window.sessionStorage === undefined) {
    return new Set();
  }
  try {
    const raw = window.sessionStorage.getItem(CANCELLED_REFS_KEY);
    if (!raw) {
      return new Set();
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return new Set();
    }
    return new Set(parsed.filter((item): item is string => typeof item === "string"));
  } catch {
    return new Set();
  }
}

export function saveCancelledRef(reference: string): void {
  if (typeof window === "undefined" || window.sessionStorage === undefined) {
    return;
  }
  try {
    const existing = loadCancelledRefs();
    existing.add(reference);
    window.sessionStorage.setItem(CANCELLED_REFS_KEY, JSON.stringify(Array.from(existing)));
  } catch {
    // Ignore storage errors in demo mode
  }
}

async function readApiError(response: Response, fallback: string): Promise<string> {
  try {
    const data: unknown = await response.json();
    if (
      data !== null &&
      typeof data === "object" &&
      "error" in data &&
      typeof data.error === "string" &&
      data.error.trim().length > 0
    ) {
      return data.error;
    }
  } catch {
    // Ignore JSON parse errors on error responses
  }
  return fallback;
}

function isBookingSummary(value: unknown): value is BookingSummary {
  return (
    value !== null &&
    typeof value === "object" &&
    "reference" in value &&
    typeof value.reference === "string" &&
    "listingName" in value &&
    typeof value.listingName === "string" &&
    "status" in value &&
    (value.status === "confirmed" || value.status === "cancelled")
  );
}

function extractApiBooking(data: unknown): BookingSummary | null {
  if (
    data !== null &&
    typeof data === "object" &&
    "booking" in data &&
    isBookingSummary(data.booking)
  ) {
    return data.booking;
  }
  return null;
}

export async function cancelBookingViaApi(reference: string): Promise<void> {
  let response: Response;
  try {
    response = await fetch(`/api/bookings/${encodeURIComponent(reference)}/cancel`, {
      method: "PATCH",
    });
  } catch {
    // Network error: fall back cleanly to local demo cancellation
    updateDemoBookingStatus(reference, "cancelled");
    saveCancelledRef(reference);
    return;
  }

  if (response.ok || response.status === 503) {
    updateDemoBookingStatus(reference, "cancelled");
    saveCancelledRef(reference);
    return;
  }

  const message = await readApiError(response, "Unable to cancel booking right now.");
  throw new Error(message);
}

export async function modifyBookingViaApi(
  target: BookingSummary,
  patch: Partial<BookingSummary>,
): Promise<BookingSummary> {
  let response: Response;
  try {
    response = await fetch(`/api/bookings/${encodeURIComponent(target.reference)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        eventDate: patch.eventDate,
        guestCount: patch.guestCount,
        quantity: patch.quantity,
        notes: patch.notes,
      }),
    });
  } catch {
    // Network error: fall back cleanly to local demo update
    const fallbackBooking = { ...target, ...patch };
    return updateDemoBooking(target.reference, patch) ?? saveDemoBooking(fallbackBooking)
      ? fallbackBooking
      : fallbackBooking;
  }

  if (response.ok) {
    try {
      const data: unknown = await response.json();
      const serverBooking = extractApiBooking(data);
      if (serverBooking) {
        updateDemoBooking(target.reference, serverBooking);
        return serverBooking;
      }
    } catch {
      // Fall through to patch merge if response body is empty
    }
    const merged = { ...target, ...patch };
    updateDemoBooking(target.reference, patch);
    return merged;
  }

  if (response.status === 503) {
    const updated = updateDemoBooking(target.reference, patch);
    if (updated) {
      return updated;
    }
    const merged = { ...target, ...patch };
    saveDemoBooking(merged);
    return merged;
  }

  const message = await readApiError(response, "Unable to update booking right now.");
  throw new Error(message);
}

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
  onSave: (reference: string, patch: Partial<BookingSummary>) => Promise<void> | void;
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
  const [isSaving, setIsSaving] = useState(false);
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
      setIsSaving(false);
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

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSaving) {
      return;
    }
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

    setIsSaving(true);
    setErrorMessage(null);
    try {
      await onSave(booking.reference, patch);
    } catch (error) {
      const msg =
        error !== null &&
        typeof error === "object" &&
        "message" in error &&
        typeof error.message === "string"
          ? error.message
          : "Unable to update booking right now.";
      setErrorMessage(msg);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="modal-scrim"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isSaving) {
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
          if (event.key === "Escape" && !isSaving) {
            event.preventDefault();
            onDismiss();
          }
        }}
      >
        <h2 id="modify-dialog-title">Modify booking</h2>
        <p className="modal-booking-summary">
          <strong>{booking.listingName}</strong> · {booking.reference}
        </p>

        <form
          onSubmit={(event) => {
            void handleSubmit(event);
          }}
          className="booking-form"
          style={{ marginTop: "8px" }}
        >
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
            <button
              type="button"
              className="secondary-button-pill"
              disabled={isSaving}
              onClick={onDismiss}
            >
              Cancel
            </button>
            <button type="submit" className="primary-button-pill" disabled={isSaving}>
              {isSaving ? "Saving…" : "Save changes"}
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
