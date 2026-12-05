"use client";

import { useEffect, useRef } from "react";
import { formatEventDate, pluralizeUnit } from "@/lib/format";
import type { CancelDialogState } from "@/lib/types";

export interface CancelBookingDialogProps {
  state: CancelDialogState;
  onConfirm: (reference: string) => void;
  onDismiss: () => void;
}

export function CancelBookingDialog({
  state,
  onConfirm,
  onDismiss,
}: CancelBookingDialogProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const keepButtonRef = useRef<HTMLButtonElement>(null);

  const isOpen = state.kind !== "closed";
  const isPending = state.kind === "pending";

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    keepButtonRef.current?.focus();
  }, [isOpen]);

  if (state.kind === "closed") {
    return null;
  }

  const { booking } = state;
  const isVenue = booking.listingType === "venue";

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      if (!isPending) {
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
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isPending) {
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

        {state.kind === "error" ? (
          <div className="form-status form-status-error" role="alert">
            {state.message}
          </div>
        ) : null}

        <div className="modal-actions">
          <button
            ref={keepButtonRef}
            type="button"
            className="secondary-button-pill"
            disabled={isPending}
            onClick={onDismiss}
          >
            Keep booking
          </button>
          <button
            type="button"
            className="danger-button-pill"
            disabled={isPending}
            onClick={() => {
              if (!isPending) {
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
