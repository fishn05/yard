"use client";

import Link from "next/link";
import { Check, Copy, Printer, RotateCcw, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { CancelBookingDialog, ModifyBookingDialog } from "@/components/cancel-booking-dialog";
import {
  clearPlanBothVenue,
  loadBookingDraft,
  loadPlanBothVenue,
  saveDemoBooking,
  STORAGE_SYNC_EVENT,
  updateDemoBooking,
  updateDemoBookingStatus,
} from "@/lib/booking-draft";
import {
  buildContextQuery,
  calculateRentalDays,
  formatDateRange,
  formatEventDate,
  formatPesos,
  pluralizeUnit,
} from "@/lib/format";
import type { BookingSummary, CancelDialogState } from "@/lib/types";

export interface BookingConfirmationViewProps {
  booking: BookingSummary | null;
  requestedRef?: string | null;
  draftKey?: string | null;
  flow?: string | null;
  allowCancel?: boolean;
  onCancelBooking?: (reference: string) => Promise<void> | void;
}

const CANCELLED_REFS_KEY = "yard:cancelled-refs";

let confirmationStorageRevision = 1;

function subscribeToStorage(callback: () => void): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }
  const handleUpdate = () => {
    confirmationStorageRevision += 1;
    callback();
  };
  window.addEventListener(STORAGE_SYNC_EVENT, handleUpdate);
  window.addEventListener("storage", handleUpdate);
  return () => {
    window.removeEventListener(STORAGE_SYNC_EVENT, handleUpdate);
    window.removeEventListener("storage", handleUpdate);
  };
}

function getStorageRevision(): number {
  return confirmationStorageRevision;
}

