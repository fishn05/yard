"use client";

import Link from "next/link";
import { CalendarDays } from "lucide-react";
import { useRef, useState } from "react";
import { CancelBookingDialog } from "@/components/cancel-booking-dialog";
import { formatEventDate, formatPesos, pluralizeUnit } from "@/lib/format";
import type { AsyncViewState, BookingSummary, CancelDialogState } from "@/lib/types";

export type BookingTab = "all" | "confirmed" | "cancelled";

export interface BookingsListViewProps {
  bookings: ReadonlyArray<BookingSummary>;
  initialTab?: BookingTab;
  viewState?: AsyncViewState<ReadonlyArray<BookingSummary>>;
  cancelDialogState?: CancelDialogState;
  onTabChange?: (tab: BookingTab) => void;
  onCancelBooking?: (reference: string) => Promise<void> | void;
}

const TABS: ReadonlyArray<{ id: BookingTab; label: string }> = [
  { id: "all", label: "All bookings" },
  { id: "confirmed", label: "Confirmed" },
  { id: "cancelled", label: "Cancelled" },
];

export function BookingsListView({
  bookings: initialBookings,
  initialTab = "all",
  viewState,
  cancelDialogState,
  onTabChange,
  onCancelBooking,
}: BookingsListViewProps) {
  const [bookings, setBookings] = useState<ReadonlyArray<BookingSummary>>(initialBookings);
  const [activeTab, setActiveTab] = useState<BookingTab>(initialTab);
  const [localDialogState, setLocalDialogState] = useState<CancelDialogState>({ kind: "closed" });
  const [bannerMessage, setBannerMessage] = useState<string | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  const effectiveDialogState = cancelDialogState ?? localDialogState;

  const filteredBookings = bookings.filter((b) =>
    activeTab === "all" ? true : b.status === activeTab,
  );

  const resolvedState: AsyncViewState<ReadonlyArray<BookingSummary>> =
    viewState ??
    (filteredBookings.length === 0 ? { kind: "empty" } : { kind: "ready", data: filteredBookings });

  const handleTabSelect = (tab: BookingTab) => {
    setActiveTab(tab);
    onTabChange?.(tab);
  };

  const handleTabKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") {
      return;
    }
    event.preventDefault();
    const nextIndex =
      event.key === "ArrowRight" ? (index + 1) % TABS.length : (index - 1 + TABS.length) % TABS.length;
    handleTabSelect(TABS[nextIndex].id);
  };

  const handleConfirmCancel = async (reference: string) => {
    if (localDialogState.kind === "pending") {
      return;
    }
    const target = bookings.find((b) => b.reference === reference);
    if (!target) {
      return;
    }
    setLocalDialogState({ kind: "pending", booking: target });
    try {
      await onCancelBooking?.(reference);
      setBookings((prev) =>
        prev.map((item) =>
          item.reference === reference ? { ...item, status: "cancelled" } : item,
        ),
      );
      setLocalDialogState({ kind: "closed" });
      setBannerMessage(
        `${target.listingName} (${target.reference}) was cancelled and availability was restored.`,
      );
      triggerRef.current?.focus();
    } catch (error) {
      setLocalDialogState({
        kind: "error",
        booking: target,
        message: error instanceof Error ? error.message : "Unable to cancel booking right now.",
      });
    }
  };

  const handleDismissDialog = () => {
    setLocalDialogState({ kind: "closed" });
    requestAnimationFrame(() => {
      triggerRef.current?.focus();
    });
  };

  return (
    <main id="main-content" className="page-shell container">
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <Link href="/">Home</Link>
        <span aria-hidden="true">/</span>
        <span>My bookings</span>
      </nav>

      <header className="page-heading">
        <h1>My bookings</h1>
        <p>Keep track of the spaces and equipment for your events.</p>
      </header>

      <div className="bookings-tabs" role="tablist" aria-label="Filter bookings by status">
        {TABS.map((tab, index) => {
          const selected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={selected}
              className="bookings-tab"
              data-active={selected}
              onClick={() => handleTabSelect(tab.id)}
              onKeyDown={(e) => handleTabKeyDown(e, index)}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {bannerMessage ? (
        <div className="form-status form-status-success" role="status">
          {bannerMessage}
        </div>
      ) : null}

      {resolvedState.kind === "loading" ? (
        <section className="state-panel" aria-busy="true" aria-live="polite">
          <p className="state-title">Loading your bookings…</p>
          <p className="state-body">Fetching venue and equipment reservations.</p>
        </section>
      ) : resolvedState.kind === "error" ? (
        <section className="state-panel state-panel-error" role="alert">
          <p className="state-title">Unable to load bookings right now</p>
          <p className="state-body">{resolvedState.message}</p>
        </section>
      ) : resolvedState.kind === "empty" ? (
        <section className="state-panel" aria-live="polite">
          <span className="empty-icon">
            <CalendarDays size={24} aria-hidden="true" />
          </span>
          <h2>
            {activeTab === "all"
              ? "No bookings yet"
              : activeTab === "confirmed"
                ? "No confirmed bookings"
                : "No cancelled bookings"}
          </h2>
          <p>
            When you reserve a venue or rental equipment, your booking details and reference code
            will appear here.
          </p>
          <div className="state-actions">
            <Link href="/venues" className="primary-button-pill">
              Browse venues
            </Link>
            <Link href="/equipment" className="secondary-button-pill">
              Browse equipment
            </Link>
          </div>
        </section>
      ) : (
        <div className="bookings-list" aria-label="Reservations">
          {resolvedState.data.map((booking) => {
            const isVenue = booking.listingType === "venue";
            const isConfirmed = booking.status === "confirmed";
            const detailSummary = isVenue
              ? `${formatEventDate(booking.eventDate)} · ${booking.city} · ${booking.guestCount ?? 1} guests`
              : `${formatEventDate(booking.eventDate)} · ${booking.deliveryCity ?? booking.city} · ${booking.quantity} ${pluralizeUnit(
                  booking.unitLabel ?? "unit",
                  booking.quantity,
                )}`;

            return (
              <article key={booking.reference} className="booking-row-card">
                <div className="booking-row-media">
                  <img src={booking.imageUrl} alt={booking.listingName} />
                </div>

                <div className="booking-row-info">
                  <div className="booking-row-top">
                    <span
                      className={`status-pill ${
                        isConfirmed ? "status-pill-confirmed" : "status-pill-cancelled"
                      }`}
                    >
                      {isConfirmed ? "CONFIRMED" : "CANCELLED"}
                    </span>
                    <span className="booking-row-ref">{booking.reference}</span>
                  </div>
                  <h2>{booking.listingName}</h2>
                  <p className="booking-row-meta">{detailSummary}</p>
                </div>

                <div className="booking-row-actions">
                  <p className="booking-row-total">{formatPesos(booking.totalCentavos)}</p>
                  <div className="booking-row-buttons">
                    <Link
                      href={`/bookings/${booking.reference}?status=${booking.status}`}
                      className="secondary-button-pill"
                    >
                      View details
                    </Link>
                    {isConfirmed ? (
                      <button
                        type="button"
                        className="danger-outline-pill"
                        onClick={(event) => {
                          triggerRef.current = event.currentTarget;
                          setLocalDialogState({ kind: "confirming", booking });
                        }}
                      >
                        Cancel booking
                      </button>
                    ) : null}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <div className="bookings-browse-footer">
        <Link href="/venues" className="secondary-button-pill">
          Browse venues
        </Link>
        <Link href="/equipment" className="secondary-button-pill">
          Browse equipment
        </Link>
      </div>

      <CancelBookingDialog
        state={effectiveDialogState}
        onConfirm={(ref) => {
          void handleConfirmCancel(ref);
        }}
        onDismiss={handleDismissDialog}
      />
    </main>
  );
}