function loadCancelledRefs(): Set<string> {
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

function saveCancelledRef(reference: string): void {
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

export function BookingConfirmationView({
  booking: initialBooking,
  requestedRef,
  draftKey,
  flow,
  allowCancel = false,
  onCancelBooking,
}: BookingConfirmationViewProps) {
  const revision = useSyncExternalStore(
    subscribeToStorage,
    getStorageRevision,
    () => 0,
  );
  const isClient = revision > 0;
  const [cancelledLocally, setCancelledLocally] = useState(false);
  const [itineraryDismissed, setItineraryDismissed] = useState(false);
  const [copiedRef, setCopiedRef] = useState(false);
  const [cancelDialogState, setCancelDialogState] = useState<CancelDialogState>({ kind: "closed" });
  const [modifyDialogOpen, setModifyDialogOpen] = useState(false);
  const [cancelBanner, setCancelBanner] = useState<string | null>(null);
  const cancelTriggerRef = useRef<HTMLButtonElement | null>(null);

  const hasHydrated = initialBooking !== null || isClient;

  const booking = useMemo<BookingSummary | null>(() => {
    if (revision === 0 && !initialBooking) {
      return null;
    }
    const lookupKey = draftKey || requestedRef || initialBooking?.reference || "";
    const draft = isClient && lookupKey ? loadBookingDraft(lookupKey) : null;
    const base = draft ?? initialBooking;
    if (!base) {
      return null;
    }
    const cancelledRefs = isClient ? loadCancelledRefs() : new Set<string>();
    const isCancelledStatus = cancelledLocally || cancelledRefs.has(base.reference);
    return isCancelledStatus ? { ...base, status: "cancelled" } : base;
  }, [initialBooking, requestedRef, draftKey, isClient, cancelledLocally, revision]);

  const planBothVenue = useMemo<BookingSummary | null>(() => {
    if (!isClient || itineraryDismissed) {
      return null;
    }
    return loadPlanBothVenue();
  }, [isClient, itineraryDismissed]);

  useEffect(() => {
    if (!copiedRef) {
      return;
    }
    const timer = window.setTimeout(() => setCopiedRef(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copiedRef]);

  if (!hasHydrated) {
    return (
      <main id="main-content" className="page-shell container">
        <div className="confirmation-shell">
          <section className="skeleton-grid" aria-busy="true" aria-live="polite">
            <div className="skeleton-card" aria-hidden="true">
              <div className="skeleton-line skeleton-line-short" />
              <div className="skeleton-line skeleton-line-title" />
              <div className="skeleton-line" />
            </div>
          </section>
        </div>
      </main>
    );
  }

  if (!booking) {
    return (
      <main id="main-content" className="page-shell container">
        <section className="state-panel" aria-live="polite">
          <h1>Booking not found</h1>
          <p>
            We couldn’t find a booking with reference{" "}
            <strong>{requestedRef ?? "this code"}</strong> in this session.
          </p>
          <div className="state-actions">
            <Link href="/bookings" className="primary-button-pill">
              View my bookings
            </Link>
            <Link href="/venues" className="secondary-button-pill">
              Browse venues
            </Link>
          </div>
        </section>
      </main>
    );
  }

  const isVenue = booking.listingType === "venue";
  const isCancelled = booking.status === "cancelled";
  const daysCount = booking.daysCount ?? calculateRentalDays(booking.eventDate, booking.endDate);
  const dateDisplay = formatDateRange(booking.eventDate, booking.endDate);
  const isCartBundle = Boolean(booking.cartItems && booking.cartItems.length > 0);
  const deliveryFee = booking.deliveryFeeCentavos ?? 0;
  const rentalSubtotal = Math.max(0, booking.subtotalCentavos - deliveryFee);

  const statusBadge = isCancelled ? "BOOKING CANCELLED" : "BOOKING CONFIRMED";
  const heading = isCancelled
    ? isVenue
      ? "This venue booking was cancelled."
      : "This equipment booking was cancelled."
    : isVenue
      ? "Your space is booked."
      : "Your equipment is booked.";

  const subheading = isCancelled
    ? isVenue
      ? "The venue has been released and is available again for this date."
      : "The reserved equipment units have been released back to stock."
    : "Your event is taking shape. Keep this reference for your booking.";

  const listingHref = isVenue
    ? `/venues/${booking.listingSlug}`
    : `/equipment/${booking.listingSlug}`;

  const equipmentHandoffHref = `/equipment${buildContextQuery({
    date: booking.eventDate,
    city: booking.city,
    flow: "both",
  })}`;

  const bookMoreHref = `/equipment${buildContextQuery({
    date: booking.eventDate,
    city: booking.deliveryCity ?? booking.city,
    flow: flow === "both" ? "both" : undefined,
  })}`;

  const showItineraryBanner =
    !isCancelled &&
    ((isVenue && flow === "both") ||
      (!isVenue && planBothVenue !== null && (flow === "both" || planBothVenue.reference !== booking.reference)));

  const handleCopyReference = async () => {
    try {
      await navigator.clipboard?.writeText(booking.reference);
      setCopiedRef(true);
    } catch {
      // Clipboard API unavailable in restricted contexts
    }
  };

  const handleConfirmCancel = async (reference: string) => {
    if (cancelDialogState.kind === "pending") {
      return;
    }
    setCancelDialogState({ kind: "pending", booking });
    try {
      await onCancelBooking?.(reference);
      updateDemoBookingStatus(reference, "cancelled");
      saveCancelledRef(reference);
      setCancelledLocally(true);
      setCancelDialogState({ kind: "closed" });
      setCancelBanner(
        `${booking.listingName} (${booking.reference}) was cancelled and availability was restored.`,
      );
    } catch (error) {
      setCancelDialogState({
        kind: "error",
        booking,
        message: error instanceof Error ? error.message : "Unable to cancel booking right now.",
      });
    }
  };

  const handleSaveModify = (reference: string, patch: Partial<BookingSummary>) => {
    const updated = updateDemoBooking(reference, patch);
    if (!updated) {
      saveDemoBooking({ ...booking, ...patch });
    }
    setModifyDialogOpen(false);
    setCancelBanner(`${booking.listingName} (${booking.reference}) was updated.`);
  };

  return (
    <main id="main-content" className="page-shell container">
      <div className="confirmation-shell">
        {showItineraryBanner ? (
          <aside className="itinerary-banner" aria-label="Plan both event itinerary">
            <div className="itinerary-banner-copy">
              <p className="eyebrow" style={{ margin: 0 }}>PLAN BOTH ITINERARY</p>
              {isVenue ? (
                <>
                  <strong>Step 1 complete: {booking.listingName}</strong>
                  <span>
                    {booking.reference} · {formatEventDate(booking.eventDate)} · {booking.city}.
                    Next: add equipment for the same date.
                  </span>
                </>
              ) : planBothVenue ? (
                <>
                  <strong>
                    Venue:{" "}
                    <Link href={`/bookings/${planBothVenue.reference}`}>
                      {planBothVenue.listingName}
                    </Link>{" "}
                    + Equipment: {booking.listingName}
                  </strong>
                  <span>
                    {planBothVenue.reference} &amp; {booking.reference} ·{" "}
                    {formatEventDate(booking.eventDate)}
                  </span>
                </>
              ) : null}
            </div>
            <div className="confirmation-next-actions">
              {isVenue ? (
                <Link href={equipmentHandoffHref} className="primary-button-pill">
                  Step 2: Browse equipment
                </Link>
              ) : (
                <button
                  type="button"
                  className="ghost-pill-button"
                  onClick={() => {
                    clearPlanBothVenue();
                    setItineraryDismissed(true);
                  }}
                >
                  Dismiss itinerary
                </button>
              )}
            </div>
          </aside>
        ) : null}

        {cancelBanner ? (
          <div
            className="form-status form-status-success"
            role="status"
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "12px",
            }}
          >
            <span>{cancelBanner}</span>
            <button
              type="button"
              className="banner-dismiss-btn"
              aria-label="Dismiss message"
              onClick={() => setCancelBanner(null)}
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        ) : null}

        <header className="confirmation-header">
          <span
            className={`status-pill ${isCancelled ? "status-pill-cancelled" : "status-pill-confirmed"}`}
          >
            {statusBadge}
          </span>
          <h1>{heading}</h1>
          <p>{subheading}</p>
        </header>

        <section className="confirmation-card" aria-labelledby="conf-listing-title">
          <div className="confirmation-card-top">
            <div>
              <h2 id="conf-listing-title">{booking.listingName}</h2>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                <p className="confirmation-ref">{booking.reference}</p>
                <button
                  type="button"
                  className="ghost-pill-button"
                  onClick={() => {
                    void handleCopyReference();
                  }}
                  style={{ minHeight: "32px", padding: "4px 12px", fontSize: "12px" }}
                >
                  {copiedRef ? (
                    <>
                      <Check size={13} aria-hidden="true" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy size={13} aria-hidden="true" />
                      Copy reference
                    </>
                  )}
                </button>
              </div>
            </div>
            <Link href={listingHref} className="secondary-button-pill">
              View listing
            </Link>
          </div>

          <dl className="confirmation-details-grid">
            <div>
              <dt>{daysCount > 1 ? "Event dates" : "Event date"}</dt>
              <dd>
                {dateDisplay}
                {daysCount > 1 ? ` · ${daysCount} days` : ""}
              </dd>
            </div>
            <div>
              <dt>{isVenue ? "Venue city" : "Delivery city"}</dt>
              <dd>{isVenue ? booking.city : booking.deliveryCity ?? booking.city}</dd>
            </div>
            <div>
              <dt>{isVenue ? "Guests" : isCartBundle ? "Bundled items" : "Quantity"}</dt>
              <dd>
                {isVenue
                  ? `${booking.guestCount ?? 1} guests`
                  : isCartBundle && booking.cartItems
                    ? `${booking.cartItems.length} items (${booking.quantity} total units)`
                    : `${booking.quantity} ${pluralizeUnit(
                        booking.unitLabel ?? "unit",
                        booking.quantity,
                      )}`}
              </dd>
            </div>
            <div>
              <dt>Organizer</dt>
              <dd>
                {booking.organizerName}
                {booking.organizerCompany ? ` · ${booking.organizerCompany}` : ""}
              </dd>
            </div>
            <div>
              <dt>Contact</dt>
              <dd>
                {booking.organizerEmail} · {booking.organizerPhone}
              </dd>
            </div>
            {booking.notes ? (
              <div>
                <dt>Notes</dt>
                <dd>{booking.notes}</dd>
              </div>
            ) : null}
          </dl>

          {isCartBundle && booking.cartItems ? (
            <>
              <hr className="detail-divider" />
              <div aria-label="Bundled equipment items">
                <p className="eyebrow" style={{ margin: "0 0 8px" }}>BUNDLED EQUIPMENT</p>
                <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                  {booking.cartItems.map((item) => (
                    <div key={item.listingId} className="cart-item-row">
                      <div>
                        <strong>{item.listingName}</strong>
                        <p className="booking-row-meta">
                          {item.quantity} {pluralizeUnit(item.unitLabel, item.quantity)} ·{" "}
                          {formatPesos(item.pricePerUnitCentavos)} each/day
                        </p>
                      </div>
                      <strong>
                        {formatPesos(item.pricePerUnitCentavos * item.quantity * daysCount)}
                      </strong>
                    </div>
                  ))}
                </div>
              </div>
            </>
          ) : null}

          <hr className="detail-divider" />

          <div className="fee-breakdown" aria-label="Booking totals">
            <div className="fee-row">
              <span>{daysCount > 1 ? `Rental subtotal (${daysCount} days)` : "Rental subtotal"}</span>
              <span>{formatPesos(rentalSubtotal)}</span>
            </div>
            {deliveryFee > 0 ? (
              <div className="fee-row">
                <span>Delivery fee · {booking.deliveryCity ?? booking.city}</span>
                <span>{formatPesos(deliveryFee)}</span>
              </div>
            ) : null}
            <div className="fee-row">
              <span>Platform fee · 10%</span>
              <span>{formatPesos(booking.commissionCentavos)}</span>
            </div>
            <div className="fee-row fee-row-total">
              <span>Booking total</span>
              <span>{formatPesos(booking.totalCentavos)}</span>
            </div>
          </div>

          <p className="booking-demo-note">No payment was collected for this demo booking.</p>

          <div className="confirmation-next-actions">
            <button
              type="button"
              className="secondary-button-pill"
              onClick={() => window.print()}
            >
              <Printer size={15} aria-hidden="true" />
              Print receipt
            </button>
            <Link href={listingHref} className="secondary-button-pill">
              <RotateCcw size={15} aria-hidden="true" />
              Book again
            </Link>
            {allowCancel && !isCancelled ? (
              <>
                <button
                  type="button"
                  className="secondary-button-pill"
                  onClick={() => setModifyDialogOpen(true)}
                >
                  Modify booking
                </button>
                <button
                  ref={cancelTriggerRef}
                  type="button"
                  className="danger-outline-pill"
                  onClick={() => setCancelDialogState({ kind: "confirming", booking })}
                >
                  Cancel booking
                </button>
              </>
            ) : null}
          </div>
        </section>

        {!isCancelled ? (
          isVenue ? (
            <section className="confirmation-next-card" aria-labelledby="conf-next-title">
              <p className="eyebrow">NEED EQUIPMENT TOO?</p>
              <h2 id="conf-next-title">
                {flow === "both" ? "Next: make it event-ready." : "Now, make it event-ready."}
              </h2>
              <p>Browse chairs, tents, sound and lighting for your date and city.</p>
              <div className="confirmation-next-actions">
                <Link href={equipmentHandoffHref} className="primary-button-pill">
                  Browse equipment
                </Link>
                <span className="confirmation-hint">
                  Your date and city stay editable in search.
                </span>
              </div>
            </section>
          ) : (
            <section className="confirmation-next-card" aria-labelledby="conf-more-title">
              <p className="eyebrow">KEEP PLANNING</p>
              <h2 id="conf-more-title">Add the finishing touches.</h2>
              <p>
                Browse more rental items for the same event. Each item is booked separately.
              </p>
              <div className="confirmation-next-actions">
                <Link href={bookMoreHref} className="primary-button-pill">
                  Book more equipment
                </Link>
                <span className="confirmation-hint">
                  Your date and city stay editable in search.
                </span>
              </div>
            </section>
          )
        ) : null}

        <div className="confirmation-footer-row">
          <Link href="/bookings" className="secondary-button-pill">
            View my bookings
          </Link>
          {isVenue && !isCancelled ? (
            <span className="confirmation-hint">Only needed a venue? You’re all set.</span>
          ) : null}
        </div>
      </div>

      <CancelBookingDialog
        state={cancelDialogState}
        onConfirm={(ref) => {
          void handleConfirmCancel(ref);
        }}
        onDismiss={() => setCancelDialogState({ kind: "closed" })}
      />

      <ModifyBookingDialog
        booking={modifyDialogOpen ? booking : null}
        onSave={handleSaveModify}
        onDismiss={() => setModifyDialogOpen(false)}
      />
    </main>
  );
}
